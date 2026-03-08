pragma circom 2.0.0;

include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/poseidon.circom";

/*
 * SpeedCheck circuit
 *
 * Proves two things simultaneously:
 *   1. actualSpeed <= speedLimit  (compliance)
 *   2. telemetryHash == Poseidon(recordId, vinHash, actualSpeed, timestampNum)
 *      (integrity — the proof is bound to a specific vehicle_data row)
 *
 * Private inputs (witness — hidden from verifier):
 *   actualSpeed   : vehicle speed in km/h, 8-bit (0–255)
 *   recordId      : vehicle_data.id as a field element
 *   vinHash       : VIN string encoded as BigInt (hex of UTF-8 bytes)
 *   timestampNum  : TIMESTAMP as UNIX epoch seconds
 *
 * Public inputs (visible to auditor/verifier):
 *   speedLimit    : the compliance threshold (e.g. 90)
 *   telemetryHash : Poseidon commitment over the four private inputs
 *
 * The circuit REFUSES to produce a proof if actualSpeed > speedLimit.
 * A "missing proof" for a vehicle_data row = compliance violation.
 */
template SpeedCheck() {
    // ── Private inputs ─────────────────────────────────────────────────
    signal input actualSpeed;    // km/h, must be in [0, 255]
    signal input recordId;       // vehicle_data primary key
    signal input vinHash;        // BigInt encoding of vehicle VIN string
    signal input timestampNum;   // UNIX epoch seconds

    // ── Public inputs ──────────────────────────────────────────────────
    signal input speedLimit;     // compliance threshold (90 km/h)
    signal input telemetryHash;  // Poseidon(recordId, vinHash, actualSpeed, timestampNum)

    // ── Constraint 1: Speed Compliance ─────────────────────────────────
    // LessEqThan(8): checks in[0] <= in[1] for 8-bit values (0–255)
    component lte = LessEqThan(8);
    lte.in[0] <== actualSpeed;
    lte.in[1] <== speedLimit;
    // This hard constraint makes proof generation impossible when speed > limit
    lte.out === 1;

    // ── Constraint 2: Telemetry Integrity ─────────────────────────────
    // Recompute Poseidon inside the circuit with all four fields.
    // This binds the proof to a specific vehicle_data record AND to the
    // exact actualSpeed used — the prover cannot substitute a different speed.
    component hasher = Poseidon(4);
    hasher.inputs[0] <== recordId;
    hasher.inputs[1] <== vinHash;
    hasher.inputs[2] <== actualSpeed;
    hasher.inputs[3] <== timestampNum;

    // The internally computed hash must equal the declared public commitment
    hasher.out === telemetryHash;
}

component main {public [speedLimit, telemetryHash]} = SpeedCheck();
