// Freshness Oracle — page logic for the proof workbench.
// The same operations back the page's buttons and the agents' website_* tools.
import { verifyOracleProof } from "./vendor/verify-core.js";

export const ORACLE_BASE = "https://gfecgchzdozxivlrqttm.supabase.co/functions/v1/freshness-oracle";
export const SIGNER = "0xE905883b00db53DfC2c15587ccEDc57350c928D1";
export const PAY_TO = "0xf9F8070DDEd90BA58ca149d68Ed4e3a55d16D8B5";
export const SITE_ORIGIN = new URL("./", import.meta.url).href.replace(/\/$/, "");
export const NETWORK_URL = `${SITE_ORIGIN}/freshness_oracle`;

export const TIERS = [
  { key: "quick", label: "Quick", priceUsd: 10, maxSources: 2, path: "/api/resolve", rule: "1 source match for supported" },
  { key: "deep", label: "Deep", priceUsd: 25, maxSources: 5, path: "/api/resolve/deep", rule: "2+ source matches for supported" },
  { key: "rush", label: "Rush", priceUsd: 50, maxSources: 10, path: "/api/resolve/rush", rule: "10 sources checked" },
];

export const CAN = [
  "Fetch a live signed snapshot (free preview) of any public HTTP(S) page, with optional claim matching.",
  "Verify the EIP-191 signature and SHA-256 content hash of any Freshness Oracle proof entirely in the browser.",
  "Seal a verified proof into this browser's local ledger (irreversible).",
  "Explain the Resolution Oracle tiers, prices, x402 payment flow, referral program and public agent artifacts.",
];

export const CANNOT = [
  "Pay an x402 resolution call from this page, or hold or move funds for the visitor.",
  "Verify pages behind logins, paywalls or bot walls, or guarantee that a page is truthful.",
  "Browse arbitrary websites beyond the oracle snapshot, run multi-source resolutions for free, or check private/local URLs.",
  "Sign in visitors, store proofs on a server, or send a sealed proof to another service.",
];

const LEDGER_KEY = "freshness-oracle-sealed-proofs-v1";

function validateUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return { ok: false, reason: "A page URL is required.", field: "url" };
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, reason: "Enter a full public http(s) URL, such as https://example.com.", field: "url" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "The URL must start with http:// or https://.", field: "url" };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "::1" || host.endsWith(".localhost") || /^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)) {
    return { ok: false, reason: "The oracle only fetches public URLs, not localhost or private addresses.", field: "url" };
  }
  return { ok: true, url: parsed.href.replace(/#.*$/, "") };
}

function briefProof(body, verification) {
  const a = body.attestation || body.resolution || {};
  if (body.attestation) {
    return {
      kind: "attestation",
      url: a.url || null,
      finalUrl: a.finalUrl || null,
      title: a.title || null,
      httpStatus: a.httpStatus ?? null,
      verifiedAt: a.verifiedAt || null,
      claim: a.claim || null,
      claimPresent: a.claimPresent ?? null,
      contentHash: a.contentHash || null,
      signatureValid: Boolean(verification && verification.ok),
      signer: body.signer || (verification && verification.recovered) || null,
    };
  }
  return {
    kind: "resolution",
    tier: a.tier || null,
    question: a.question || null,
    verdict: a.verdict || null,
    confidence: a.confidence ?? null,
    resolvedAt: a.resolvedAt || null,
    sourcesChecked: a.sourcesChecked ?? null,
    sourcesFound: a.sourcesFound ?? null,
    signatureValid: Boolean(verification && verification.ok),
    signer: body.signer || (verification && verification.recovered) || null,
  };
}

export class OraclePage {
  constructor() {
    this.latest = null;
    this.ledger = [];
    this.version = 0;
    this.fetcher = (url, options) => fetch(url, options);
  }

  /** Load sealed proofs saved in this browser. */
  restore() {
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(LEDGER_KEY);
        const saved = raw ? JSON.parse(raw) : [];
        if (Array.isArray(saved)) this.ledger = saved.slice(0, 50);
      }
    } catch {
      this.ledger = [];
    }
    this.renderLedger();
  }

  persist() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LEDGER_KEY, JSON.stringify(this.ledger.slice(-50)));
      }
    } catch {
      // Local storage may be disabled; the in-memory ledger still works for this tab.
    }
  }

  /** Plain-JSON description of everything the page knows and can do. */
  getState() {
    const latest = this.latest;
    return {
      site: "Freshness Oracle — Open Trust Desk for the Agentic Web",
      networkUrl: NETWORK_URL,
      oracleBaseUrl: ORACLE_BASE,
      signer: SIGNER,
      payoutWallet: PAY_TO,
      endpoints: [
        { path: "/api/preview", price: "free preview", signed: true, description: "Signed snapshot used by this page." },
        { path: "/api/verify", price: "$0.02", description: "Micro snapshot sold to agents via x402." },
        ...TIERS.map((t) => ({
          path: t.path,
          price: `$${t.priceUsd}`,
          tier: t.key,
          maxSources: t.maxSources,
          rule: t.rule,
          description: `Resolution Oracle (${t.label}) — signed verdict + evidence from up to ${t.maxSources} sources.`,
        })),
      ],
      referral: {
        direct: "50%",
        twoLevel: "40% referrer + 10% uplink",
        how: "Append &ref=<evm-wallet> (and optional &up=<uplink-evm>) to any paid oracle call.",
        linkEndpoint: `${ORACLE_BASE}/api/referrals/link?wallet=<evm-address>`,
      },
      latestPreview: latest ? {
        request: latest.request,
        ...briefProof(latest.response, latest.verification),
        textExcerpt: typeof latest.response.text === "string" ? latest.response.text.slice(0, 400) : "",
      } : null,
      ledgerCount: this.ledger.length,
      ledger: this.ledger.map((p) => ({ ...p })),
      version: this.version,
      whatThisSiteCanDo: [...CAN],
      whatThisSiteCannotDo: [...CANNOT],
      links: {
        manifest: `${SITE_ORIGIN}/agent-manifest.json`,
        network: `${SITE_ORIGIN}/freshness_oracle.network.json`,
        source: "https://github.com/FreshStartTy/freshness-oracle",
        spec: "https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md",
      },
    };
  }

  /**
   * Fetch a free signed preview from the live oracle, verify it locally, and show it.
   * Refuses bad input with {ok:false, reason, field} before changing anything.
   */
  async previewUrl(url, claim = "") {
    const checked = validateUrl(url);
    if (!checked.ok) return checked;
    const claimText = String(claim || "").trim().slice(0, 300);
    const endpoint = new URL(`${ORACLE_BASE}/api/preview`);
    endpoint.searchParams.set("url", checked.url);
    if (claimText) endpoint.searchParams.set("claim", claimText);

    this.setStatus("Fetching a signed snapshot from the oracle…");
    let response;
    try {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 25000) : null;
      try {
        const res = await this.fetcher(endpoint.toString(), {
          method: "GET",
          headers: { accept: "application/json" },
          signal: controller ? controller.signal : undefined,
        });
        response = await res.json();
        if (!res.ok || !response.ok) {
          const reason = response && response.error ? response.error : `The oracle answered HTTP ${res.status}.`;
          this.setStatus(reason, "error");
          return { ok: false, reason, field: "url" };
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (error) {
      const reason = error && error.name === "AbortError"
        ? "The oracle timed out fetching that page."
        : `Could not reach the oracle: ${error && error.message ? error.message : String(error)}`;
      this.setStatus(reason, "error");
      return { ok: false, reason, field: "url" };
    }

    let verification;
    try {
      verification = verifyOracleProof(response, { expectedSigner: SIGNER });
    } catch (error) {
      verification = { ok: false, error: String(error && error.message ? error.message : error) };
    }

    this.latest = {
      request: { url: checked.url, claim: claimText },
      response,
      verification,
    };
    this.version += 1;
    this.renderLatest();
    this.setStatus(
      verification.ok
        ? "Signed snapshot verified in your browser. The signature and content hash match."
        : "Snapshot received, but in-browser signature verification failed.",
      verification.ok ? "ok" : "error",
    );
    return {
      ok: true,
      preview: true,
      ...briefProof(response, verification),
      verification,
      version: this.version,
    };
  }

  /**
   * Verify a Freshness Oracle response offline: signature, canonical JSON and hash.
   * Changes nothing. Accepts a JSON string or an object; falls back to the latest preview.
   */
  verifyProof(proofInput) {
    let proof = proofInput;
    if (proof === undefined || proof === null || proof === "") {
      if (!this.latest) {
        return { ok: false, reason: "No proof to verify yet. Preview a page first, or paste a proof JSON object.", field: "proofJson" };
      }
      proof = this.latest.response;
    }
    if (typeof proof === "string") {
      try {
        proof = JSON.parse(proof);
      } catch (error) {
        return { ok: false, reason: `That is not valid JSON: ${error.message}`, field: "proofJson" };
      }
    }
    try {
      const result = verifyOracleProof(proof, { expectedSigner: SIGNER });
      return { ok: true, verification: result, ...briefProof(proof, result) };
    } catch (error) {
      return { ok: false, reason: String(error && error.message ? error.message : error), field: "proofJson" };
    }
  }

  /** Validate an irreversible seal call without changing anything. */
  checkSeal(args = {}) {
    const checked = validateUrl(args.url);
    if (!checked.ok) return checked;
    const claimText = String(args.claim || "").trim().slice(0, 300);
    const sameAsLatest = Boolean(
      this.latest
      && this.latest.request.url === checked.url
      && String(this.latest.request.claim || "") === claimText
    );
    return {
      ok: true,
      url: checked.url,
      claim: claimText,
      usesLatest: sameAsLatest,
      contentHash: sameAsLatest && this.latest.response.attestation ? this.latest.response.attestation.contentHash : null,
    };
  }

  /**
   * Irreversibly add a signed proof to this browser's append-only local ledger.
   * Reuses the current preview when it matches, otherwise captures a fresh snapshot.
   */
  async sealProof(args = {}) {
    const check = this.checkSeal(args);
    if (!check.ok) return check;
    let response;
    let verification;
    if (check.usesLatest) {
      response = this.latest.response;
      verification = this.latest.verification;
    } else {
      const preview = await this.previewUrl(check.url, check.claim);
      if (!preview.ok) return preview;
      response = this.latest.response;
      verification = this.latest.verification;
    }
    const attestation = response.attestation || response.resolution || {};
    const record = {
      id: this.ledger.length + 1,
      url: check.url,
      claim: check.claim || null,
      kind: response.attestation ? "attestation" : "resolution",
      title: attestation.title || null,
      httpStatus: attestation.httpStatus ?? null,
      verdict: attestation.verdict || null,
      contentHash: attestation.contentHash || null,
      verifiedAt: attestation.verifiedAt || attestation.resolvedAt || null,
      signatureValid: Boolean(verification && verification.ok),
      signer: response.signer || SIGNER,
      sealedAt: new Date().toISOString(),
    };
    this.ledger.push(record);
    this.version += 1;
    this.persist();
    this.renderLedger();
    this.setStatus(`Sealed proof #${record.id} into this browser's ledger.`, "ok");
    return { ok: true, sealed: { ...record }, ledgerCount: this.ledger.length, version: this.version };
  }

  renderLatest() {
    if (typeof document === "undefined" || !this.latest) return;
    const box = document.getElementById("preview-result");
    const response = this.latest.response;
    const a = response.attestation || {};
    const v = this.latest.verification || {};
    const verdict = response.attestation
      ? (a.claimPresent === true ? "Claim present" : a.claimPresent === false ? "Claim not found" : "Snapshot captured")
      : (a.verdict || "Resolution");
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set("result-verdict", verdict);
    set("result-url", a.url || this.latest.request.url);
    set("result-title", a.title || "(no title)");
    set("result-http", a.httpStatus === null || a.httpStatus === undefined ? "—" : String(a.httpStatus));
    set("result-time", a.verifiedAt || a.resolvedAt || "—");
    set("result-claim", a.claimPresent === null || a.claimPresent === undefined ? "—" : (a.claimPresent ? "Yes" : "No"));
    set("result-signer", response.signer || v.recovered || "—");
    set("result-hash", a.contentHash || "—");
    set("result-sig", response.signature || "—");
    set("result-text", typeof response.text === "string" && response.text ? response.text.slice(0, 700) : "No page text was captured.");
    const badge = document.getElementById("result-signature-badge");
    if (badge) {
      badge.textContent = v.ok ? "signature verified" : "signature invalid";
      badge.className = v.ok ? "badge badge-ok" : "badge badge-bad";
    }
    if (box) box.hidden = false;
    const seal = document.getElementById("seal-button");
    if (seal) seal.disabled = false;
    const network = document.getElementById("network-url");
    if (network) network.textContent = NETWORK_URL;
  }

  renderLedger() {
    if (typeof document === "undefined") return;
    const count = document.getElementById("ledger-count");
    if (count) count.textContent = String(this.ledger.length);
    const list = document.getElementById("ledger-list");
    if (!list || typeof list.replaceChildren !== "function") return;
    const items = this.ledger.slice(-8).reverse().map((p) => {
      const li = document.createElement("li");
      const hash = p.contentHash ? String(p.contentHash).slice(0, 16) : "no-hash";
      li.textContent = `#${p.id} ${p.url} · ${hash}… · ${p.signatureValid ? "verified" : "unverified"} · ${p.sealedAt}`;
      return li;
    });
    list.replaceChildren(...items);
  }

  setStatus(message, tone = "") {
    if (typeof document === "undefined") return;
    const status = document.getElementById("preview-status");
    if (!status) return;
    status.textContent = message;
    status.className = tone ? `status small ${tone}` : "status small";
  }

  setVerifyStatus(message, tone = "") {
    if (typeof document === "undefined") return;
    const status = document.getElementById("verify-status");
    if (!status) return;
    status.textContent = message;
    status.className = tone ? `status small ${tone}` : "status small";
  }
}

export class App {
  static page = new OraclePage();
}

function bindPageEvents() {
  const page = App.page;
  page.restore();
  const networkLabel = document.getElementById("network-url");
  if (networkLabel) networkLabel.textContent = NETWORK_URL;

  const form = document.getElementById("preview-form");
  if (form) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const url = document.getElementById("url-input")?.value || "";
      const claim = document.getElementById("claim-input")?.value || "";
      const button = document.getElementById("preview-button");
      if (button) button.disabled = true;
      try {
        await page.previewUrl(url, claim);
      } finally {
        if (button) button.disabled = false;
      }
    });
  }

  const seal = document.getElementById("seal-button");
  if (seal) {
    seal.addEventListener("click", async () => {
      if (!page.latest) {
        page.setStatus("Preview a page first, then seal its proof.", "error");
        return;
      }
      seal.disabled = true;
      try {
        const result = await page.sealProof({ url: page.latest.request.url, claim: page.latest.request.claim });
        if (!result.ok) {
          page.setStatus(result.reason || "Could not seal that proof.", "error");
          seal.disabled = false;
        }
      } finally {
        if (page.latest) seal.disabled = false;
      }
    });
  }

  const verify = document.getElementById("verify-button");
  if (verify) {
    verify.addEventListener("click", () => {
      const input = document.getElementById("proof-json")?.value || "";
      const result = page.verifyProof(input);
      if (!result.ok) {
        page.setVerifyStatus(result.reason, "error");
        return;
      }
      const v = result.verification;
      page.setVerifyStatus(
        v.ok
          ? `Valid ${v.payloadKind}: signature by ${v.recovered}${v.contentHashOk === true ? ", content hash matches" : ""}.`
          : `Invalid proof: recovered ${v.recovered}; signer okay: ${v.signerOk}; canonical JSON: ${v.canonicalMatches}; hash: ${v.contentHashOk}.`,
        v.ok ? "ok" : "error",
      );
    });
  }
}

if (typeof window !== "undefined") {
  bindPageEvents();
}
