import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pageSource = readFileSync("src/app/classes/page.tsx", "utf8");
const cardSource = readFileSync("src/components/classes/PublicClassCard.tsx", "utf8");

test("public classes reuse the existing enrollment query and pass only student names to each card", () => {
  assert.match(pageSource, /firstName: true/);
  assert.match(pageSource, /lastName: true/);
  assert.match(pageSource, /students=\{schoolClass\.enrollments\.map\(\(enrollment\) => enrollment\.student\)\}/);
});

test("each public class card owns an initially collapsed disclosure state", () => {
  assert.match(cardSource, /const \[isOpen, setIsOpen\] = useState\(false\)/);
  assert.match(cardSource, /const studentListId = useId\(\)/);
  assert.match(cardSource, /aria-expanded=\{isOpen\}/);
  assert.match(cardSource, /aria-controls=\{studentListId\}/);
  assert.match(cardSource, /id=\{studentListId\}/);
});

test("class cards expose counts, preserved student presentation, and a zero-student state", () => {
  assert.match(cardSource, /toPersianNumber\(students\.length\)/);
  assert.match(cardSource, /مشاهده دانش‌آموزان/);
  assert.match(cardSource, /StudentIllustrationPlaceholder variant="class-list"/);
  assert.match(cardSource, /ثبت‌نام تأیید شده/);
  assert.match(cardSource, /دانش‌آموز تأییدشده‌ای در این کلاس ثبت نشده است/);
});

test("collapse animation remains accessible and usable for long lists", () => {
  assert.match(cardSource, /grid-rows-\[0fr\]/);
  assert.match(cardSource, /grid-rows-\[1fr\]/);
  assert.match(cardSource, /motion-reduce:transition-none/);
  assert.match(cardSource, /max-h-\[26rem\]/);
  assert.match(cardSource, /overflow-y-auto/);
  assert.match(cardSource, /focus-visible:ring-2/);
});
