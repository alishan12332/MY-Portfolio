import assert from "node:assert/strict";
import test from "node:test";
import { buildContactAcceptanceEmail } from "../supabase/functions/_shared/contact-request.js";

test("accepted contact request email gives the client the WhatsApp contact", () => {
  const email = buildContactAcceptanceEmail({
    name: "Nain Ahmad",
    service: "Mobile app development"
  }, {
    WHATSAPP_NUMBER: "923001234567"
  });

  assert.equal(email.subject, "Your HaseebTech request has been accepted");
  assert.match(email.text, /Hi Nain Ahmad/);
  assert.match(email.text, /Mobile app development/);
  assert.match(email.text, /\+923001234567/);
  assert.match(email.text, /https:\/\/wa\.me\/923001234567/);
  assert.match(email.html, /<a href="https:\/\/wa\.me\/923001234567">\+923001234567<\/a>/);
});

test("escapes contact details in the HTML email", () => {
  const email = buildContactAcceptanceEmail({
    name: "<script>alert(1)</script>",
    service: "Something & anything"
  }, {
    WHATSAPP_NUMBER: "+92 300 1234567"
  });

  assert.doesNotMatch(email.html, /<script>/);
  assert.match(email.html, /&lt;script&gt;/);
  assert.match(email.html, /Something &amp; anything/);
});

test("requires the WhatsApp number to come from the server environment", () => {
  assert.throws(
    () => buildContactAcceptanceEmail({ name: "Nain", service: "Web development" }, {}),
    /WhatsApp contact is not configured/
  );
});
