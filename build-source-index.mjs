#!/usr/bin/env node
// Generate per-file source JSON for the static (GitHub Pages) Understand-Anything dashboard.
// For each `file` node in knowledge-graph.json, writes <outDir>/<filePath>.json with the same
// shape the dev server's /file-content.json endpoint returns:
//   { path, language, content, sizeBytes, lineCount }
// Mirrors the dev server's guards: skip absolute/escaping paths, files >1MB, and binary files.
//
// Usage: node build-source-index.mjs <projectRoot> <outDir>
//   projectRoot: dir containing .understand-anything/knowledge-graph.json (the analyzed module root)
//   outDir:      where to write the source-files/ tree

import fs from "fs";
import path from "path";

const MAX_SOURCE_FILE_BYTES = 1024 * 1024;

// Based on detectLanguage() in packages/dashboard/vite.config.ts, extended with PHP/Twig and the
// Drupal-specific PHP extensions (.module/.inc/.install/...) that dominate a Drupal module. Prism
// gracefully falls back to plain text for any grammar it doesn't bundle, so extra entries are safe.
function detectLanguage(filePath) {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const byExt = {
    bash: "bash", c: "c", cc: "cpp", cpp: "cpp", cs: "csharp", css: "css", go: "go",
    h: "c", hpp: "cpp", html: "markup", java: "java", js: "javascript", jsx: "jsx",
    json: "json", md: "markdown", mjs: "javascript", py: "python", rb: "ruby", rs: "rust",
    sh: "bash", ts: "typescript", tsx: "tsx", txt: "text", yaml: "yaml", yml: "yaml",
    // PHP + Drupal PHP file extensions
    php: "php", phtml: "php", module: "php", inc: "php", install: "php",
    theme: "php", profile: "php", engine: "php",
    // templates / misc
    twig: "twig", scss: "scss", less: "less", xml: "markup", svg: "markup", sql: "sql",
  };
  return byExt[ext] ?? "text";
}

const projectRoot = path.resolve(process.argv[2] ?? ".");
const outDir = path.resolve(process.argv[3] ?? "./source-files");
const graphFile = path.join(projectRoot, ".understand-anything", "knowledge-graph.json");

const graph = JSON.parse(fs.readFileSync(graphFile, "utf8"));
const fileNodes = (graph.nodes ?? []).filter((n) => n.type === "file" && typeof n.filePath === "string");

let written = 0, skipped = 0, totalBytes = 0;
for (const node of fileNodes) {
  const rel = node.filePath;
  if (path.isAbsolute(rel) || rel.includes("\0") || rel.split("/").includes("..")) { skipped++; continue; }
  const abs = path.resolve(projectRoot, rel);
  let stat;
  try { stat = fs.statSync(abs); } catch { skipped++; continue; }
  if (!stat.isFile() || stat.size > MAX_SOURCE_FILE_BYTES) { skipped++; continue; }
  const buffer = fs.readFileSync(abs);
  if (buffer.includes(0)) { skipped++; continue; } // binary
  const content = buffer.toString("utf8");
  const payload = {
    path: rel,
    language: detectLanguage(rel),
    content,
    sizeBytes: buffer.byteLength,
    lineCount: content.length === 0 ? 0 : content.split(/\r\n|\n|\r/).length,
  };
  const target = path.join(outDir, `${rel}.json`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(payload));
  written++;
  totalBytes += buffer.byteLength;
}

console.log(`source-index: wrote ${written}, skipped ${skipped} (of ${fileNodes.length} file nodes)`);
console.log(`source-index: ${(totalBytes / 1_000_000).toFixed(1)} MB raw source -> ${outDir}`);
