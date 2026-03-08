/**
 * test-zkp.mjs — Quick sanity test for the ZKP pipeline
 * Run with: node scripts/test-zkp.mjs
 *
 * Tests:
 *   1. Poseidon hash computation (circomlibjs)
 *   2. Proof generation for compliant speed (should succeed)
 *   3. Proof verification (should return true)
 *   4. Proof generation for non-compliant speed (should throw)
 */

import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

// ── Poseidon hash helper (inline, mirrors poseidon.ts) ─────────────────────
function vinToBigInt(vin) {
  const hex = Buffer.from(vin, "utf8").toString("hex");
  return BigInt("0x" + hex);
}

function timestampToNum(ts) {
  return BigInt(Math.floor(new Date(ts).getTime() / 1000));
}

async function computeTelemetryHash(poseidon, row) {
  const inputs = [
    BigInt(row.id),
    vinToBigInt(row.vehicle_VIN),
    BigInt(row.speed),
    timestampToNum(row.TIMESTAMP),
  ];
  const result = poseidon(inputs);
  return poseidon.F.toString(result);
}

// ── Main ───────────────────────────────────────────────────────────────────
async function main() {
  console.log("=== ZKP Sanity Test ===\n");

  // 1. Build Poseidon
  process.stdout.write("1. Loading circomlibjs Poseidon... ");
  const { buildPoseidon } = await import("circomlibjs");
  const poseidon = await buildPoseidon();
  console.log("OK");

  // 2. Test row (compliant)
  const compliantRow = {
    id: 42,
    vehicle_VIN: "VIN-1003",
    speed: 75,           // Under 90 km/h → should succeed
    TIMESTAMP: "2026-02-22T10:00:00.000Z",
  };

  process.stdout.write("2. Computing telemetryHash for speed=75... ");
  const telemetryHash = await computeTelemetryHash(poseidon, compliantRow);
  console.log(`OK\n   Hash: ${telemetryHash.slice(0, 40)}...`);

  // 3. Build circuit input
  const circuitInput = {
    actualSpeed:  compliantRow.speed,
    recordId:     compliantRow.id,
    vinHash:      vinToBigInt(compliantRow.vehicle_VIN).toString(),
    timestampNum: Number(timestampToNum(compliantRow.TIMESTAMP)),
    speedLimit:   90,
    telemetryHash,
  };

  // 4. Generate proof
  process.stdout.write("3. Generating Groth16 proof (speed=75 ≤ 90)... ");
  const snarkjs = await import("snarkjs");
  const WASM = path.join(ROOT, "circuits/build/speed_check_js/speed_check.wasm");
  const ZKEY = path.join(ROOT, "circuits/build/speed_check_final.zkey");
  const VKEY_PATH = path.join(ROOT, "circuits/build/verificationKey.json");

  const { proof, publicSignals } = await snarkjs.groth16.fullProve(circuitInput, WASM, ZKEY);
  console.log("OK");
  console.log(`   Public signals: [${publicSignals.join(", ")}]`);

  // 5. Verify proof
  process.stdout.write("4. Verifying proof... ");
  const { readFileSync } = await import("fs");
  const vKey = JSON.parse(readFileSync(VKEY_PATH, "utf-8"));
  const valid = await snarkjs.groth16.verify(vKey, publicSignals, proof);
  console.log(valid ? "VALID ✓" : "FAILED ✗");
  if (!valid) process.exit(1);

  // 6. Test non-compliant speed (should fail)
  process.stdout.write("5. Attempting proof for speed=110 > 90 (should throw)... ");
  const violatingRow = { ...compliantRow, speed: 110 };
  const violatingHash = await computeTelemetryHash(poseidon, violatingRow);
  const violatingInput = { ...circuitInput, actualSpeed: 110, telemetryHash: violatingHash };
  try {
    await snarkjs.groth16.fullProve(violatingInput, WASM, ZKEY);
    console.log("FAILED — should have thrown!");
    process.exit(1);
  } catch {
    console.log("Correctly refused (constraint failed) ✓");
  }

  console.log("\n=== All tests passed! ZKP pipeline is working correctly. ===");
}

main().catch((err) => {
  console.error("\n[FATAL]", err);
  process.exit(1);
});
