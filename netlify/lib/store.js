// Wraps Netlify Blobs so payment status persists in production.
// On Netlify, @netlify/blobs auto-configures — nothing to set up.
// For local testing (without a linked Netlify site), falls back to a
// simple JSON file in /tmp so the flow can still be demoed/tested.
const fs = require("fs");
const path = require("path");

const FALLBACK_FILE = path.join("/tmp", "payments-store.json");

function readFallback() {
  try {
    return JSON.parse(fs.readFileSync(FALLBACK_FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeFallback(data) {
  fs.writeFileSync(FALLBACK_FILE, JSON.stringify(data, null, 2));
}

async function getPaymentStore() {
  try {
    const { getStore } = require("@netlify/blobs");
    const store = getStore("payments");
    // Probe the store to see if we're in a real Blobs-capable environment.
    await store.get("__probe__");
    return {
      get: (id) => store.get(id, { type: "json" }),
      set: (id, value) => store.setJSON(id, value),
    };
  } catch (e) {
    return {
      get: async (id) => readFallback()[id] || null,
      set: async (id, value) => {
        const data = readFallback();
        data[id] = value;
        writeFallback(data);
      },
    };
  }
}

module.exports = { getPaymentStore };
