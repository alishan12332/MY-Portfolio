import assert from "node:assert/strict";
import test from "node:test";
import { normalizeContactEmail } from "../src/lib/contact-email.js";

test("normalizes valid contact email addresses", () => {
  assert.equal(normalizeContactEmail("  hello@example.com "), "hello@example.com");
});

test("rejects malformed or oversized contact email addresses", () => {
  assert.throws(() => normalizeContactEmail("not-an-email"), /valid contact email/);
  assert.throws(() => normalizeContactEmail("hello @example.com"), /valid contact email/);
  assert.throws(() => normalizeContactEmail(`a${"b".repeat(250)}@example.com`), /valid contact email/);
});
