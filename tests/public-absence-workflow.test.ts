import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { getSchoolDateKey, getSchoolDayRange } from "../src/lib/school-date";
import { studentReviewItemWriteSchema } from "../src/lib/validation/student-review-item";

const read = (path: string) => readFileSync(path, "utf8");

test("school-local absence dates use Tehran day boundaries", () => {
  assert.equal(getSchoolDateKey(new Date("2026-12-01T20:29:59.999Z")), "2026-12-01");
  assert.equal(getSchoolDateKey(new Date("2026-12-01T20:30:00.000Z")), "2026-12-02");

  const range = getSchoolDayRange(new Date("2026-12-02T12:00:00.000Z"));
  assert.equal(range.dateKey, "2026-12-02");
  assert.equal(range.start.toISOString(), "2026-12-01T20:30:00.000Z");
  assert.equal(range.end.toISOString(), "2026-12-02T20:30:00.000Z");
});

test("a visible dated absence is accepted and persisted as a review item", () => {
  const parsed = studentReviewItemWriteSchema.safeParse({
    studentId: "student-id",
    type: "ABSENCE",
    title: "غیبت روزانه",
    description: null,
    occurredAt: "2026-12-02T00:00:00.000Z",
    status: "OPEN",
    isVisible: true,
  });
  assert.equal(parsed.success, true);

  const route = read("src/app/api/admin/student-review-items/route.ts");
  assert.match(route, /prisma\.studentReviewItem\.create/);
  assert.match(route, /occurredAt: data\.occurredAt \? new Date\(data\.occurredAt\) : null/);
  assert.match(route, /isVisible: data\.isVisible/);
  assert.match(route, /revalidatePath\("\/"\)/);
});

test("public absence query uses publication and school-date filters", () => {
  const section = read("src/components/sections/DailyAbsences.tsx");
  const page = read("src/app/page.tsx");

  assert.match(section, /getSchoolDayRange\(\)/);
  assert.match(section, /type: "ABSENCE"/);
  assert.match(section, /isVisible: true/);
  assert.match(section, /occurredAt: \{ gte: start, lt: end \}/);
  assert.match(section, /new Map\(combined\.map/);
  assert.match(page, /export const dynamic = "force-dynamic"/);
});

test("public absence rendering exposes only name and class", () => {
  const section = read("src/components/sections/DailyAbsences.tsx");
  const slider = read("src/components/sections/DailyAbsencesSlider.tsx");

  assert.match(section, /firstName: true/);
  assert.match(section, /lastName: true/);
  assert.match(section, /className: true/);
  assert.doesNotMatch(section, /nationalId|mobile|address|studentAccount|description: true/);
  assert.match(slider, /firstName: string/);
  assert.match(slider, /lastName: string/);
  assert.match(slider, /className: string/);
  assert.doesNotMatch(slider, /nationalId|mobile|address|studentAccount|description/);
});

test("all absence mutation paths invalidate the public homepage", () => {
  for (const path of [
    "src/app/api/admin/student-review-items/route.ts",
    "src/app/api/admin/student-review-items/[id]/route.ts",
    "src/app/api/absences/route.ts",
    "src/app/api/absences/[id]/route.ts",
  ]) {
    assert.match(read(path), /revalidatePath\("\/"\)/, path);
  }
});
