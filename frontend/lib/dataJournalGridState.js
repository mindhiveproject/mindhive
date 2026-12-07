// Column order, widths and sorting of a dataset's grid, kept for the browser
// session (sessionStorage: gone when the tab closes, never sent to the server).
// Visibility is not kept here: it belongs to the dataset (variable.hide).

const KEY_PREFIX = "mh.dataJournal.gridColumns.";

/** @param {string | null | undefined} datasetId */
function storageKey(datasetId) {
  return datasetId ? KEY_PREFIX + datasetId : null;
}

/**
 * @param {string | null | undefined} datasetId
 * @returns {Array<{ colId: string, width?: number, sort?: "asc" | "desc" | null, sortIndex?: number | null }> | null}
 */
export function readGridColumnState(datasetId) {
  const key = storageKey(datasetId);
  if (!key || typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(key) || "null");
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Saves the grid's current column order, widths and sort.
 * @param {string | null | undefined} datasetId
 * @param {{ getColumnState: () => Array<Record<string, unknown>> } | null | undefined} api
 */
export function saveGridColumnState(datasetId, api) {
  const key = storageKey(datasetId);
  if (!key || !api || typeof window === "undefined") return;
  try {
    const state = api.getColumnState().map((col) => ({
      colId: col.colId,
      width: col.width,
      sort: col.sort ?? null,
      sortIndex: col.sortIndex ?? null,
    }));
    window.sessionStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the layout just isn't remembered.
  }
}

/**
 * Puts back the saved order, widths and sort. Columns added since keep their
 * place at the end; saved columns that no longer exist are ignored.
 * @param {string | null | undefined} datasetId
 * @param {{ applyColumnState: (params: Record<string, unknown>) => unknown } | null | undefined} api
 */
export function restoreGridColumnState(datasetId, api) {
  const state = readGridColumnState(datasetId);
  if (!state?.length || !api) return;
  api.applyColumnState({
    state,
    applyOrder: true,
    defaultState: { sort: null },
  });
}
