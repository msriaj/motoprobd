// Fails if storefront code uses dashboard-only CSS classes or admin UI components.
// Run: npm run check:styles (also runs as part of npm run lint).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/app/(shop)", "src/app/(checkout)", "src/components/shop"];
const css = readFileSync("src/app/admin/admin.css", "utf8");
const ADMIN = [...new Set([...css.matchAll(/^\.([a-z][\w-]*)/gm)].map((m) => m[1]))];
const classRe = /className=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)"\})/g;
const importRe = /from\s+["']@\/components\/(ui|admin\/[^"']+|PrintButton|PrintToolbar)["']|import\s+["'][^"']*admin\.css["']/g;

const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|jsx?)$/.test(f)) files.push(p); } };
ROOTS.forEach(walk);

const problems = [];
for (const f of files) {
  const lines = readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => {
    for (const m of line.matchAll(classRe)) {
      const tokens = (m[1] ?? m[2] ?? m[3]).split(/\s+/);
      for (const t of tokens) if (ADMIN.includes(t.replace(/^[\w-]+:/, ""))) problems.push(`${f}:${i + 1}  dashboard class "${t}"`);
    }
    for (const m of line.matchAll(importRe)) problems.push(`${f}:${i + 1}  imports admin code: ${m[0]}`);
  });
}
if (problems.length) {
  console.error(`Storefront must not use dashboard styles (${problems.length}):\n` + problems.join("\n"));
  console.error(`\nUse the storefront classes in src/app/shop.css (gp-input, gp-label, gp-btn...) or components in src/components/shop.`);
  process.exit(1);
}
console.log(`check:styles OK — ${files.length} storefront files, none use the ${ADMIN.length} dashboard classes.`);
