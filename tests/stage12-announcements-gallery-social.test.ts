import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  gregorianToJalaliDate,
  jalaliToGregorianDate,
} from "../src/lib/jalali";

const read = (path: string) => readFileSync(path, "utf8");

test("announcement expiry dates retain the existing Jalali-to-Gregorian storage conversion", () => {
  assert.equal(jalaliToGregorianDate("1405/07/15"), "2026-10-07");
  assert.equal(gregorianToJalaliDate("2026-10-07"), "1405/07/15");

  const admin = read("src/components/admin/AdminAnnouncements.tsx");
  assert.match(admin, /<JalaliDatePicker/);
  assert.match(admin, /expiresAt: gregorianExpiry/);
  assert.match(admin, /تاریخ ثبت/);
  assert.match(admin, /سنجاق‌کردن اطلاعیه/);
  assert.match(admin, /نمایش در نوار اطلاعیه‌های مهم/);
  assert.match(admin, /نمایش اطلاعیه در سایت/);
});

test("pinned announcements remain prioritized and visibly marked in public views", () => {
  const api = read("src/app/api/announcements/route.ts");
  const preview = read("src/components/sections/AnnouncementsPreview.tsx");
  const ticker = read("src/components/sections/AnnouncementTicker.tsx");

  assert.match(api, /orderBy:\s*\[\s*\{ isPinned: "desc" \},\s*\{ createdAt: "desc" \}/s);
  assert.match(preview, /orderBy: \[\{ isPinned: "desc" \}, \{ createdAt: "desc" \}\]/);
  assert.match(preview, /item\.isPinned &&.*مهم/s);
  assert.match(ticker, /orderBy: \[\{ isPinned: "desc" \}, \{ createdAt: "desc" \}\]/);
});

test("gallery file control keeps existing image restrictions and shows the selected file", () => {
  const gallery = read("src/components/admin/AdminGallery.tsx");
  const uploadRoute = read("src/app/api/uploads/media/route.ts");

  assert.match(gallery, /htmlFor="gallery-image-file"/);
  assert.match(gallery, />انتخاب فایل</);
  assert.match(gallery, /file\?\.name \|\| "فایلی انتخاب نشده است"/);
  assert.match(gallery, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(gallery, /peer-focus-visible:ring-2/);
  assert.match(uploadRoute, /requirePermission\("gallery\.manage"\)/);
  assert.match(uploadRoute, /storeImage\(file,"gallery"\)/);
});

test("Shad is configured separately from Eitaa and legacy Bale links", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261202160000_add_shad_url_to_school_settings/migration.sql");
  const settingsApi = read("src/app/api/settings/route.ts");
  const admin = read("src/components/admin/AdminSettings.tsx");

  assert.match(schema, /shadUrl\s+String\?/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS "shadUrl" TEXT/);
  assert.doesNotMatch(migration, /UPDATE|DELETE|DROP|RENAME/i);
  assert.match(settingsApi, /shadUrl: z\.string\(\)\.max\(500\)\.nullable\(\)\.optional\(\)/);
  assert.match(admin, /label="ایتا" value=\{form\.eitaaUrl/);
  assert.match(admin, /label="شاد" value=\{form\.shadUrl/);
  assert.match(admin, /label="بله" value=\{form\.baleUrl/);

  for (const footer of ["src/components/layout/Footer.tsx", "src/components/layout/FooterClient.tsx"]) {
    const source = read(footer);
    assert.match(source, /\["ایتا", .*eitaaUrl\]/);
    assert.match(source, /\["شاد", .*shadUrl\]/);
    assert.match(source, /\["بله", .*baleUrl\]/);
    assert.match(source, /"شاد": "https:\/\/static\.cdnlogo\.com\/logos\/n\/47\/n-a\.svg"/);
  }
});
