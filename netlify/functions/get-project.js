const { getPaymentStore } = require("../lib/store");
const { getProject } = require("../lib/projects");

exports.handler = async (event) => {
  const id = event.queryStringParameters && event.queryStringParameters.id;
  if (!id) {
    return { statusCode: 400, body: JSON.stringify({ error: "Missing project id" }) };
  }

  const project = getProject(id);
  if (!project) {
    return { statusCode: 404, body: JSON.stringify({ error: "Project not found" }) };
  }

  const store = await getPaymentStore(event);
  const paidRecord = await store.get(id);
  const paid = !!(paidRecord && paidRecord.paid);

  const response = {
    clientName: project.clientName,
    projectTitle: project.projectTitle,
    amountInPaise: project.amountInPaise,
    currency: project.currency || "INR",
    previewVideoUrl: project.previewVideoUrl,
    paid,
  };

  // Only reveal the final (clean) video link once payment is verified.
  if (paid) {
    response.finalVideoUrl = project.finalVideoUrl;
  }

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(response),
  };
};
