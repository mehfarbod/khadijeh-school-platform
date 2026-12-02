import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/components/sections/QuickAccess.tsx", "utf8");

test("public quick access preserves the approved destinations", () => {
  for (const href of ["/registration", "/courses", "/news", "/programs", "/videos", "/classes"]) {
    assert.match(source, new RegExp(`href: "${href}"`));
  }
});

test("public quick access uses concept-specific icon animations and accessible interaction states", () => {
  for (const icon of ["registration", "courses", "news", "schedule", "videos", "classes"]) {
    assert.match(source, new RegExp(`icon: "${icon}"`));
  }

  const styles = readFileSync("src/components/sections/QuickAccess.module.css", "utf8");
  for (const animation of ["pencil-write", "bell-ring", "check-draw", "play-activate"]) {
    assert.match(styles, new RegExp(`quick-access-${animation}`));
  }

  for (const interaction of ["chalkWriting", "chalkPiece", "notificationBell", "schoolDoor"]) {
    assert.match(source, new RegExp(`styles\\.${interaction}`));
  }
  assert.doesNotMatch(source, /turningPage|newsReveal|schoolWindow/);
  assert.match(styles, /\.icon\s*\{[\s\S]*overflow: hidden/);
  assert.match(styles, /\.animatedLayer\s*\{[\s\S]*opacity: 0/);
  assert.doesNotMatch(source, /-bottom-|writingPencil.*opacity-/);
  assert.match(source, /focus-visible:ring-2/);
  assert.match(styles, /\.card:focus-visible/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(source, /motion-reduce:transform-none/);
  assert.match(source, /hover:-translate-y-1/);
});
