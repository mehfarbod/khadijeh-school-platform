import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createContactMessageSchema } from "../src/lib/validation/contact-message";

const read = (path: string) => readFileSync(path, "utf8");

test("contact messages persist an optional mobile number without changing existing values", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261201120000_make_contact_message_phone_optional/migration.sql");

  assert.match(schema, /model ContactMessage \{[\s\S]*phone\s+String\?/);
  assert.match(migration, /ALTER COLUMN "phone" DROP NOT NULL/);
  assert.doesNotMatch(migration, /UPDATE|DELETE|DROP TABLE/);
});

test("public message validation accepts omission but retains Iranian mobile validation", () => {
  const api = read("src/app/api/contact-messages/route.ts");
  const form = read("src/components/contact/ContactMain.tsx");

  const baseMessage = {
    department: "management",
    subject: "درخواست راهنمایی",
    message: "متن معتبر پیام",
  };

  assert.equal(createContactMessageSchema.safeParse(baseMessage).success, true);
  const whitespacePhone = createContactMessageSchema.safeParse({ ...baseMessage, phone: "   " });
  assert.equal(whitespacePhone.success, true);
  if (whitespacePhone.success) assert.equal(whitespacePhone.data.phone, null);

  const persianPhone = createContactMessageSchema.safeParse({ ...baseMessage, phone: "۰۹۱۲۱۲۳۴۵۶۷" });
  assert.equal(persianPhone.success, true);
  if (persianPhone.success) assert.equal(persianPhone.data.phone, "09121234567");

  assert.equal(createContactMessageSchema.safeParse({ ...baseMessage, phone: "09121234567" }).success, true);
  assert.equal(createContactMessageSchema.safeParse({ ...baseMessage, phone: "02112345678" }).success, false);
  assert.equal(createContactMessageSchema.safeParse({ ...baseMessage, phone: "091234" }).success, false);
  assert.equal(createContactMessageSchema.safeParse({ ...baseMessage, subject: "" }).success, false);
  assert.equal(createContactMessageSchema.safeParse({ ...baseMessage, message: "" }).success, false);
  assert.equal(createContactMessageSchema.safeParse({ subject: baseMessage.subject, message: baseMessage.message }).success, false);

  assert.match(api, /createContactMessageSchema/);
  assert.match(api, /phone: data\.phone \?\? null/);
  assert.match(form, /if \(phone && !\/\^09\\d\{9\}\$\/\.test\(phone\)\)/);
  assert.match(form, /phone: phone \|\| null/);
  assert.match(form, /شماره تلفن همراه \(اختیاری\)/);
  assert.doesNotMatch(form, /name="phone"[\s\S]{0,120}required/);
});

test("admin message views handle a missing mobile number", () => {
  const admin = read("src/components/admin/AdminMessages.tsx");

  assert.match(admin, /phone: string \| null/);
  assert.match(admin, /message\.phone \|\| "ثبت نشده"/);
  assert.match(admin, /selectedMessage\.phone \|\| "ثبت نشده"/);
});
