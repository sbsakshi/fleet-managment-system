/**
 * poseidon.ts
 *
 * Off-chain Poseidon hash helper — MUST produce the same output as the
 * Poseidon(4) component inside speed_check.circom.
 *
 * Uses circomlibjs whose constants are identical to circomlib's Poseidon,
 * both operating over the BN128 scalar field.
 */

// Module-level singleton — buildPoseidon() is expensive; cache after first call
let poseidonFn: any = null;

async function getPoseidon() {
  if (!poseidonFn) {
    // circomlibjs is a CommonJS package; dynamic import avoids ESM issues
    const mod = await import("circomlibjs");
    poseidonFn = await mod.buildPoseidon();
  }
  return poseidonFn;
}

export interface TelemetryRow {
  id: number;
  vehicle_VIN: string;
  speed: number;
  TIMESTAMP: string; // ISO datetime string from SQLiteCloud
}

/**
 * vinToBigInt
 * Encodes a VIN string as a BigInt by treating its UTF-8 bytes as a hex number.
 * "VIN-1001" → 8 bytes → 64-bit number, well within the BN128 field (~254 bits).
 */
export function vinToBigInt(vin: string): bigint {
  const hex = Buffer.from(vin, "utf8").toString("hex");
  return BigInt("0x" + hex);
}

/**
 * timestampToNum
 * Converts an ISO timestamp string to UNIX epoch seconds as BigInt.
 */
export function timestampToNum(ts: string): bigint {
  return BigInt(Math.floor(new Date(ts).getTime() / 1000));
}

/**
 * computeTelemetryHash
 *
 * Computes Poseidon([recordId, vinHash, actualSpeed, timestampNum]).
 * This hash is used as the public `telemetryHash` input to the circuit,
 * binding the proof cryptographically to a specific vehicle_data row.
 *
 * Returns a decimal string (field element representation that snarkjs expects).
 */
export async function computeTelemetryHash(row: TelemetryRow): Promise<string> {
  const poseidon = await getPoseidon();

  const inputs = [
    BigInt(row.id),
    vinToBigInt(row.vehicle_VIN),
    BigInt(row.speed),
    timestampToNum(row.TIMESTAMP),
  ];

  const hashResult = poseidon(inputs);
  // F.toString converts the field element to a decimal string
  return poseidon.F.toString(hashResult);
}

/**
 * buildCircuitInput
 *
 * Assembles the complete input object for snarkjs.groth16.fullProve().
 * Private inputs (actualSpeed, recordId, vinHash, timestampNum) are included
 * here but are NEVER stored — they only exist in memory during proof generation.
 */
export async function buildCircuitInput(
  row: TelemetryRow,
  speedLimit: number
): Promise<Record<string, string | number>> {
  const telemetryHash = await computeTelemetryHash(row);
  const vinHash = vinToBigInt(row.vehicle_VIN).toString();
  const timestampNum = Number(timestampToNum(row.TIMESTAMP));

  return {
    // Private inputs — witness only, never returned to client or stored
    actualSpeed:  row.speed,
    recordId:     row.id,
    vinHash,
    timestampNum,
    // Public inputs — visible to verifier
    speedLimit,
    telemetryHash,
  };
}
