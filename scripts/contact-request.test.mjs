import assert from "node:assert/strict";
import test from "node:test";
import { buildContactAcceptanceEmail } from "../supabase/functions/_shared/contact-request.js";

test("accepted contact request email gives the client the WhatsApp contact", () => {
  const email = buildContactAcceptanceEmail({
    name: "Nain Ahmad",
    service: "Mobile app development"
  });

  assert.equal(email.subject, "Your HaseebTech request has been accepted");
  assert.match(email.text, /Hi Nain Ahmad/);
  assert.match(email.text, /Mobile app development/);
  assert.match(email.text, /03062393383/);
  assert.match(email.text, /https:\/\/wa\.me\/923062393383/);
});
