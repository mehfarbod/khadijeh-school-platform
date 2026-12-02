import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("staff name and avatar open the read-only details dialog", () => {
  const source = read("src/components/admin/AdminStaff.tsx");

  assert.match(source, /onClick=\{\(\) => setSelectedStaff\(member\)\}/);
  assert.match(source, /<SchoolEntityAvatar variant="staff" entityId=\{member\.id\}/);
  assert.match(source, /<Dialog open=\{!!selectedStaff\}/);
  assert.match(source, /جزئیات عضو کادر/);
  assert.match(source, /onClick=\{\(\) => setSelectedStaff\(null\)\}/);
});

test("staff details display safe profile fields with Jalali dates and empty placeholders", () => {
  const source = read("src/components/admin/AdminStaff.tsx");
  const detailsDialog = source.slice(source.indexOf('<Dialog open={!!selectedStaff}'), source.indexOf('<Dialog open={dialogOpen}'));

  assert.match(detailsDialog, /gregorianToJalali\(selectedStaff\.birthDate\)/);
  assert.match(detailsDialog, /<Detail label="دسته‌بندی" value=\{selectedStaff\.category\}/);
  assert.match(detailsDialog, /<Detail label="درس" value=\{selectedStaff\.subject\}/);
  assert.match(detailsDialog, /<Detail label="تحصیلات" value=\{selectedStaff\.education\}/);
  assert.match(detailsDialog, /<Detail label="شماره تلفن همراه" value=\{selectedStaff\.phone\}/);
  assert.match(detailsDialog, /<Detail label="ایمیل" value=\{selectedStaff\.email\}/);
  assert.doesNotMatch(detailsDialog, /nationalId|password|token|selectedStaff\.user/);
  assert.match(source, /\{value \|\| "—"\}/);
});

test("staff listing remains server-authorized and excludes credentials from its GET projection", () => {
  const route = read("src/app/api/staff/route.ts");
  const getHandler = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));

  assert.match(getHandler, /requirePermission\("staff\.view"\)/);
  assert.match(getHandler, /select:\s*\{\s*id: true,\s*name: true,\s*email: true,\s*role: true,/s);
  assert.doesNotMatch(getHandler, /passwordHash|password|token|session/i);
});

test("existing staff management actions remain available", () => {
  const source = read("src/components/admin/AdminStaff.tsx");

  assert.match(source, /onClick=\{\(\) => toggleActive\(member\)\}/);
  assert.match(source, /onClick=\{\(\) => openEdit\(member\)\}/);
  assert.match(source, /onClick=\{\(\) => setDeleteId\(member\.id\)\}/);
});
