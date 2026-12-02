import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { formatPersianGrade } from "../src/lib/persian";

test("class card grade formatter uses the approved Persian labels", () => {
  assert.equal(formatPersianGrade("10"), "پایه دهم");
  assert.equal(formatPersianGrade("11"), "پایه یازدهم");
  assert.equal(formatPersianGrade("12"), "پایه دوازدهم");
});

test("public class cards render the stored grade separately with a missing-value fallback", () => {
  const source = readFileSync("src/app/classes/page.tsx", "utf8");

  assert.match(source, /formatPersianGrade\(schoolClass\.grade\) \?\? "پایه نامشخص"/);
  assert.match(source, /formatAcademicField\(schoolClass\.academicField\)/);
});

test("admin student class cards retain and display each class grade", () => {
  const source = readFileSync("src/components/admin/AdminStudents.tsx", "utf8");

  assert.match(source, /grade: item\.grade/);
  assert.match(source, /formatPersianGrade\(item\.grade\) \?\? "پایه نامشخص"/);
  assert.match(source, /formatAcademicField\(item\.academicField\)/);
});
