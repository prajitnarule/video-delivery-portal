const { getProject } = require("../lib/projects");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  const { projectId } = JSON.parse(event.body || "{}");
  const project = getProject(projectId);
  if (!project) {
    return { statusCode: 404, body: JSON.stringify({ error: "Project not found" }) };
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return { statusCode: 500, body: JSON.stringify({ error: "Razorpay keys not configured" }) };
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      amount: project.amountInPaise,
      currency: project.currency || "INR",
      receipt: `receipt_${projectId}_${Date.now()}`,
      notes: { projectId },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    return { statusCode: 502, body: JSON.stringify({ error: "Razorpay order creation failed", details: text }) };
  }

  const order = await res.json();

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId, // public key, safe to expose to the browser
    }),
  };
};
