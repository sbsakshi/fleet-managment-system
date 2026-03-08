"use client";

import { useState, useEffect, useCallback } from "react";

// ── Types ──────────────────────────────────────────────────────────────────────

interface CompliantRecord {
  vehicle_data_id: number;
  vehicle_VIN: string;
  timestamp: string;
  proof_id: number;
  speed_limit: number;
  telemetryHash: string;
  publicSignals: string[];
  proofCreatedAt: string;
  verifiedStatus: "unverified" | "verified_valid" | "verified_tampered";
}

interface ViolationRecord {
  vehicle_data_id: number;
  vehicle_VIN: string;
  timestamp: string;
}

interface AuditorData {
  compliant: CompliantRecord[];
  violations: ViolationRecord[];
  summary: { compliantCount: number; violationCount: number };
}

interface VerifyResult {
  valid: boolean;
  publicSignals: string[];
  status: string;
  telemetryHash?: string;
  speed_limit?: number;
}

interface ModalState {
  record: CompliantRecord;
  verifyResult: VerifyResult | null;
  verifying: boolean;
}

// ── CSS animations injected as a style tag ────────────────────────────────────

const STYLES = `
  @keyframes shield-pulse {
    0%   { filter: drop-shadow(0 0 4px #22c55e); opacity: 1; }
    50%  { filter: drop-shadow(0 0 12px #22c55e); opacity: 0.75; }
    100% { filter: drop-shadow(0 0 4px #22c55e); opacity: 1; }
  }
  @keyframes violation-pulse {
    0%   { background-color: #fef2f2; }
    50%  { background-color: #fee2e2; }
    100% { background-color: #fef2f2; }
  }
  .shield-pulse { animation: shield-pulse 2s ease-in-out infinite; cursor: pointer; }
  .violation-row { animation: violation-pulse 3s ease-in-out infinite; }
  .feed-item { transition: all 0.3s ease; }
`;

// ── Shield icon (SVG) ─────────────────────────────────────────────────────────

function ShieldIcon({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className="shield-pulse"
      style={{ color: "#22c55e" }}
    >
      <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
    </svg>
  );
}

// ── Proof Detail Modal ─────────────────────────────────────────────────────────

function ProofModal({
  modal,
  onClose,
  onVerify,
}: {
  modal: ModalState;
  onClose: () => void;
  onVerify: () => void;
}) {
  const { record, verifyResult, verifying } = modal;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#0f172a",
          border: "1px solid #334155",
          borderRadius: 12,
          padding: "2rem",
          maxWidth: 680,
          width: "90%",
          maxHeight: "85vh",
          overflowY: "auto",
          fontFamily: "monospace",
          color: "#e2e8f0",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
          <h2 style={{ margin: 0, color: "#22c55e", fontSize: "1.1rem" }}>
            Proof of Integrity — {record.vehicle_VIN}
          </h2>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "1.2rem" }}
          >
            ✕
          </button>
        </div>

        {/* Public fields */}
        <section style={{ marginBottom: "1.5rem" }}>
          <h3 style={{ color: "#94a3b8", fontSize: "0.75rem", letterSpacing: "0.1em", margin: "0 0 0.5rem" }}>
            PUBLIC SIGNALS
          </h3>
          <div style={{ background: "#1e293b", padding: "0.75rem", borderRadius: 6 }}>
            <div style={{ marginBottom: "0.5rem" }}>
              <span style={{ color: "#64748b" }}>Speed Limit (public): </span>
              <span style={{ color: "#f8fafc" }}>{record.speed_limit} km/h</span>
            </div>
            <div style={{ marginBottom: "0.5rem" }}>
              <span style={{ color: "#64748b" }}>Telemetry Hash (Poseidon commitment): </span>
              <br />
              <code style={{ color: "#a78bfa", fontSize: "0.75rem", wordBreak: "break-all" }}>
                {record.telemetryHash}
              </code>
            </div>
            <div>
              <span style={{ color: "#64748b" }}>Public Signals Array: </span>
              <br />
              <code style={{ color: "#a78bfa", fontSize: "0.75rem" }}>
                [{record.publicSignals.join(", ")}]
              </code>
            </div>
          </div>
        </section>

        {/* Privacy notice */}
        <div
          style={{
            background: "#1e3a5f",
            border: "1px solid #1e40af",
            borderRadius: 6,
            padding: "0.75rem",
            marginBottom: "1.5rem",
            fontSize: "0.8rem",
            color: "#93c5fd",
          }}
        >
          The actual vehicle speed is <strong>not stored anywhere</strong>. It existed only as a
          private witness during proof generation and was never persisted. The Poseidon hash above
          commits to the speed without revealing it.
        </div>

        {/* Verify button */}
        <div style={{ marginBottom: "1.5rem" }}>
          <button
            onClick={onVerify}
            disabled={verifying}
            style={{
              background: verifying ? "#334155" : "#1d4ed8",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "0.6rem 1.4rem",
              cursor: verifying ? "not-allowed" : "pointer",
              fontSize: "0.9rem",
              fontFamily: "monospace",
            }}
          >
            {verifying ? "Running snarkjs.groth16.verify()..." : "Verify Proof On-Demand"}
          </button>

          {verifyResult && (
            <div
              style={{
                marginTop: "0.75rem",
                padding: "0.75rem",
                background: verifyResult.valid ? "#14532d" : "#450a0a",
                border: `1px solid ${verifyResult.valid ? "#166534" : "#991b1b"}`,
                borderRadius: 6,
                color: verifyResult.valid ? "#86efac" : "#fca5a5",
                fontWeight: "bold",
              }}
            >
              {verifyResult.valid ? "✓ VALID — Proof is cryptographically sound" : "✗ TAMPERED — Proof verification failed"}
            </div>
          )}
        </div>

        {/* Proof metadata */}
        <section>
          <h3 style={{ color: "#94a3b8", fontSize: "0.75rem", letterSpacing: "0.1em", margin: "0 0 0.5rem" }}>
            METADATA
          </h3>
          <div style={{ background: "#1e293b", padding: "0.75rem", borderRadius: 6, fontSize: "0.8rem" }}>
            <div><span style={{ color: "#64748b" }}>Proof ID: </span><span>{record.proof_id}</span></div>
            <div><span style={{ color: "#64748b" }}>Vehicle Data ID: </span><span>{record.vehicle_data_id}</span></div>
            <div><span style={{ color: "#64748b" }}>Telemetry Timestamp: </span><span>{record.timestamp}</span></div>
            <div><span style={{ color: "#64748b" }}>Proof Generated: </span><span>{record.proofCreatedAt}</span></div>
            <div>
              <span style={{ color: "#64748b" }}>Verification Status: </span>
              <span style={{
                color: record.verifiedStatus === "verified_valid" ? "#22c55e"
                  : record.verifiedStatus === "verified_tampered" ? "#ef4444"
                  : "#f59e0b",
              }}>
                {record.verifiedStatus}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AuditorPage() {
  const [data, setData] = useState<AuditorData | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [lastRefresh, setLastRefresh] = useState<string>("");

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/auditor");
      if (res.ok) {
        const json = await res.json();
        setData(json);
        setLastRefresh(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.error("Auditor fetch error:", err);
    }
  }, []);

  // Auto-refresh every 5 seconds (same pattern as alerts/page.tsx)
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const openModal = (record: CompliantRecord) => {
    setModal({ record, verifyResult: null, verifying: false });
  };

  const closeModal = () => setModal(null);

  const handleVerify = async () => {
    if (!modal) return;
    setModal((m) => m ? { ...m, verifying: true } : m);

    try {
      const res = await fetch("/api/zkp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proof_id: modal.record.proof_id }),
      });
      const result: VerifyResult = await res.json();
      setModal((m) => m ? { ...m, verifyResult: result, verifying: false } : m);
      // Refresh data so status column updates
      fetchData();
    } catch {
      setModal((m) => m ? { ...m, verifying: false } : m);
    }
  };

  return (
    <>
      <style>{STYLES}</style>

      <div
        style={{
          minHeight: "100vh",
          background: "#020617",
          color: "#e2e8f0",
          fontFamily: "monospace",
          padding: "2rem",
        }}
      >
        {/* Header */}
        <div style={{ marginBottom: "2rem" }}>
          <h1 style={{ margin: 0, fontSize: "1.5rem", color: "#f8fafc" }}>
            Fleet Compliance Auditor
          </h1>
          <p style={{ color: "#64748b", margin: "0.25rem 0 0" }}>
            Zero-Knowledge Proof Dashboard · Auto-refreshes every 5s
            {lastRefresh && ` · Last updated: ${lastRefresh}`}
          </p>
          {data && (
            <div style={{ display: "flex", gap: "1.5rem", marginTop: "1rem" }}>
              <div
                style={{
                  background: "#14532d",
                  border: "1px solid #166534",
                  borderRadius: 8,
                  padding: "0.5rem 1rem",
                  color: "#86efac",
                }}
              >
                ✓ {data.summary.compliantCount} Compliant
              </div>
              <div
                style={{
                  background: "#450a0a",
                  border: "1px solid #991b1b",
                  borderRadius: 8,
                  padding: "0.5rem 1rem",
                  color: "#fca5a5",
                }}
              >
                ⚠ {data.summary.violationCount} Violations
              </div>
            </div>
          )}
        </div>

        {/* Two-column layout */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}>

          {/* ── Left: Live Feed of Compliant Records ──────────────────── */}
          <div>
            <h2 style={{ color: "#94a3b8", fontSize: "0.8rem", letterSpacing: "0.1em", margin: "0 0 1rem" }}>
              LIVE PROOF FEED
            </h2>
            <div
              style={{
                background: "#0f172a",
                border: "1px solid #1e293b",
                borderRadius: 8,
                overflow: "hidden",
                maxHeight: "70vh",
                overflowY: "auto",
              }}
            >
              {!data ? (
                <div style={{ padding: "1.5rem", color: "#475569" }}>Loading...</div>
              ) : data.compliant.length === 0 ? (
                <div style={{ padding: "1.5rem", color: "#475569" }}>No proofs yet.</div>
              ) : (
                data.compliant.map((record) => (
                  <div
                    key={record.proof_id}
                    className="feed-item"
                    onClick={() => openModal(record)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "1rem",
                      padding: "0.85rem 1.25rem",
                      borderBottom: "1px solid #1e293b",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#1e293b")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <ShieldIcon size={28} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: "bold", color: "#f8fafc" }}>
                        {record.vehicle_VIN}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                        {record.timestamp} · Limit {record.speed_limit} km/h
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: "0.7rem",
                        color:
                          record.verifiedStatus === "verified_valid"
                            ? "#22c55e"
                            : record.verifiedStatus === "verified_tampered"
                            ? "#ef4444"
                            : "#f59e0b",
                        textAlign: "right",
                      }}
                    >
                      {record.verifiedStatus === "unverified" ? "tap to verify" : record.verifiedStatus}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* ── Right: Violations (Gaps) ───────────────────────────────── */}
          <div>
            <h2 style={{ color: "#94a3b8", fontSize: "0.8rem", letterSpacing: "0.1em", margin: "0 0 1rem" }}>
              COMPLIANCE VIOLATIONS — MISSING PROOFS
            </h2>
            <div
              style={{
                background: "#0f172a",
                border: "1px solid #1e293b",
                borderRadius: 8,
                overflow: "hidden",
                maxHeight: "70vh",
                overflowY: "auto",
              }}
            >
              {!data ? (
                <div style={{ padding: "1.5rem", color: "#475569" }}>Loading...</div>
              ) : data.violations.length === 0 ? (
                <div style={{ padding: "1.5rem", color: "#22c55e" }}>
                  No violations detected.
                </div>
              ) : (
                data.violations.map((v) => (
                  <div
                    key={v.vehicle_data_id}
                    className="violation-row feed-item"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "1rem",
                      padding: "0.85rem 1.25rem",
                      borderBottom: "1px solid #1e293b",
                    }}
                  >
                    <span style={{ fontSize: "1.4rem" }}>⚠</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: "bold", color: "#fca5a5" }}>
                        {v.vehicle_VIN}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
                        {v.timestamp}
                      </div>
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "#ef4444" }}>
                      No ZK Proof
                    </div>
                  </div>
                ))
              )}
            </div>

            {data && data.violations.length > 0 && (
              <div
                style={{
                  marginTop: "0.75rem",
                  padding: "0.75rem",
                  background: "#1c0606",
                  border: "1px solid #7f1d1d",
                  borderRadius: 6,
                  fontSize: "0.75rem",
                  color: "#fca5a5",
                }}
              >
                A missing proof indicates the vehicle may have been travelling above the speed
                limit. The ZK circuit refuses to generate a proof when speed exceeds the limit —
                so the absence of a proof is itself evidence of a violation.
              </div>
            )}
          </div>
        </div>

        {/* How it works */}
        <div
          style={{
            marginTop: "2.5rem",
            padding: "1rem 1.5rem",
            background: "#0f172a",
            border: "1px solid #1e293b",
            borderRadius: 8,
            fontSize: "0.75rem",
            color: "#64748b",
            lineHeight: 1.6,
          }}
        >
          <strong style={{ color: "#94a3b8" }}>How ZK Proofs work here:</strong>
          &nbsp; When a vehicle submits telemetry, the system attempts to generate a Groth16 proof
          that <em>actualSpeed ≤ speedLimit</em> using the Circom circuit <code>speed_check.circom</code>.
          The speed is a <strong>private witness</strong> — it is never stored. The proof also contains
          a <strong>Poseidon commitment</strong> (telemetryHash) over (recordId, VIN, speed, timestamp),
          binding the proof to this exact record. Click any green shield to inspect the raw proof and
          run on-demand cryptographic verification via <code>snarkjs.groth16.verify()</code>.
        </div>
      </div>

      {/* Proof detail modal */}
      {modal && (
        <ProofModal modal={modal} onClose={closeModal} onVerify={handleVerify} />
      )}
    </>
  );
}
