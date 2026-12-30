# Freshness Oracle

**Signed proof of what the web says — and signed resolutions of what's true — for AI agents.**

Freshness Oracle is a live x402-paywalled API on Base. Agents send a URL and optional claim (or a question) and get back a timestamped, content-hashed snapshot or multi-source resolution with an **EIP-191 signature** anyone can verify offline.

This repo publishes the **offline verifier SDK**, the **attestation JSON schema**, and signed example responses so any agent or inference marketplace can verify Freshness Oracle proofs without trusting the server.


## Open Agentic Web site (live)

**https://freshstartty.github.io/freshness-oracle/**

The `site/` folder is a working Open Agentic Website (MVP profile 0.3) around Freshness Oracle:
a browser proof workbench, three-agent Neuro SAN network (`freshness_oracle`), BYOK assistant,
in-browser EIP-191 verifier, and a read-only action bridge for peer sites.

- Network URL: `https://freshstartty.github.io/freshness-oracle/freshness_oracle`
- Manifest: `https://freshstartty.github.io/freshness-oracle/agent-manifest.json`
- Deployed to GitHub Pages by `.github/workflows/pages.yml`

## Live API

Base URL:

```
https://gfecgchzdozxivlrqttm.supabase.co/functions/v1/freshness-oracle
```

| Endpoint | Price (USDC on Base, x402) | What it returns |
| --- | --- | --- |
| `GET /api/verify?url=<url>&claim=<optional>` | `$0.02` | Snapshot of one URL: status, title, visible text, content hash, signature. |
| `GET /api/resolve?claim=<q>&url=<url>` | `$10` | Quick resolution: verdict + evidence from up to 2 sources. |
| `GET /api/resolve/deep?claim=<q>` | `$25` | Deep resolution: up to 5 sources; `supported` requires 2+ matching sources. |
| `GET /api/resolve/rush?claim=<q>` | `$50` | Rush resolution: up to 10 sources. |

Resolution calls accept `claim` (or `question`) plus repeatable `url=` or comma/newline-separated `urls=`. Omit URLs and the oracle searches Bing RSS for sources automatically.

Every unpaid request returns HTTP `402` with x402 payment instructions (`eip155:8453`, USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) and Bazaar discovery metadata. Any x402 client (e.g. `@x402/fetch`) pays and retries with the `X-PAYMENT` header.

### Example: verify a page

```bash
curl "https://gfecgchzdozxivlrqttm.supabase.co/functions/v1/freshness-oracle/api/verify?url=https://example.com&claim=Example%20Domain"
```

After payment:

```json
{
  "ok": true,
  "attestation": {
    "oracle": "freshness-oracle",
    "version": "2",
    "verifiedAt": "2026-12-30T22:50:00.000Z",
    "url": "https://example.com",
    "finalUrl": "https://example.com/",
    "httpStatus": 200,
    "title": "Example Domain",
    "contentHash": "sha256-of-returned-text",
    "claim": "Example Domain",
    "claimPresent": true
  },
  "text": "Example Domain ...",
  "signature": "0x...",
  "signer": "0xE905883b00db53DfC2c15587ccEDc57350c928D1"
}
```

### Example: resolve a claim

```bash
curl "https://gfecgchzdozxivlrqttm.supabase.co/functions/v1/freshness-oracle/api/resolve?claim=Example%20Domain&url=https://example.com"
```

```json
{
  "ok": true,
  "tier": "quick",
  "verdict": "supported",
  "confidence": 1,
  "resolution": {
    "oracle": "freshness-oracle",
    "product": "Resolution Oracle",
    "tier": "quick",
    "question": "Example Domain",
    "verdict": "supported",
    "confidence": 1,
    "sourcesChecked": 1,
    "sourcesFound": 1,
    "evidence": [
      {
        "url": "https://example.com",
        "found": true,
        "keywordCoverage": 1,
        "excerpt": "Example Domain This domain is for use in documentation examples...",
        "contentHash": "sha256..."
      }
    ]
  },
  "signature": "0x...",
  "signer": "0xE905883b00db53DfC2c15587ccEDc57350c928D1"
}
```

Verdicts: `supported` (claim found in the required number of sources), `partial` (found in some), `weak_match` (keyword overlap only), `not_found`, `inconclusive` (no sources could be checked).

## Verify offline

Signatures cover the **canonical JSON** of the signed payload — the `attestation` object for `/api/verify`, or the `resolution` object for `/api/resolve*` — with recursively sorted object keys.

```js
import { verifyResponse } from "freshness-oracle-verifier";

const res = await fetch(apiUrl, { headers: { "X-PAYMENT": payment } });
const body = await res.json();

const { ok, payload, signer } = await verifyResponse(body, {
  expectedSigner: "0xE905883b00db53DfC2c15587ccEDc57350c928D1",
});

if (!ok) throw new Error("bad Freshness Oracle signature");
console.log(payload.verdict ?? payload.claimPresent);
```

No SDK install needed if you only want to check once: `verifyMessage({ address: signer, message: canonicalJson(payload), signature })` from `viem`.

Verify the bundled examples with:

```bash
npm install
npm test
```

## What's in this repo

```
src/verify.mjs                  Offline verifier SDK (canonical JSON + EIP-191)
schema/attestation.schema.json  JSON Schema for verify + resolution responses
examples/sample-verify.json     Real signed /api/verify example
examples/sample-resolve.json    Real signed /api/resolve example
test/verify.test.mjs            Tamper-detection tests
```

## Why open

A verification layer is only useful if third parties can verify it. The verifier and schema are open so agents, wallets, and inference marketplaces can independently audit signatures, hashes, timestamps, and evidence without depending on a single vendor. The attestation surface is designed to extend from web pages and claims to model-identity and response attestations.

## License

MIT
