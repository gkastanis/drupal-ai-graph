// Deterministically resolve Drupal PHP `use` statements into file->file `imports` edges.
//
// Drupal modules don't declare PSR-4 in composer.json; they autoload by convention keyed off
// *.info.yml files. The Understand-Anything import extractor only resolves via composer PSR-4,
// so ~every `use Drupal\...` went unresolved. This script fills that gap with no LLM/token cost.
//
// Usage: node enrich-php-imports.mjs <projectRoot> <graphIn> <graphOut>

import fs from "fs";
import path from "path";

const [, , projectRoot, graphIn, graphOut] = process.argv;
if (!projectRoot || !graphIn || !graphOut) {
  console.error("usage: node enrich-php-imports.mjs <projectRoot> <graphIn> <graphOut>");
  process.exit(1);
}

const g = JSON.parse(fs.readFileSync(graphIn, "utf8"));
const nodeIds = new Set(g.nodes.map((n) => n.id));
const have = new Set(
  g.edges.filter((e) => e.type === "imports").map((e) => `${e.source}|${e.target}`)
);
const importsBefore = g.edges.filter((e) => e.type === "imports").length;

// --- moduleMap: machine name -> module dir relative to projectRoot (root module -> ".") ---
const moduleMap = {};
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (e.name !== "node_modules" && e.name !== "vendor" && !e.name.startsWith(".")) walk(p);
    } else if (e.name.endsWith(".info.yml")) {
      const machine = e.name.slice(0, -".info.yml".length);
      moduleMap[machine] = path.relative(projectRoot, d).split(path.sep).join("/") || ".";
    }
  }
})(projectRoot);
console.error(`discovered ${Object.keys(moduleMap).length} modules from *.info.yml`);

const PHP_EXT = new Set(["php", "module", "inc", "install", "theme", "profile", "engine"]);

// Resolve a fully-qualified `use` name to a project-relative .php path, or null if external/invalid.
function resolveUse(fqn) {
  fqn = fqn
    .replace(/\s+as\s+\w+$/i, "")
    .replace(/^\\/, "")
    .trim();
  const seg = fqn.split("\\");
  if (seg[0] !== "Drupal") return null;
  let machine, rest, sub;
  if (seg[1] === "Tests") {
    machine = seg[2];
    sub = "tests/src";
    rest = seg.slice(3);
  } else {
    machine = seg[1];
    sub = "src";
    rest = seg.slice(2);
  }
  const dir = moduleMap[machine];
  if (dir === undefined || rest.length === 0) return null;
  const rel = [dir === "." ? null : dir, sub, ...rest].filter(Boolean).join("/") + ".php";
  return rel;
}

let scanned = 0,
  uses = 0,
  added = 0,
  ext = 0,
  nonode = 0,
  dup = 0,
  self = 0;

for (const n of g.nodes) {
  if (n.type !== "file" || !n.filePath) continue;
  const ext0 = n.filePath.split(".").pop().toLowerCase();
  if (!PHP_EXT.has(ext0)) continue;
  const abs = path.join(projectRoot, n.filePath);
  let src;
  try {
    src = fs.readFileSync(abs, "utf8");
  } catch {
    continue; // file referenced in graph but absent on disk; skip
  }
  scanned++;
  for (const m of src.matchAll(/^\s*use\s+(?:function\s+|const\s+)?([^;]+);/gim)) {
    const body = m[1].trim();
    let names = [];
    const grp = body.match(/^(.+)\\\{([^}]+)\}$/); // grouped: use A\B\{C, D};
    if (grp) names = grp[2].split(",").map((s) => grp[1] + "\\" + s.trim());
    else names = [body];
    for (const fqn of names) {
      uses++;
      const rel = resolveUse(fqn);
      if (!rel) {
        ext++;
        continue;
      }
      const tid = "file:" + rel;
      if (!nodeIds.has(tid)) {
        nonode++;
        continue;
      }
      const sid = "file:" + n.filePath;
      if (sid === tid) {
        self++;
        continue;
      }
      const key = `${sid}|${tid}`;
      if (have.has(key)) {
        dup++;
        continue;
      }
      have.add(key);
      g.edges.push({ source: sid, target: tid, type: "imports", direction: "forward", weight: 0.7 });
      added++;
    }
  }
}

// --- safety: assert no dangling edges anywhere in the graph ---
const dangling = g.edges.filter((e) => !nodeIds.has(e.source) || !nodeIds.has(e.target));
if (dangling.length) {
  console.error(`ABORT: ${dangling.length} dangling edges (source/target not a node). Example:`);
  console.error(JSON.stringify(dangling[0]));
  process.exit(2);
}

fs.writeFileSync(graphOut, JSON.stringify(g, null, 2) + "\n");

// --- before/after stats ---
const importsAfter = g.edges.filter((e) => e.type === "imports").length;
const touched = new Set();
for (const e of g.edges) {
  touched.add(e.source);
  touched.add(e.target);
}
const orphans = g.nodes.filter((n) => !touched.has(n.id)).length;

console.error("--- enrichment summary ---");
console.error(`php-ish files scanned : ${scanned}`);
console.error(`use statements seen   : ${uses}`);
console.error(`edges added           : ${added}`);
console.error(`skipped external      : ${ext}  (Core/Symfony/contrib/non-Drupal)`);
console.error(`skipped no target node: ${nonode}`);
console.error(`skipped self/dup      : ${self} self, ${dup} dup`);
console.error(`imports: ${importsBefore} -> ${importsAfter}`);
console.error(`orphan nodes (post)   : ${orphans}`);
console.error(`total edges           : ${g.edges.length}`);
