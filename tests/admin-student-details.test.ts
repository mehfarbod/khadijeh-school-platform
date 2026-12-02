import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { gregorianToJalali } from "../src/lib/date/jalali";

test("student details display uses the existing UTC-safe Jalali converter", () => {
  const component = readFileSync("src/components/admin/AdminStudents.tsx", "utf8");

  assert.match(
    component,
    /selectedStudent\.birthday \? gregorianToJalali\(selectedStudent\.birthday\) : "—"/,
  );
  assert.equal(gregorianToJalali("2000-03-20T00:00:00.000Z"), "1379/01/01");
});

test("student edit form keeps its existing Jalali date picker flow", () => {
  const component = readFileSync("src/components/admin/AdminStudents.tsx", "utf8");

  assert.match(
    component,
    /birthday: student\.birthday \? gregorianToJalali\(student\.birthday\) : ""/,
  );
  assert.match(component, /<JalaliDatePicker value=\{form\.birthday\}/);
});
