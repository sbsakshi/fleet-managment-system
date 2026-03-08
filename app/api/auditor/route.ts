/**
 * GET /api/auditor
 *
 * Returns the full compliance picture for the Auditor Dashboard:
 *
 *   compliant  — vehicle_data rows that HAVE a corresponding proof
 *   violations — vehicle_data rows with NO proof (the "gap" = compliance violation)
 *
 * The actual speed column is intentionally excluded from all results.
 * Auditors can verify any proof by calling POST /api/zkp/verify.
 *
 * Query params:
 *   vehicle_VIN (optional) — filter to a single vehicle
 */

import { NextRequest, NextResponse } from "next/server";
import db from "@/app/lib/db";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const vinFilter = searchParams.get("vehicle_VIN");

    const vinCondition = vinFilter ? "AND vd.vehicle_VIN = ?" : "";
    const params: (string | number)[] = vinFilter ? [vinFilter] : [];

    // ── Compliant: vehicle_data rows with a matching proof ─────────────
    const compliantRows = await db.sql(
      `SELECT
         vd.id            AS vehicle_data_id,
         vd.vehicle_VIN,
         vd.TIMESTAMP,
         tp.id            AS proof_id,
         tp.speed_limit,
         tp.telemetry_hash,
         tp.public_signals,
         tp.verified,
         tp.created_at    AS proof_created_at
       FROM vehicle_data vd
       INNER JOIN telemetry_proofs tp ON vd.id = tp.vehicle_data_id
       WHERE 1=1 ${vinCondition}
       ORDER BY vd.TIMESTAMP DESC
       LIMIT 200`,
      ...params
    );

    // ── Violations: vehicle_data rows with NO proof ────────────────────
    const violationRows = await db.sql(
      `SELECT
         vd.id            AS vehicle_data_id,
         vd.vehicle_VIN,
         vd.TIMESTAMP
       FROM vehicle_data vd
       LEFT JOIN telemetry_proofs tp ON vd.id = tp.vehicle_data_id
       WHERE tp.id IS NULL ${vinCondition}
       ORDER BY vd.TIMESTAMP DESC
       LIMIT 200`,
      ...params
    );

    // Parse JSON columns and map verified integer to status label
    const compliant = compliantRows.map((r: Record<string, unknown>) => ({
      vehicle_data_id: r.vehicle_data_id,
      vehicle_VIN:     r.vehicle_VIN,
      timestamp:       r.TIMESTAMP,
      proof_id:        r.proof_id,
      speed_limit:     r.speed_limit,
      telemetryHash:   r.telemetry_hash,
      publicSignals:   JSON.parse(r.public_signals as string),
      proofCreatedAt:  r.proof_created_at,
      verifiedStatus:
        r.verified === 0 ? "unverified"
        : r.verified === 1 ? "verified_valid"
        : "verified_tampered",
    }));

    const violations = violationRows.map((r: Record<string, unknown>) => ({
      vehicle_data_id: r.vehicle_data_id,
      vehicle_VIN:     r.vehicle_VIN,
      timestamp:       r.TIMESTAMP,
    }));

    return NextResponse.json({
      compliant,
      violations,
      summary: {
        compliantCount:  compliant.length,
        violationCount:  violations.length,
      },
    });
  } catch (err: unknown) {
    console.error("[/api/auditor] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
