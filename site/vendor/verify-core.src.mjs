// Freshness Oracle in-browser verifier. Bundled to verify-core.js with esbuild.
// Recomputes canonical JSON, checks the content hash, and recovers the EIP-191 signer.
import { secp256k1 } from "@noble/curves/secp256k1";
import { keccak_256 } from "@noble/hashes/sha3";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";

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

export function sha256Hex(text) {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

export function recoverSigner(message, signature) {
  if (typeof message !== "string" || typeof signature !== "string") {
    throw new Error("message and signature must be strings");
  }
  const sig = signature.startsWith("0x") ? signature.slice(2) : signature;
  if (!/^[0-9a-fA-F]{130}$/.test(sig)) throw new Error("signature must be 65 bytes of hex");
  const bytes = hexToBytes(sig);
  let v = bytes[64];
  if (v >= 35) v = (v - 35) % 2;
  if (v === 0 || v === 1) v += 27;
  if (v !== 27 && v !== 28) throw new Error("unsupported signature recovery value");
  const msgBytes = utf8ToBytes(message);
  const prefix = utf8ToBytes(`\x19Ethereum Signed Message:\n${msgBytes.length}`);
  const hash = keccak_256(new Uint8Array([...prefix, ...msgBytes]));
  const compact = bytes.slice(0, 64);
  const sigObj = secp256k1.Signature.fromCompact(compact).addRecoveryBit(v - 27);
  const pub = sigObj.recoverPublicKey(hash).toRawBytes(false);
  const addr = keccak_256(pub.slice(1)).slice(-20);
  return "0x" + bytesToHex(addr);
}

/**
 * Verify a Freshness Oracle response ({ attestation | resolution, signature, signer }).
 * Recomputes the content hash from `text` when present, and checks the EIP-191 signature.
 */
export function verifyOracleProof(input, options = {}) {
  const body = typeof input === "string" ? JSON.parse(input) : input;
  if (!body || typeof body !== "object") throw new Error("proof must be a JSON object");
  const payload = body.attestation || body.resolution;
  if (!payload || typeof payload !== "object") {
    throw new Error("proof needs an attestation or resolution object");
  }
  const expectedSigner = options.expectedSigner || "0xE905883b00db53DfC2c15587ccEDc57350c928D1";
  const message = body.verify && typeof body.verify.message === "string"
    ? body.verify.message
    : canonicalJson(payload);
  const canonicalMatches = message === canonicalJson(payload);
  const signature = body.signature || options.signature;
  const recovered = recoverSigner(message, signature);
  const signerOk = recovered.toLowerCase() === String(expectedSigner).toLowerCase();
  const declaredSignerOk = !body.signer || String(body.signer).toLowerCase() === recovered.toLowerCase();
  let contentHashOk = null;
  if (typeof body.text === "string" && typeof payload.contentHash === "string") {
    contentHashOk = sha256Hex(body.text) === payload.contentHash;
  }
  let evidenceHashesOk = null;
  if (Array.isArray(payload.evidence)) {
    evidenceHashesOk = payload.evidence.every(
      (e) => !e || typeof e.contentHash !== "string" || /^[0-9a-f]{64}$/i.test(e.contentHash),
    );
  }
  return {
    ok: signerOk && declaredSignerOk && canonicalMatches && contentHashOk !== false && evidenceHashesOk !== false,
    scheme: "eip191",
    recovered,
    expectedSigner,
    signerOk,
    declaredSignerOk,
    canonicalMatches,
    contentHashOk,
    evidenceHashesOk,
    payloadKind: body.attestation ? "attestation" : "resolution",
    verifiedAt: payload.verifiedAt || payload.resolvedAt || null,
    contentHash: payload.contentHash || null,
    messageLength: message.length,
  };
}
