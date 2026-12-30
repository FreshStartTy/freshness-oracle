// Website actions for the Freshness Oracle open trust desk.
// agent-manifest.json loads this module through "actions.module". Only names in
// "actions.agentTools" become model tools, called website_<name>.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.stateAction());
    actions.register(SiteActions.previewAction());
    actions.register(SiteActions.verifyAction());
    actions.register(SiteActions.sealAction());
  }

  static stateAction() {
    return {
      name: "get_oracle_state",
      description: "Read the oracle desk's live facts and current page state: endpoint tiers and prices, referral terms, signer and payout addresses, the latest preview summary, the sealed-proof ledger and its version. Call it before answering questions about the oracle, prices, the current snapshot or the ledger, and again in each turn that needs current page state.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static previewAction() {
    return {
      name: "preview_url",
      description: "Call it only when the visitor asks to preview, capture or fact-check a page. Fetch a free, signed Freshness Oracle snapshot of a public http(s) URL (optional claim to look for), verify its EIP-191 signature and content hash in the browser, and show it in the workbench. Returns the verdict, title, HTTP status, content hash, signature status and an excerpt, or ok false with a reason. Does not pay for multi-source resolutions or seal anything.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["url"],
        properties: {
          url: {
            type: "string",
            minLength: 8,
            maxLength: 2000,
            default: "https://example.com",
            description: "Public http(s) URL to capture, from the visitor or a previous result. Not localhost or a private address.",
          },
          claim: {
            type: "string",
            maxLength: 300,
            default: "",
            description: "Optional short text to look for on the page, from the visitor. Leave empty to only snapshot the page.",
          },
        },
      },
      execute: (args) => App.page.previewUrl(args.url, args.claim || ""),
    };
  }

  static verifyAction() {
    return {
      name: "verify_proof",
      description: "Offline audit of an oracle proof: recompute canonical JSON, check the SHA-256 content hash when page text is present, and recover the EIP-191 signer address. Call it to verify the latest preview, or pass proofJson (a pasted attestation or resolution response). Changes nothing. Returns ok true with verification details, or ok false when no proof exists or the JSON is invalid.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          proofJson: {
            type: "string",
            maxLength: 30000,
            description: "Optional Freshness Oracle response JSON to audit. Leave empty to audit the latest preview on the page.",
          },
        },
      },
      execute: (args) => App.page.verifyProof(args.proofJson || ""),
    };
  }

  static sealAction() {
    return {
      name: "seal_proof",
      description: "Irreversibly append a signed proof to this browser's local ledger. Reuses the current preview when url and claim match it; otherwise captures a fresh signed snapshot first. The browser asks the visitor to confirm before it runs. Returns the sealed record and new version. It cannot be removed from the ledger by the site.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["url"],
        properties: {
          url: {
            type: "string",
            minLength: 8,
            maxLength: 2000,
            default: "https://example.com",
            description: "Public http(s) URL of the proof to seal, from the visitor or the latest preview.",
          },
          claim: {
            type: "string",
            maxLength: 300,
            default: "",
            description: "Optional claim text that was checked on that page. Leave empty when none was checked.",
          },
        },
      },
      execute: (args) => App.page.sealProof({ url: args.url, claim: args.claim || "" }),
    };
  }
}

export const registerActions = SiteActions.registerActions;
