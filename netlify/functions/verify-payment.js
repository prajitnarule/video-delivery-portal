const crypto = require("crypto");
const { getPaymentStore } = require("../lib/store");
const { getProject } = require("../lib/projects");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  const {
    projectId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = JSON.parse(event.body || "{}");

  const project = getProject(projectId);
  if (!project) {
    return { statusCode: 404, body: JSON.stringify({ error: "Project not found" }) };
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return { statusCode: 500, body: JSON.stringify({ error: "Razorpay keys not configured on server" }) };
  }

  // 1. Verify the signature proves razorpay_payment_id really belongs to
  //    razorpay_order_id (standard Razorpay checkout verification).
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expectedSignature !== razorpay_signature) {
    return { statusCode: 400, body: JSON.stringify({ error: "Signature mismatch — payment not verified" }) };
  }

  // 2. Verifying the signature alone is NOT enough: it only proves the
  //    order/payment pair is genuine, not that THIS order was created for
  //    THIS project and for the right amount. Without this check, a client
  //    could take a signature from a cheap project's payment and replay it
  //    against an expensive project's projectId to unlock it for free.
  //    So we fetch the order back from Razorpay and cross-check it.
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${razorpay_order_id}`, {
    headers: { Authorization: `Basic ${auth}` },
  });

  if (!orderRes.ok) {
    return { statusCode: 502, body: JSON.stringify({ error: "Could not verify order with Razorpay" }) };
  }

  const order = await orderRes.json();
  const orderProjectId = order.notes && order.notes.projectId;

  const amountMatches = order.amount === project.amountInPaise;
  const currencyMatches = order.currency === (project.currency || "INR");
  const projectMatches = orderProjectId === projectId;

  if (!projectMatches || !amountMatches || !currencyMatches) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "This payment does not match the project being unlocked" }),
    };
  }

  // Signature verified AND order confirmed to belong to this exact project
  // at the correct amount — mark this project as paid.
  const store = await getPaymentStore(event);
  await store.set(projectId, {
    paid: true,
    paymentId: razorpay_payment_id,
    orderId: razorpay_order_id,
    verifiedAt: new Date().toISOString(),
  });

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ success: true, finalVideoUrl: project.finalVideoUrl }),
  };
};
