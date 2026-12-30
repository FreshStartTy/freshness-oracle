// Offline verifier for Freshness Oracle responses.
// Zero server dependencies: only viem's verifyMessage + standard JSON.

import { verifyMessage } from "viem";

/** Stable JSON: recursively sort object keys so signatures are deterministic. */
export function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = canonicalize(value[key]);
    return out;
  }
  return value;
}

export function canonicalJson(value) {
  return JSON.stringify(canonicalize(value));
}

/** Extract the signed payload from a Freshness Oracle response. */
export function signedPayload(response) {
  if (response && typeof response === "object") {
    if (response.resolution && typeof response.resolution === "object") return response.resolution;
    if (response.attestation && typeof response.attestation === "object") return response.attestation;
  }
  throw new Error("response contains neither resolution nor attestation");
}

/** Verify an EIP-191 signature over the canonical JSON of a payload. */
export async function verifySignedPayload(payload, signature, signer, expectedSigner) {
  if (!signature || !signer) return false;
  if (expectedSigner && signer.toLowerCase() !== expectedSigner.toLowerCase()) return false;
  try {
    return await verifyMessage({
      address: signer,
      message: canonicalJson(payload),
      signature,
    });
  } catch {
    return false;
  }
}

/**
 * Verify a full Freshness Oracle HTTP response body.
 * @param {object} response JSON body from /api/verify or /api/resolve*
 * @param {{ expectedSigner?: string }} [options]
 */
export async function verifyResponse(response, options = {}) {
  const payload = signedPayload(response);
  const ok = await verifySignedPayload(
    payload,
    response.signature,
    response.signer,
    options.expectedSigner,
  );
  return { ok, payload, signer: response.signer ?? null };
}
