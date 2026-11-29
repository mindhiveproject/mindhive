import dynamic from "next/dynamic";
import { useCallback, useMemo } from "react";
import { loader } from "@monaco-editor/react";

/**
 * Self-host Monaco `vs` tree under `public/monaco-editor/vs` (see `scripts/copy-monaco-assets.cjs`
 * + `postinstall`). Default `@monaco-editor/loader` uses jsDelivr; this app's CSP only allows
 * style-src from 'self', fonts.googleapis.com, and cdnjs — so `editor.main.css` from jsDelivr
 * was blocked and the editor rendered without proper layout/token styling.
 */
const MONACO_VS_PATH = "/monaco-editor/vs";

if (typeof window !== "undefined") {
  // Absolute, not root-relative: Monaco boots language workers from a Blob and
  // inlines this path as the worker's `MonacoEnvironment.baseUrl` as-is. A blob:
  // URL has an opaque path, so a worker-side `fetch("/monaco-editor/vs/...")`
  // has nothing to resolve against and throws "is not a valid URL" (Firefox).
  loader.config({
    paths: { vs: `${window.location.origin}${MONACO_VS_PATH}` },
  });

  // Safari only: Monaco's clipboard service hands `navigator.clipboard.write` a
  // pending promise on every click and keydown, then cancels the previous one.
  // Nothing catches that rejection, so it surfaces as an unhandled "Canceled"
  // that means nothing — and Next's dev overlay shows it as a crash. The listener
  // lives at module level because Monaco's own outlives the editor. Capture, so
  // it runs ahead of the overlay's listener, which ignores `preventDefault`.
  window.addEventListener(
    "unhandledrejection",
    (event) => {
      const { reason } = event;
      if (reason?.name !== "Canceled") return;
      if (!reason.stack?.includes(MONACO_VS_PATH)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
}

const DATA_JOURNAL_MONACO_THEME = "mindhiveDataJournal";

/**
 * Monaco loads only on the client (Next.js SSR/hydration).
 * Assets: `npm install` runs `copy-monaco-assets.cjs` → `public/monaco-editor/vs`.
 */
const Editor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div
      className="data-journal-monaco-loading"
      style={{
        width: "100%",
        minHeight: 320,
        boxSizing: "border-box",
        borderRadius: 5,
        background: "#fafbfc",
        border: "1px solid #eef2f6",
      }}
    />
  ),
});

const baseEditorOptions = {
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: "on",
  fontSize: 13,
  lineHeight: 21,
  tabSize: 4,
  insertSpaces: true,
  fontLigatures: false,
  fontFamily:
    "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace",
  padding: { top: 10, bottom: 10 },
  lineNumbers: "on",
  lineNumbersMinChars: 3,
  renderLineHighlight: "line",
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
  scrollbar: {
    vertical: "auto",
    horizontal: "auto",
    verticalScrollbarSize: 8,
    horizontalScrollbarSize: 8,
    useShadows: false,
  },
  smoothScrolling: true,
  cursorBlinking: "smooth",
  cursorSmoothCaretAnimation: "on",
  bracketPairColorization: { enabled: false },
  glyphMargin: false,
  folding: true,
  foldingHighlight: false,
  occurrencesHighlight: false,
  selectionHighlight: true,
  renderWhitespace: "selection",
  roundedSelection: true,
  contextmenu: true,
  quickSuggestions: false,
  parameterHints: { enabled: true },
  suggestOnTriggerCharacters: true,
  acceptSuggestionOnEnter: "on",
  wordBasedSuggestions: "off",
};

function monacoInitLoadingPlaceholder(height) {
  const h = typeof height === "number" ? height : 320;
  return (
    <div
      className="data-journal-monaco-loading"
      style={{
        width: "100%",
        minHeight: h,
        boxSizing: "border-box",
        borderRadius: 5,
        background: "#fafbfc",
        border: "1px solid #eef2f6",
      }}
    />
  );
}

export default function MonacoPythonEditor({
  value,
  onChange,
  height = 320,
  className,
  readOnly = false,
  // The visual builder edits p5 sketches through this same editor — the loader
  // config, self-hosted assets and theme are all worth sharing. It writes
  // JavaScript in a full-height pane, so language and editor options differ.
  language = "python",
  options: optionOverrides,
  // Leave `value` undefined and bind the editor here for a collaborative file:
  // a controlled value lagging a keystroke behind would overwrite it.
  onMount,
}) {
  const beforeMount = useCallback((monaco) => {
    // Monaco's AMD loader leaves a global `define` with `define.amd` set, so
    // every UMD script the page injects afterwards registers itself with it.
    // MediaPipe's wasm glue (yq-data's camera receivers) is one, injected each
    // time a visual starts its sources; the second injection trips "Can only
    // have one anonymous define call per script file". Monaco's own modules
    // call `define` directly and never read `.amd`, so hiding it is safe.
    if (window.define?.amd) delete window.define.amd;

    monaco.editor.defineTheme(DATA_JOURNAL_MONACO_THEME, {
      base: "vs",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#FAFBFC",
        "editor.foreground": "#1e293b",
        "editorLineNumber.foreground": "#94a3b8",
        "editorLineNumber.activeForeground": "#64748b",
        "editorCursor.foreground": "#0d9488",
        "editor.selectionBackground": "#99f6e455",
        "editor.inactiveSelectionBackground": "#e2e8f0",
        "editor.lineHighlightBackground": "#f1f5f9",
        "editorLineHighlightBorder": "#00000000",
        "editorIndentGuide.background": "#e2e8f0",
        "editorIndentGuide.activeBackground": "#cbd5e1",
        "scrollbar.shadow": "#00000000",
        "scrollbarSlider.background": "#cbd5e166",
        "scrollbarSlider.hoverBackground": "#94a3b899",
        "scrollbarSlider.activeBackground": "#64748baa",
        focusBorder: "#69BBC4",
      },
    });
  }, []);

  // `readOnly` is a Monaco editor option, not an `<Editor>` prop — passing it
  // through as a prop silently does nothing.
  const options = useMemo(
    () => ({ ...baseEditorOptions, readOnly, ...optionOverrides }),
    [readOnly, optionOverrides],
  );

  return (
    // Monaco sizes itself from the `height` prop, but it hands that to a
    // `<section>` inside here — so a percentage height only resolves if this
    // wrapper carries the height too, otherwise the editor lays out at zero.
    <div className="data-journal-monaco-root" style={{ height }}>
      <Editor
        className={className}
        height={height}
        width="100%"
        language={language}
        theme={DATA_JOURNAL_MONACO_THEME}
        value={value}
        onChange={onChange}
        options={options}
        beforeMount={beforeMount}
        onMount={onMount}
        loading={monacoInitLoadingPlaceholder(height)}
      />
    </div>
  );
}
