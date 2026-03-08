/**
 * POST /api/zkp/prove
 *
 * Generates a Groth16 ZK proof for a specific vehicle_data record.
 *
 * Request body:
 *   { vehicle_data_id: number, speed_limit?: number }
 *
 * Behaviour:
 *   - speed <= speed_limit → proof stored in telemetry_proofs, returns 201
 *   - speed >  speed_limit → circuit refuses; returns 422 (no row inserted)
 *
 * The actual speed is fetched from the DB, used as a private witness, and
 * is NEVER returned to the caller or persisted in telemetry_proofs.
 */

import { NextRequest, NextResponse } from "next/server";
import db from "@/app/lib/db";
import { generateSpeedProof, TelemetryRow } from "@/app/lib/zkp/speedProof";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { vehicle_data_id, speed_limit = 90 } = body;

    if (typeof vehicle_data_id !== "number") {
      return NextResponse.json(
        { error: "vehicle_data_id (number) is required" },
        { status: 400 }
      );
    }

    // Fetch the telemetry row — we need speed for the private witness
    const rows = await db.sql(
      `SELECT id, vehicle_VIN, speed, TIMESTAMP
       FROM vehicle_data WHERE id = ?`,
      vehicle_data_id
    );

    if (!rows || rows.length === 0) {
      return NextResponse.json(
        { error: `No vehicle_data record found with id: ${vehicle_data_id}` },
        { status: 404 }
      );
    }

    // Check if a proof already exists for this record
    const existing = await db.sql(
      `SELECT id FROM telemetry_proofs WHERE vehicle_data_id = ?`,
      vehicle_data_id
    );
    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: "Proof already exists for this record", proof_id: existing[0].id },
        { status: 409 }
      );
    }

    const row = rows[0] as TelemetryRow;

    // Attempt proof generation — throws if speed > speed_limit
    let result;
    try {
      result = await generateSpeedProof(row, speed_limit);
    } catch {
      // Circuit constraint failed: speed > speed_limit
      // No proof is inserted — the GAP in telemetry_proofs signals a violation
      return NextResponse.json(
        {
          error: "Circuit constraint failed: speed exceeds limit. No proof generated.",
          compliant: false,
          vehicle_data_id,
        },
        { status: 422 }
      );
    }

    const { proof, publicSignals, telemetryHash } = result;

    // Store proof WITHOUT the speed value
    await db.sql(
      `INSERT INTO telemetry_proofs
         (vehicle_data_id, vehicle_VIN, speed_limit, telemetry_hash, proof, public_signals, verified)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      vehicle_data_id,
      row.vehicle_VIN,
      speed_limit,
      telemetryHash,
      JSON.stringify(proof),
      JSON.stringify(publicSignals)
    );

    const inserted = await db.sql(
      `SELECT id FROM telemetry_proofs WHERE vehicle_data_id = ?`,
      vehicle_data_id
    );

    return NextResponse.json(
      {
        message: "Proof generated and stored successfully",
        proof_id: inserted[0]?.id,
        vehicle_data_id,
        vehicle_VIN: row.vehicle_VIN,
        speed_limit,
        telemetryHash,
        publicSignals,
        compliant: true,
        // proof JSON is intentionally not returned here (large); use /verify to fetch
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("[/api/zkp/prove] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
