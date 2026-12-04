import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync("src/components/WazaApp.tsx", "utf8");
const styles = readFileSync("src/app/styles.css", "utf8");

test("mobile navigation exposes its state and responsive menu rules", () => {
  assert.match(component, /aria-label="Main navigation"/);
  assert.match(component, /aria-expanded=\{mobileOpen\}/);
  assert.match(component, /mobileOpen\s*\?\s*"nav-links open"/);
  assert.match(styles, /@media\s*\(max-width:\s*700px\)/);
  assert.match(styles, /\.nav-links\.open\s*\{/);
});

test("product cards switch to a single-column comparison on small screens", () => {
  const mobileLayout = styles.slice(
    styles.indexOf("@media (max-width: 700px)"),
  );
  assert.match(
    styles,
    /\.product-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,/,
  );
  assert.match(
    mobileLayout,
    /\.product-grid\s*\{[\s\S]*?grid-template-columns:\s*1fr;/,
  );
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});

test("quota exhaustion provides a sign-in action and retry remains an explicit action", () => {
  assert.match(component, /Sign in to continue/);
  assert.match(component, /Retry this request/);
  assert.match(component, /No previous buyers feedback on this product\./);
});
