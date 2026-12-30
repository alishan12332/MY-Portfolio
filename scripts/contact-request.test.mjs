import assert from "node:assert/strict";
import test from "node:test";
import { buildContactAcceptanceEmail } from "../supabase/functions/_shared/contact-request.js";

test("approved contact email identifies the request and provides one WhatsApp link", () => {
  const email = buildContactAcceptanceEmail({
    name: "Nain Ahmad",
    service: "Mobile app development"
  }, {
    WHATSAPP_NUMBER: "923001234567"
  });

  assert.equal(email.subject, "Your contact request has been approved");
  assert.match(email.text, /Hi Nain Ahmad/);
  assert.match(email.text, /submitted a contact request on HaseebTech/);
  assert.match(email.text, /WhatsApp number: \+923001234567/);
  assert.equal((email.text.match(/https:\/\/wa\.me\//g) || []).length, 1);
  assert.equal((email.html.match(/https:\/\/wa\.me\//g) || []).length, 1);
  assert.match(email.html, /WhatsApp number: \+923001234567/);
  assert.match(email.html, /<a href="https:\/\/wa\.me\/923001234567">Open WhatsApp chat<\/a>/);
  assert.match(email.html, /submitted a contact request on HaseebTech/);
});

test("escapes the requester's name in the HTML email", () => {
  const email = buildContactAcceptanceEmail({
    name: "<script>alert(1)</script>"
  }, {
    WHATSAPP_NUMBER: "+92 300 1234567"
  });

  assert.doesNotMatch(email.html, /<script>/);
  assert.match(email.html, /&lt;script&gt;/);
});

test("requires the WhatsApp number to come from the server environment", () => {
  assert.throws(
    () => buildContactAcceptanceEmail({ name: "Nain", service: "Web development" }, {}),
    /WhatsApp contact is not configured/
  );
});
