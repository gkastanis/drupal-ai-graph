# Run it yourself

How to produce an interactive knowledge graph like this one for **your own** module, package, or
repository — and host it on GitHub Pages.

There are two phases:

1. **Generate the graph** — needs Claude Code + an LLM (this is the part that costs tokens).
2. **Build & host the static dashboard** — deterministic, free, no server.

---

## Prerequisites

- [Claude Code](https://claude.com/claude-code) with the
  [Understand-Anything](https://github.com/Lum1104/Understand-Anything) plugin installed
- **Node.js ≥ 22** and **pnpm ≥ 10**
- **Python 3** (used by the graph-merge step)
- **git** (recommended — enables `.gitignore` handling and incremental updates)

---

## Phase 1 — Generate the graph (LLM)

From inside the repo you want to analyse:

```
/understand
```

The skill runs a 7-phase pipeline (scan → batch → analyse → assemble → architecture → tour →
validate) and writes the result to:

```
.understand-anything/knowledge-graph.json
.understand-anything/meta.json
```

Notes / honest caveats:

- **This step uses an LLM.** Phases that analyse files, infer architecture, and build the tour all
  dispatch Claude subagents. Cost scales with the number of files — scope large repos down when
  prompted (analyse a submodule rather than everything).
- It is **not** something a plain CI job can do for free; there's no deterministic, LLM-free path to
  the graph. Treat regeneration as a manual (or scheduled, API-key-backed) action.
- No git repo? It still works, but incremental re-runs fall back to a full rebuild each time.

---

## Phase 2 — Build the static dashboard (no LLM)

### Quickest: local viewer

```
/understand-dashboard
```

Starts a local server with the full experience, **including inline source preview**. Best for
private codebases you don't want to publish.

### Static build for GitHub Pages

The dashboard ships a **demo mode** (`build:demo`) that produces a pure static site — no server, no
token gate. Set `<BASE>` to your Pages path (for a project site that's `/<repo-name>/`):

```bash
PLUGIN=~/.claude/plugins/cache/understand-anything/understand-anything/<version>
DASH=$PLUGIN/packages/dashboard

# one-time: build the core package the dashboard depends on
cd $PLUGIN && pnpm install && pnpm --filter @understand-anything/core build

# build the static site, pointing the data URLs at your Pages base
cd $DASH
VITE_GRAPH_URL=<BASE>/knowledge-graph.json \
VITE_META_URL=<BASE>/meta.json \
./node_modules/.bin/vite build --config vite.config.demo.ts --base=<BASE>
```

Then assemble a publish folder: copy `dist/*` plus your `knowledge-graph.json` and `meta.json` into
it, and add an empty `.nojekyll` file.

### Optional: inline source preview on the static site

Demo mode **disables** the code-preview panel by default (a static host has no server to read source
files). This repo re-enables it with two small additions:

1. **A one-line build flag** — point the viewer at a static source tree by also setting
   `VITE_SOURCE_BASE_URL=<BASE>/source-files` during the build, and teach the demo `CodeViewer` to
   fetch `${VITE_SOURCE_BASE_URL}/<filePath>.json` instead of hard-failing. (See
   [`patches/source-viewer-demo.md`](./patches/source-viewer-demo.md) for the exact diff.)
2. **A generator** that emits one JSON file per source file
   (`{ path, language, content, sizeBytes, lineCount }`) into `source-files/`, mirroring the repo
   tree. The script used here is [`build-source-index.mjs`](./build-source-index.mjs):

   ```bash
   node build-source-index.mjs <project-root> <publish-dir>/source-files
   ```

⚠️ This bundles (and therefore republishes) your source. Only do it for code whose licence permits
redistribution, and don't do it for anything private.

---

## Phase 3 — Publish to GitHub Pages

```bash
cd <publish-dir>
git init && git add -A && git commit -m "Knowledge graph"
gh repo create <you>/<repo-name> --public --source=. --push
gh api -X POST repos/<you>/<repo-name>/pages -f "source[branch]=main" -f "source[path]=/"
```

Live at `https://<you>.github.io/<repo-name>/`. Pushing to `main` re-publishes automatically.
