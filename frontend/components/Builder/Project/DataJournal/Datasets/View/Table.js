import { useCallback, useEffect, useMemo, useRef } from "react";
import useTranslation from "next-translate/useTranslation";

import { AgGridReact } from "ag-grid-react"; // AG Grid Component
import "ag-grid-community/styles/ag-grid.css"; // Mandatory CSS required by the grid
import "ag-grid-community/styles/ag-theme-quartz.css"; // Optional Theme applied to the grid

import DerivedCell from "./DerivedCell";
import {
  isValidRecipe,
  planDerivations,
  withOverride,
} from "../../../../../../lib/dataJournalDerivations";
import {
  restoreGridColumnState,
  saveGridColumnState,
} from "../../../../../../lib/dataJournalGridState";

// @Yury, nned help making sure the func below has control
export function CustomTooltip(params) {
  return (
    <div
      style={{
        padding: "10px",
        backgroundColor: "#272727",
        border: "10px solid #d4d4d4",
        transition: "opacity 0.3s",
        opacity: params.hovered ? "1" : "0",
      }}
    >
      {params.value}
    </div>
  );
}

// How long a focused column stays tinted (cells and header).
const COLUMN_FOCUS_FLASH_MS = 700;

export default function ProcessMain({
  datasetId,
  focusColumnRef,
  data,
  variables,
  settings,
  updateDataset,
  readOnly = false,
}) {
  const { t } = useTranslation("builder");
  const { filter } = settings;

  // the grid keeps the handlers it started with: read the latest through refs
  const dataRef = useRef(data);
  dataRef.current = data;
  const variablesRef = useRef(variables);
  variablesRef.current = variables;
  const updateDatasetRef = useRef(updateDataset);
  updateDatasetRef.current = updateDataset;

  // Lets the variables list scroll the grid to a column and flash it
  // (Main.js hands the same ref to the Menu as onFocusVariable).
  const gridApiRef = useRef(null);
  const containerRef = useRef(null);
  const headerFlashRef = useRef({ el: null, timer: null });
  const focusColumn = useCallback((field) => {
    const api = gridApiRef.current;
    if (!field || !api || api.isDestroyed?.()) return;
    const column = api.getColumn(field);
    // Hidden columns can't be scrolled to: do nothing.
    if (!column || !column.isVisible()) return;
    api.ensureColumnVisible(column, "middle");
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Wait a frame so the cells and header scrolled into view are rendered.
    requestAnimationFrame(() => {
      if (api.isDestroyed?.()) return;
      api.flashCells({
        columns: [column],
        flashDuration: reduceMotion ? COLUMN_FOCUS_FLASH_MS : COLUMN_FOCUS_FLASH_MS - 300,
        fadeDuration: reduceMotion ? 0 : 300,
      });
      const prev = headerFlashRef.current;
      if (prev.timer) clearTimeout(prev.timer);
      prev.el?.classList.remove("columnFocusFlash");
      const colId = column.getColId();
      const selector =
        typeof CSS !== "undefined" && CSS.escape
          ? `.ag-header-cell[col-id="${CSS.escape(colId)}"]`
          : null;
      const headerEl = selector
        ? containerRef.current?.querySelector(selector)
        : null;
      if (!headerEl) return;
      headerEl.classList.add("columnFocusFlash");
      headerFlashRef.current = {
        el: headerEl,
        timer: setTimeout(() => {
          headerEl.classList.remove("columnFocusFlash");
          headerFlashRef.current = { el: null, timer: null };
        }, COLUMN_FOCUS_FLASH_MS),
      };
    });
  }, []);
  useEffect(() => {
    if (!focusColumnRef) return undefined;
    focusColumnRef.current = focusColumn;
    return () => {
      if (focusColumnRef.current === focusColumn) focusColumnRef.current = null;
      clearTimeout(headerFlashRef.current.timer);
    };
  }, [focusColumnRef, focusColumn]);

  const frozen = useMemo(() => planDerivations(variables).frozen, [variables]);
  const derivedNote = (variable) => {
    // A column added before recipes were saved (30 Nov 2026) holds plain
    // values: it does not fill in for new participants or changed results.
    if (variable?.type === "user" && !isValidRecipe(variable?.derived)) {
      return t("dataJournal.datasets.view.derived.noRecipeNote", {}, {
        default:
          "Frozen values: this column was added before formulas were saved, so it does not update for new participants or changed results.",
      });
    }
    if (!isValidRecipe(variable?.derived)) return "";
    return frozen.has(variable.field)
      ? t("dataJournal.datasets.view.derived.frozenNote", {}, {
          default:
            "No longer updates: a column it uses was deleted. Its values stay as they are.",
        })
      : t("dataJournal.datasets.view.derived.formulaNote", {}, {
          default:
            "Follows its formula, new rows included. Cells you type into keep your value.",
        });
  };

  // a cell typed into goes back to the column's formula
  const onResetCell = (row, field) => {
    if (readOnly) return;
    updateDatasetRef.current({
      updatedData: dataRef.current.map((r) =>
        r === row ? withOverride(r, field, false) : r,
      ),
    });
  };

  // check whether the values in the dataset are numbers
  const isNumeric = (string) => Number.isFinite(+string);
  const isNumericScale = ({ variable }) => {
    const values = data.map((row) => row[variable?.field]);
    return values.every((val) => isNumeric(val));
  };

  // re-format columns definitions
  const colDefs = variables.map((variable) => ({
    field: variable?.field,
    hide: variable?.hide,
    editable: readOnly ? false : variable?.editable,
    headerName: variable?.displayName || variable?.field,
    headerTooltip: [variable?.displayName || variable?.field, derivedNote(variable)]
      .filter(Boolean)
      .join(" — "),
    ...(isValidRecipe(variable?.derived) && {
      cellRenderer: DerivedCell,
      cellRendererParams: { onResetCell, readOnly },
    }),
    tooltipComponent: "customTooltip",
    tooltipComponentParams: { hovered: true },
    filter: isNumericScale({ variable })
      ? "agNumberColumnFilter"
      : "agTextColumnFilter",
  }));

  // apply settings across all columns
  const defaultColDef = useMemo(() => {
    return {
      initialWidth: 200,
      filter: true,
      floatingFilter: true,
      filterParams: {
        maxNumConditions: 1, // This disables the AND/OR logic
      },
      // wrapHeaderText: true,
      // autoHeaderHeight: true,
    };
  }, []);

  // settings
  const pagination = true;
  const paginationPageSize = 100;
  const paginationPageSizeSelector = [50, 100, 200, 500, 1000];

  const onFilterChanged = (params) => {
    if (readOnly) return;
    const allFilterModels = params.api.getFilterModel();
    const updatedSettings = {
      ...settings,
      filter: allFilterModels,
    };
    updateDataset({ updatedSettings });
  };

  const onGridReady = (params) => {
    gridApiRef.current = params.api;
    if (filter && Object.keys(filter).length) {
      params.api.setFilterModel(filter);
    }
    restoreGridColumnState(datasetId, params.api);
  };

  // Column order, widths and sort are the viewer's own layout: kept for the
  // browser session, not saved to the dataset (lib/dataJournalGridState.js).
  const saveColumnLayout = (event) => {
    if (event?.finished === false) return; // mid-drag
    saveGridColumnState(datasetId, event?.api);
  };

  // A cell edit goes through the same path as every other change: saved in
  // place for editors, the copy prompt for everyone else. The grid has
  // already written the value into the row; a new array tells React.
  // A value typed into a derived column keeps that value through every
  // recompute: the cell is listed in the row's overrides until it is reset.
  const onCellValueChanged = (event) => {
    if (readOnly) return;
    const field = event?.colDef?.field;
    const variable = variablesRef.current.find((v) => v?.field === field);
    if (isValidRecipe(variable?.derived) && event?.data) {
      const marked = withOverride(event.data, field, true);
      updateDatasetRef.current({
        updatedData: dataRef.current.map((r) => (r === event.data ? marked : r)),
      });
      return;
    }
    updateDatasetRef.current({ updatedData: [...dataRef.current] });
  };

  const gridOptions = {
    onFilterChanged: onFilterChanged,
    onCellValueChanged: onCellValueChanged,
    onGridReady: onGridReady,
    onColumnMoved: saveColumnLayout,
    onColumnResized: saveColumnLayout,
    onSortChanged: saveColumnLayout,
    // keep the user's column order when columnDefs are rebuilt (each render)
    maintainColumnOrder: true,
    suppressFieldDotNotation: true,
  };

  if (data && data?.length) {
    return (
      <div
        ref={containerRef}
        className="ag-theme-quartz" // applying the grid theme
        style={{ width: "100%", height: "100%" }}
      >
        <AgGridReact
          rowData={data}
          gridOptions={gridOptions}
          columnDefs={colDefs}
          defaultColDef={defaultColDef}
          pagination={pagination}
          paginationPageSize={paginationPageSize}
          paginationPageSizeSelector={paginationPageSizeSelector}
          frameworkComponents={{ customTooltip: CustomTooltip }}
        />
        {/* // onCellValueChanged={(event) => console.log({ event })}
          /> */}
      </div>
    );
  }
}
