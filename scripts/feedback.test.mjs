import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFeedbackRequestEmail,
  createFeedbackToken,
  hashFeedbackToken
} from "../supabase/functions/_shared/feedback.js";

test("creates URL-safe one-time feedback tokens and stores only a hash", async () => {
  const token = createFeedbackToken();
  const hash = await hashFeedbackToken(token);

  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, token);
});

test("escapes client-controlled text in feedback request email HTML", () => {
  const email = buildFeedbackRequestEmail(
    { client_name: "<script>", project_name: "Site & app" },
    "https://example.com/feedback.html#token=abc"
  );

  assert.match(email.text, /Hello <script>/);
  assert.match(email.html, /Hello &lt;script&gt;/);
  assert.match(email.html, /Site &amp; app/);
  assert.doesNotMatch(email.html, /<script>/);
});
