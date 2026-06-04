# Drupal AI module — interactive knowledge graph

An interactive, browser-based map of the Drupal [`ai`](https://www.drupal.org/project/ai)
contrib module — its providers, operations, automators, assistant/chatbot stack, search/VDB
integration, editor UI, and how all of it wires together.

### ▶ Live: https://gkastanis.github.io/drupal-ai-graph/

Built with [Understand-Anything](https://github.com/Lum1104/Understand-Anything), a Claude Code
plugin that analyses a codebase and renders it as a navigable knowledge graph.

---

## What you can do

- **Explore the graph** — 2,548 nodes and 2,209 edges across files, classes, functions, services,
  config and docs, with their `implements` / `inherits` / `depends_on` / `configures` relationships.
- **Browse by architectural layer** — 12 layers, e.g. *Provider & Operation Abstraction*,
  *Function Calling & Tools*, *AI Automators*, *Assistant API & Chatbot*, *AI Search / VDB*,
  *Editor & UI Integrations*.
- **Take the guided tour** — a 14-step walkthrough from the module overview through provider
  abstraction, operation types, function calling, automators, the assistant/chatbot, and logging.
- **Search** any class, service, or file and jump straight to it.
- **Read the source** — click a file node to view its code inline, syntax-highlighted.

## Coverage

| | |
|---|---|
| Files analysed | **1,360** (core + 14 submodules + tests + docs) |
| Graph | **2,548 nodes**, **2,209 edges** |
| Layers | **12** |
| Guided tour | **14 steps** |
| Languages | PHP · YAML · JavaScript · Twig · CSS · Markdown |

## How it was generated

```
/understand            # Understand-Anything analyses the module → knowledge-graph.json
build:demo (Vite)      # static dashboard, no server, no token gate
build-source-index     # per-file source JSON so code preview works on a static host
```

Full reproduction steps — for **your own** module or repo — are in
[RUN-IT-YOURSELF.md](./RUN-IT-YOURSELF.md).

## What's in this repo

```
index.html, assets/        Static dashboard (Vite demo build, base /drupal-ai-graph/)
knowledge-graph.json       The graph (2.0 MB)
meta.json                  Analysis metadata
source-files/**            Per-file source JSON for inline code preview (970 files)
.nojekyll                  Serve files as-is on GitHub Pages
```

This is a static site — no server required. GitHub Pages serves it directly from `main`.

## Provenance & licence

The bundled source under `source-files/` is from the Drupal `ai` module, licensed
**GPL-2.0-or-later**. Upstream: <https://git.drupalcode.org/project/ai>. It is reproduced here
unmodified, solely to power the dashboard's inline code preview. The graph data and dashboard
tooling come from [Understand-Anything](https://github.com/Lum1104/Understand-Anything).

> Note: this graph is a point-in-time snapshot. Re-running `/understand` against a newer version of
> the module regenerates it (see RUN-IT-YOURSELF.md).
