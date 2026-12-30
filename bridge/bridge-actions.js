// Read-only actions shared with other agent websites through the action bridge.
// The bridge frame has no page, so each call uses a fresh browser-side oracle desk.
import { OraclePage, ORACLE_BASE, SIGNER, TIERS, CAN, CANNOT, NETWORK_URL, SITE_ORIGIN } from "../script.js";

class BridgeActions {
  static EVERY_SITE = ["*"];
  static page = new OraclePage();

  static registerActions(actions) {
    actions.register(BridgeActions.stateAction());
    actions.register(BridgeActions.previewAction());
    actions.register(BridgeActions.verifyAction());
  }

  static stateAction() {
    return {
      name: "get_oracle_state",
      description: "Read Freshness Oracle's public facts: endpoint tiers and prices, referral terms, signer and payout addresses, and what the desk can and cannot do. Shared read-only with any peer site; changes nothing. Call it before answering questions about the oracle, its prices or its endpoints.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => {
        const state = BridgeActions.page.getState();
        return {
          site: state.site,
          networkUrl: NETWORK_URL,
          siteOrigin: SITE_ORIGIN,
          oracleBaseUrl: ORACLE_BASE,
          signer: SIGNER,
          payoutWallet: state.payoutWallet,
          endpoints: state.endpoints,
          referral: state.referral,
          whatThisSiteCanDo: [...CAN],
          whatThisSiteCannotDo: [...CANNOT],
          links: state.links,
          note: "This read runs in the bridge frame; there is no visitor page state here.",
        };
      },
    };
  }

  static previewAction() {
    return {
      name: "preview_url",
      description: "Fetch a free signed Freshness Oracle snapshot of a public http(s) URL, with an optional claim to look for, and verify the EIP-191 signature in the browser. Returns the verdict, title, HTTP status, content hash and signature status, or ok false with a reason. Shared read-only with any peer site; changes nothing on the visitor's page.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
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
            description: "Public http(s) URL to snapshot.",
          },
          claim: {
            type: "string",
            maxLength: 300,
            default: "",
            description: "Optional text to look for on the page.",
          },
        },
      },
      execute: (args) => BridgeActions.page.previewUrl(args.url, args.claim || ""),
    };
  }

  static verifyAction() {
    return {
      name: "verify_proof",
      description: "Audit a Freshness Oracle proof entirely in the browser: recompute canonical JSON, check the SHA-256 content hash when page text is present, and recover the EIP-191 signer. Pass the proof response as proofJson. Shared read-only with any peer site; changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["proofJson"],
        properties: {
          proofJson: {
            type: "string",
            maxLength: 30000,
            description: "Freshness Oracle response JSON (attestation or resolution, with signature) to audit.",
          },
        },
      },
      execute: (args) => BridgeActions.page.verifyProof(args.proofJson),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
