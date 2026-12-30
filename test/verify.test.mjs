import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { canonicalJson, verifyResponse } from "../src/verify.mjs";

const verifySample = JSON.parse(fs.readFileSync(new URL("../examples/sample-verify.json", import.meta.url)));
const resolveSample = JSON.parse(fs.readFileSync(new URL("../examples/sample-resolve.json", import.meta.url)));

test("verifies signed /api/verify example", async () => {
  const r = await verifyResponse(verifySample);
  assert.equal(r.ok, true);
  assert.equal(r.payload.url, "https://example.com");
});

test("verifies signed /api/resolve example", async () => {
  const r = await verifyResponse(resolveSample);
  assert.equal(r.ok, true);
  assert.equal(r.payload.product, "Resolution Oracle");
});

test("rejects tampered resolution verdict", async () => {
  const tampered = structuredClone(resolveSample);
  tampered.resolution.verdict = tampered.resolution.verdict === "supported" ? "not_found" : "supported";
  const r = await verifyResponse(tampered);
  assert.equal(r.ok, false);
});

test("rejects wrong expected signer", async () => {
  const r = await verifyResponse(verifySample, { expectedSigner: "0x0000000000000000000000000000000000000001" });
  assert.equal(r.ok, false);
});

test("canonicalJson sorts keys recursively", () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');
});
