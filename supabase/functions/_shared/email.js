function makeSendError(message, deliveryState, cause) {
  const error = new Error(message);
  error.deliveryState = deliveryState;
  if (cause) error.cause = cause;
  return error;
}

function wasDefinitelyNotAccepted(error) {
  if (Number.isInteger(error?.responseCode)) return true;

  const command = String(error?.command || "").toUpperCase();
  return ["EAUTH", "ENOTFOUND", "ETLS", "EENVELOPE"].includes(error?.code)
    || (error?.code === "ECONNECTION" && command.startsWith("CONN"))
    || /^(CONN|EHLO|AUTH|MAIL FROM|RCPT TO)\b/.test(command);
}

async function createNodemailerTransport(options) {
  const module = await import("npm:nodemailer@6.10.1");
  const nodemailer = module.default || module;
  return nodemailer.createTransport(options);
}

export async function sendEmail(env, to, subject, text, replyTo, html, transportFactory = createNodemailerTransport) {
  const user = String(env.GMAIL_USER || "").trim();
  const password = String(env.GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
  if (!user || !password) {
    throw makeSendError("Gmail SMTP is not configured.", "failed");
  }

  let transporter;
  try {
    transporter = await transportFactory({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass: password }
    });
  } catch (error) {
    throw makeSendError("Gmail SMTP could not be initialized.", "failed", error);
  }

  let info;
  let sendError;
  try {
    info = await transporter.sendMail({
      from: { name: "HaseebTech", address: user },
      to,
      subject,
      text,
      ...(html ? { html } : {}),
      ...(replyTo ? { replyTo } : {})
    });
    if (!info.accepted?.some((address) => String(address).toLowerCase() === String(to).toLowerCase())) {
      throw makeSendError("Gmail SMTP did not accept the recipient.", "failed");
    }
  } catch (error) {
    if (error?.deliveryState) {
      sendError = error;
    } else {
      const deliveryState = wasDefinitelyNotAccepted(error) ? "failed" : "unknown";
      sendError = makeSendError(
        deliveryState === "failed"
          ? "Gmail SMTP rejected the email."
          : "Gmail SMTP delivery could not be confirmed.",
        deliveryState,
        error
      );
    }
  }

  try {
    transporter.close();
  } catch (error) {
    if (sendError) {
      console.error("Gmail SMTP cleanup failed after a send error:", error);
    } else {
      sendError = makeSendError("Gmail SMTP delivery could not be confirmed.", "unknown", error);
    }
  }
  if (sendError) throw sendError;
  return info;
}
