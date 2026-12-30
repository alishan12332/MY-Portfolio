import assert from "node:assert/strict";
import test from "node:test";
import { sendEmail } from "../supabase/functions/_shared/email.js";

test("sends email through Gmail SMTP with TLS on port 465", async () => {
  let transportOptions;
  let message;
  let closed = false;
  const env = {
    GMAIL_USER: "sender@example.com",
    GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop"
  };

  await sendEmail(
    env,
    "client@example.com",
    "Accepted",
    "Plain text body",
    "admin@example.com",
    "<p>HTML body</p>",
    async (options) => {
      transportOptions = options;
      return {
        async sendMail(value) {
          message = value;
          return { accepted: [value.to] };
        },
        close() {
          closed = true;
        }
      };
    }
  );

  assert.deepEqual(transportOptions, {
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: "sender@example.com", pass: "abcdefghijklmnop" }
  });
  assert.deepEqual(message.from, {
    name: "HaseebTech",
    address: "sender@example.com"
  });
  assert.equal(message.to, "client@example.com");
  assert.equal(message.replyTo, "admin@example.com");
  assert.equal(message.text, "Plain text body");
  assert.equal(message.html, "<p>HTML body</p>");
  assert.equal(closed, true);
});

test("classifies SMTP response rejections as retryable failures", async () => {
  await assert.rejects(
    sendEmail(
      { GMAIL_USER: "sender@example.com", GMAIL_APP_PASSWORD: "app-password" },
      "client@example.com",
      "Accepted",
      "Body",
      undefined,
      undefined,
      async () => ({
        async sendMail() {
          throw Object.assign(new Error("Authentication rejected"), { responseCode: 535 });
        },
        close() {}
      })
    ),
    (error) => error.deliveryState === "failed"
  );
});

test("keeps delivery ambiguous when the SMTP connection drops during DATA", async () => {
  await assert.rejects(
    sendEmail(
      { GMAIL_USER: "sender@example.com", GMAIL_APP_PASSWORD: "app-password" },
      "client@example.com",
      "Accepted",
      "Body",
      undefined,
      undefined,
      async () => ({
        async sendMail() {
          throw Object.assign(new Error("Connection lost"), {
            code: "ECONNECTION",
            command: "DATA"
          });
        },
        close() {}
      })
    ),
    (error) => error.deliveryState === "unknown"
  );
});

test("keeps delivery ambiguous if SMTP cleanup fails after Gmail accepts the recipient", async () => {
  await assert.rejects(
    sendEmail(
      { GMAIL_USER: "sender@example.com", GMAIL_APP_PASSWORD: "app-password" },
      "client@example.com",
      "Accepted",
      "Body",
      undefined,
      undefined,
      async () => ({
        async sendMail(value) {
          return { accepted: [value.to] };
        },
        close() {
          throw new Error("Connection cleanup failed");
        }
      })
    ),
    (error) => error.deliveryState === "unknown"
      && error.message === "Gmail SMTP delivery could not be confirmed."
  );
});
