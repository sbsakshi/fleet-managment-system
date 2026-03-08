/**
 * POST /api/zkp/verify
 *
 * Verifies a Groth16 proof. Two modes:
 *
 * Mode 1 — by stored proof ID:
 *   Body: { proof_id: number }
 *   Fetches proof from DB, verifies cryptographically, updates `verified` column.
 *
 * Mode 2 — raw proof (for auditors with an externally supplied proof):
 *   Body: { proof: object, publicSignals: string[] }
 *   Verifies directly without touching the DB.
 *
 * Returns: { valid: boolean, publicSignals: string[] }
 * The actual speed is NEVER returned — it was never stored.
 */

import { NextRequest, NextResponse } from "next/server";
import db from "@/app/lib/db";
import { verifySpeedProof } from "@/app/lib/zkp/speedProof";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // ── Mode 1: verify by stored proof ID ───────────────────────────────
    if (typeof body.proof_id === "number") {
      const { proof_id } = body;

      const rows = await db.sql(
        `SELECT id, vehicle_VIN, speed_limit, telemetry_hash,
                proof, public_signals, verified
         FROM telemetry_proofs WHERE id = ?`,
        proof_id
      );

      if (!rows || rows.length === 0) {
        return NextResponse.json(
          { error: `No proof found with id: ${proof_id}` },
          { status: 404 }
        );
      }

      const row = rows[0];
      const proof: object = JSON.parse(row.proof);
      const publicSignals: string[] = JSON.parse(row.public_signals);

      const valid = await verifySpeedProof(proof, publicSignals);

      // Update verified status: 1 = valid, 2 = tampered/invalid
      await db.sql(
        `UPDATE telemetry_proofs SET verified = ? WHERE id = ?`,
        valid ? 1 : 2,
        proof_id
      );

      return NextResponse.json({
        proof_id,
        vehicle_VIN: row.vehicle_VIN,
        speed_limit: row.speed_limit,
        telemetryHash: row.telemetry_hash,
        publicSignals,
        valid,
        status: valid ? "verified_valid" : "verified_tampered",
      });
    }

    // ── Mode 2: raw proof supplied directly ─────────────────────────────
    if (body.proof && body.publicSignals) {
      const valid = await verifySpeedProof(body.proof, body.publicSignals);
      return NextResponse.json({ valid, publicSignals: body.publicSignals });
    }

    return NextResponse.json(
      { error: "Provide either proof_id or both proof + publicSignals" },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("[/api/zkp/verify] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
