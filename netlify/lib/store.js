// Wraps Netlify Blobs so payment status persists in production.
//
// Classic (non-Edge) Netlify Functions need connectLambda(event) called
// before getStore() so Blobs can pick up the site context from the Lambda
// environment — plain getStore() alone silently fails in that handler style.
//
// For local testing (e.g. `netlify dev` without a linked site, or plain
// `node` outside any Netlify runtime), falls back to a JSON file in /tmp so
// the flow can still be demoed/tested end to end.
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

function localFallbackStore() {
  return {
    get: async (id) => readFallback()[id] || null,
    set: async (id, value) => {
      const data = readFallback();
      data[id] = value;
      writeFallback(data);
    },
  };
}

// Pass the function's `event` through so Blobs can bind to the current
// Lambda invocation's site context.
async function getPaymentStore(event) {
  const isNetlifyRuntime = !!(
    process.env.NETLIFY_BLOBS_CONTEXT ||
    process.env.NETLIFY_DEV ||
    process.env.NETLIFY
  );

  if (!isNetlifyRuntime) {
    return localFallbackStore();
  }

  try {
    const { connectLambda, getStore } = require("@netlify/blobs");
    if (event) connectLambda(event);
    const store = getStore("payments");
    return {
      get: (id) => store.get(id, { type: "json" }),
      set: (id, value) => store.setJSON(id, value),
    };
  } catch (e) {
    return localFallbackStore();
  }
}

module.exports = { getPaymentStore };
