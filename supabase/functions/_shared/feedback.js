function base64Url(bytes) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function createFeedbackToken() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashFeedbackToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export function buildFeedbackRequestEmail(order, feedbackUrl) {
  const name = String(order.client_name).trim();
  const project = String(order.project_name).trim();
  return {
    subject: "Share feedback about your project",
    text: [
      `Hello ${name},`,
      "",
      `Your ${project} project has been handed over. If you have a moment, please share honest feedback using this private link:`,
      feedbackUrl,
      "",
      "Your feedback is private unless you separately choose to let HaseebTech display it on the portfolio. Responding is optional and does not affect your project, support, or files.",
      "",
      "Thank you,",
      "HaseebTech"
    ].join("\n"),
    html: `<p>Hello ${escapeHtml(name)},</p><p>Your <strong>${escapeHtml(project)}</strong> project has been handed over. If you have a moment, please share honest feedback using this private link:</p><p><a href="${escapeHtml(feedbackUrl)}">Share project feedback</a></p><p>Your feedback is private unless you separately choose to let HaseebTech display it on the portfolio. Responding is optional and does not affect your project, support, or files.</p><p>Thank you,<br />HaseebTech</p>`
  };
}
