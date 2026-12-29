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

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return { statusCode: 500, body: JSON.stringify({ error: "Razorpay key secret not configured on server" }) };
  }
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expectedSignature !== razorpay_signature) {
    return { statusCode: 400, body: JSON.stringify({ error: "Signature mismatch — payment not verified" }) };
  }

  // Signature verified — mark this project as paid.
  const store = await getPaymentStore();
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
