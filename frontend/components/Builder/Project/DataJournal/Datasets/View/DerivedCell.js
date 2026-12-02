import useTranslation from "next-translate/useTranslation";

import Tooltip from "../../../../../DesignSystem/Tooltip";
import { EditIcon } from "../../../../../DesignSystem/Icons";
import { isOverridden } from "../../../../../../lib/dataJournalDerivations";

const CELL_STYLE = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  width: "100%",
  minWidth: 0,
};

const VALUE_STYLE = {
  flex: 1,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const MARKER_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  width: 20,
  height: 20,
  padding: 0,
  border: "none",
  borderRadius: 4,
  background: "var(--MH-Theme-Primary-Light, #def8fb)",
  color: "var(--MH-Theme-Primary-Dark, #336f8a)",
};

const MARKER_ICON = { width: 14, height: 14 };

const T = "dataJournal.datasets.view.derived";

/**
 * A cell of a column made with "Add a column". When a student typed into it,
 * it keeps their value and shows a marker; clicking it puts the cell back on
 * the column's formula.
 */
export default function DerivedCell(params) {
  const { t } = useTranslation("builder");
  const { value, data, colDef, onResetCell, readOnly } = params;
  const field = colDef?.field;
  const shown = value == null ? "" : String(value);

  if (!isOverridden(data, field)) {
    return <span style={VALUE_STYLE}>{shown}</span>;
  }

  const typedIn = t(`${T}.typedIn`, {}, {
    default: "You edited this cell, so it no longer follows the column's formula.",
  });
  const resetHint = t(`${T}.resetHint`, {}, {
    default: "Click to undo your edit and go back to the value the formula gives.",
  });
  const reset = t(`${T}.resetToFormula`, {}, {
    default: "Undo edit and restore the formula value",
  });

  return (
    <span style={CELL_STYLE}>
      <span style={VALUE_STYLE}>{shown}</span>
      <Tooltip content={readOnly ? typedIn : `${typedIn} ${resetHint}`}>
        {readOnly ? (
          <span style={MARKER_STYLE} aria-label={typedIn} role="img">
            <EditIcon {...MARKER_ICON} />
          </span>
        ) : (
          <button
            type="button"
            style={{ ...MARKER_STYLE, cursor: "pointer" }}
            aria-label={reset}
            onClick={(e) => {
              e.stopPropagation();
              onResetCell?.(data, field);
            }}
            // keep the grid from starting an edit on this cell
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <EditIcon {...MARKER_ICON} />
          </button>
        )}
      </Tooltip>
    </span>
  );
}
