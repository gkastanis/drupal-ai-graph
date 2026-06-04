# Patch: enable inline source preview in the static demo build

By default the Understand-Anything demo build hard-disables the code-preview panel, because a static
host has no server to read source files. These two edits make the demo `CodeViewer` fetch source
from a static `source-files/` tree instead.

Apply them to your local copy of the plugin's dashboard package
(`packages/dashboard/`) **before** running `vite build --config vite.config.demo.ts`. They were used
to build this site, then reverted so the local install stays pristine.

## 1. `vite.config.demo.ts` — expose the source base URL

```diff
   define: {
     "import.meta.env.VITE_DEMO_MODE": JSON.stringify("true"),
+    "import.meta.env.VITE_SOURCE_BASE_URL": JSON.stringify(process.env.VITE_SOURCE_BASE_URL ?? ""),
   },
```

## 2. `src/components/CodeViewer.tsx` — fetch static source in demo mode

Replace the `accessToken === "__demo__"` early-return:

```diff
     if (accessToken === "__demo__") {
-      setState({
-        status: "error",
-        source: null,
-        error: "Source preview is available only when the local dashboard server is running.",
-      });
-      return;
+      const sourceBase = import.meta.env.VITE_SOURCE_BASE_URL;
+      if (!sourceBase) {
+        setState({
+          status: "error",
+          source: null,
+          error: "Source preview is available only when the local dashboard server is running.",
+        });
+        return;
+      }
+      const demoController = new AbortController();
+      setState({ status: "loading", source: null, error: null });
+      fetch(`${sourceBase}/${node.filePath}.json`, { signal: demoController.signal })
+        .then(async (res) => {
+          if (!res.ok) throw new Error("Source unavailable");
+          const data = (await res.json()) as SourceFile;
+          setState({ status: "loaded", source: data, error: null });
+        })
+        .catch((err: unknown) => {
+          if (demoController.signal.aborted) return;
+          setState({
+            status: "error",
+            source: null,
+            error: err instanceof Error ? err.message : String(err),
+          });
+        });
+      return () => demoController.abort();
     }
```

The fallback (empty `VITE_SOURCE_BASE_URL`) preserves the original behaviour, so an ordinary demo
build without a bundled source tree still works.
