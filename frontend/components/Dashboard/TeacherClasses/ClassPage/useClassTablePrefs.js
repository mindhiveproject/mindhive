import { useCallback, useEffect, useMemo, useRef } from "react";

import { readClassTablePrefs, writeClassTablePrefs } from "./classPagePrefs";

const DEFAULT_AUTO_SIZE = { type: "fitGridWidth", defaultMinWidth: 100 };
const DEBOUNCE_MS = 300;
// Column events AG Grid raises on its own when columnDefs are replaced (it
// re-applies colDef widths/sorts before `newColumnsLoaded`). Saving those would
// overwrite the teacher's layout with the defaults.
const IGNORED_EVENT_SOURCES = new Set(["gridOptionsChanged", "gridInitializing"]);

// Keep saved entries for columns that aren't in the grid right now (e.g. the
// milestone columns of another template board, or ones not loaded yet) so they
// come back with their width/sort when they reappear.
function mergeColumnState(current, previous) {
  if (!Array.isArray(previous) || !previous.length) return current;
  const present = new Set(current.map((col) => col.colId));
  const absent = previous.filter(
    (col) => col && typeof col.colId === "string" && !present.has(col.colId)
  );
  return absent.length ? [...current, ...absent] : current;
}

function collectTableState(api) {
  if (!api) return null;
  const columnState =
    typeof api.getColumnState === "function" ? api.getColumnState() : null;
  const filterModel =
    typeof api.getFilterModel === "function" ? api.getFilterModel() : null;
  let pageSize = null;
  if (typeof api.paginationGetPageSize === "function") {
    try {
      pageSize = api.paginationGetPageSize();
    } catch {
      pageSize = null;
    }
  }
  return {
    columnState: Array.isArray(columnState) ? columnState : [],
    filterModel: filterModel && typeof filterModel === "object" ? filterModel : {},
    ...(typeof pageSize === "number" && pageSize > 0 ? { pageSize } : {}),
  };
}

function applyTableState(api, state) {
  if (!api || !state) return;
  if (state.columnState?.length) {
    const columns =
      typeof api.getColumns === "function" ? api.getColumns() || [] : [];
    const existingIds = new Set(columns.map((col) => col.getColId()));
    const filtered = state.columnState.filter(
      (col) => col && typeof col.colId === "string" && existingIds.has(col.colId)
    );
    if (filtered.length && typeof api.applyColumnState === "function") {
      api.applyColumnState({ state: filtered, applyOrder: true });
    }
  }
  if (state.filterModel && typeof api.setFilterModel === "function") {
    api.setFilterModel(state.filterModel);
  }
  if (state.pageSize) {
    if (typeof api.setGridOption === "function") {
      api.setGridOption("paginationPageSize", state.pageSize);
    } else if (typeof api.paginationSetPageSize === "function") {
      api.paginationSetPageSize(state.pageSize);
    }
  }
}

export function useClassTablePrefs(
  classId,
  tableId,
  { defaultPageSize, fitToWidth = true } = {}
) {
  const saved = useMemo(
    () => readClassTablePrefs(classId, tableId),
    [classId, tableId]
  );
  const savedRef = useRef(saved);
  savedRef.current = saved;

  // Latest layout the teacher left the table in; re-applied whenever the
  // column definitions are rebuilt (e.g. once mentors or projects load), which
  // would otherwise reset AG Grid to the definition order.
  const latestRef = useRef(saved);
  const applyingRef = useRef(false);
  const apiRef = useRef(null);
  const timeoutRef = useRef(null);
  const classIdRef = useRef(classId);
  const tableIdRef = useRef(tableId);

  const capture = useCallback(() => {
    const api = apiRef.current;
    if (!api || applyingRef.current) return;
    if (typeof api.isDestroyed === "function" && api.isDestroyed()) return;
    const next = collectTableState(api);
    if (!next) return;
    latestRef.current = {
      ...next,
      columnState: mergeColumnState(
        next.columnState,
        latestRef.current?.columnState
      ),
    };
  }, []);

  const persistTo = useCallback((targetClassId, targetTableId) => {
    if (!targetClassId || !targetTableId) return;
    const next = latestRef.current;
    if (!next) return;
    writeClassTablePrefs(targetClassId, targetTableId, next);
  }, []);

  const persist = useCallback(() => {
    persistTo(classIdRef.current, tableIdRef.current);
  }, [persistTo]);

  const schedulePersist = useCallback((params) => {
    if (applyingRef.current) return;
    if (params?.source && IGNORED_EVENT_SOURCES.has(params.source)) return;
    capture();
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      persist();
    }, DEBOUNCE_MS);
  }, [capture, persist]);

  const restore = useCallback((api, state = latestRef.current) => {
    if (!api || !state) return;
    applyingRef.current = true;
    try {
      applyTableState(api, state);
    } finally {
      requestAnimationFrame(() => {
        applyingRef.current = false;
      });
    }
  }, []);

  useEffect(() => {
    const prevClassId = classIdRef.current;
    const prevTableId = tableIdRef.current;
    const tableChanged = prevClassId !== classId || prevTableId !== tableId;
    if (tableChanged && apiRef.current) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      capture();
      persistTo(prevClassId, prevTableId);
    }
    classIdRef.current = classId;
    tableIdRef.current = tableId;
    if (tableChanged) {
      latestRef.current = savedRef.current;
      if (apiRef.current) restore(apiRef.current);
    }
  }, [classId, tableId, capture, persistTo, restore]);

  useEffect(
    () => () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      persist();
    },
    [persist]
  );

  const onGridReady = useCallback(
    (params) => {
      const api = params?.api;
      if (!api) return;
      apiRef.current = api;
      restore(api);
    },
    [restore]
  );

  // Fired when columnDefs are replaced after the grid is ready.
  const onNewColumnsLoaded = useCallback(() => {
    if (apiRef.current) restore(apiRef.current);
  }, [restore]);

  const onColumnResized = useCallback(
    (params) => {
      if (params?.finished === false) return;
      schedulePersist(params);
    },
    [schedulePersist]
  );

  // Only a page-size change is worth saving here. AG Grid also raises this
  // event on every row refresh, often before `newColumnsLoaded`, which would
  // capture freshly added columns at their default width ahead of the restore.
  const onPaginationChanged = useCallback(
    (params) => {
      if (!params?.newPageSize) return;
      schedulePersist(params);
    },
    [schedulePersist]
  );

  const hasSavedColumnState = Boolean(saved?.columnState?.length);

  return {
    onGridReady,
    onNewColumnsLoaded,
    maintainColumnOrder: true,
    onColumnResized,
    onColumnMoved: schedulePersist,
    onColumnVisible: schedulePersist,
    onColumnPinned: schedulePersist,
    onSortChanged: schedulePersist,
    onFilterChanged: schedulePersist,
    onPaginationChanged,
    ...(fitToWidth && !hasSavedColumnState
      ? { autoSizeStrategy: DEFAULT_AUTO_SIZE }
      : {}),
    ...(saved?.pageSize
      ? { paginationPageSize: saved.pageSize }
      : defaultPageSize
        ? { paginationPageSize: defaultPageSize }
        : {}),
  };
}
