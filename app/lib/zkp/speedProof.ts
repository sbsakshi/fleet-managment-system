/**
 * speedProof.ts
 *
 * Core ZKP library: proof generation and verification for speed compliance.
 *
 * generateSpeedProof — proves actualSpeed <= speedLimit without revealing speed
 * verifySpeedProof   — cryptographic verification using only public signals
 *
 * All paths point into circuits/build/ which holds the pre-compiled artifacts:
 *   speed_check_js/speed_check.wasm  — WASM witness calculator
 *   speed_check_final.zkey           — Groth16 proving key
 *   verificationKey.json             — Groth16 verification key
 */

import path from "path";
import fs from "fs";
import { buildCircuitInput, TelemetryRow } from "./poseidon";
export type { TelemetryRow }; // re-export so API routes can import from one place

const BUILD      = path.join(process.cwd(), "circuits", "build");
const WASM_PATH  = path.join(BUILD, "speed_check_js", "speed_check.wasm");
const ZKEY_PATH  = path.join(BUILD, "speed_check_final.zkey");
const VKEY_PATH  = path.join(BUILD, "verificationKey.json");

// Cache the verification key — it's read-only and doesn't change at runtime
let cachedVKey: object | null = null;

function getVerificationKey(): object {
  if (!cachedVKey) {
    cachedVKey = JSON.parse(fs.readFileSync(VKEY_PATH, "utf-8"));
  }
  return cachedVKey!;
}

export interface ProofResult {
  proof: object;
  publicSignals: string[];
  telemetryHash: string; // decimal string of the Poseidon commitment
}

/**
 * generateSpeedProof
 *
 * Generates a Groth16 proof that row.speed <= speedLimit.
 *
 * The actual speed is used only as a private witness inside fullProve()
 * and is NEVER returned, logged, or stored by this function.
 *
 * @throws  If row.speed > speedLimit — the circuit constraint `lte.out === 1`
 *          is unsatisfied and snarkjs cannot produce a witness.
 */
export async function generateSpeedProof(
  row: TelemetryRow,
  speedLimit = 90
): Promise<ProofResult> {
  // Dynamic import: snarkjs is CommonJS-heavy; avoids top-level ESM issues
  const snarkjs = await import("snarkjs");

  // Build the full circuit input (private + public fields)
  const input = await buildCircuitInput(row, speedLimit);

  // fullProve: computes witness + generates Groth16 proof in one call
  // This takes ~1-3s on cold WASM load, ~500ms after caching
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    input,
    WASM_PATH,
    ZKEY_PATH
  );

  return {
    proof,
    publicSignals,
    telemetryHash: String(input.telemetryHash),
  };
}

/**
 * verifySpeedProof
 *
 * Pure cryptographic verification — no secret knowledge required.
 * The verifier only uses: proof + publicSignals + verificationKey.json
 *
 * publicSignals for this circuit (as returned by fullProve):
 *   [0] = speedLimit field element
 *   [1] = telemetryHash field element
 *
 * @returns true if the proof is cryptographically valid, false otherwise
 */
export async function verifySpeedProof(
  proof: object,
  publicSignals: string[]
): Promise<boolean> {
  const snarkjs = await import("snarkjs");
  const vKey = getVerificationKey();
  return snarkjs.groth16.verify(vKey, publicSignals, proof);
}
