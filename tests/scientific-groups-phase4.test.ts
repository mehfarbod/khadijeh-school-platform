import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("scientific groups migration is additive", () => {
  const migration = read("prisma/migrations/20261128120000_complete_scientific_groups/migration.sql");
  assert.match(migration, /ADD COLUMN "leaderStaffId"/);
  assert.match(migration, /CREATE TABLE "ScientificGroupMember"/);
  assert.match(migration, /ADD COLUMN "topics"/);
  assert.doesNotMatch(migration, /DROP|TRUNCATE|DELETE FROM/i);
});

test("scientific group writes retain programs management permission", () => {
  for (const path of [
    "src/app/api/scientific-groups/route.ts",
    "src/app/api/scientific-groups/[id]/route.ts",
    "src/app/api/scientific-groups/[id]/minutes/route.ts",
    "src/app/api/scientific-group-minutes/[id]/route.ts",
    "src/app/api/scientific-groups/options/route.ts",
  ]) assert.match(read(path), /requirePermission\("programs\.manage"\)/, path);
});

test("public scientific group pages do not expose student member identities", () => {
  for (const path of ["src/app/scientific-groups/page.tsx", "src/app/scientific-groups/[id]/page.tsx"]) {
    const source = read(path);
    assert.doesNotMatch(source, /student:\s*\{|members:\s*\{\s*select:\s*\{\s*student/i, path);
    assert.doesNotMatch(source, /nationalId|mobile|phone|address|birthday/, path);
  }
});

test("meeting minutes support structured details", () => {
  const create = read("src/app/api/scientific-groups/[id]/minutes/route.ts");
  for (const field of ["topics", "decisions", "followUpActions", "responsiblePerson", "content"]) assert.match(create, new RegExp(field));
});
