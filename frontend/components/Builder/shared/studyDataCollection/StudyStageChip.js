import useTranslation from "next-translate/useTranslation";

import Chip from "../../../DesignSystem/Chip";
import { stageLabel } from "./labels";

// Asks the study builder to show Settings → Study status (Builder.js).
export const OPEN_STUDY_STATUS_EVENT = "mh:open-study-status";

export function openStudyStatus() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_STUDY_STATUS_EVENT));
}

/**
 * Where a supervised study stands (Designing, Collecting data · Open/Closed,
 * Data collection finished), for the study builder's header and the
 * student's study lists. Nothing for a self-managed study. Clicking it calls
 * `onClick` (the builder opens Settings → Study status).
 *
 * `state`: the study's data-collection state (useStudyDataCollection), or a
 * `{ stage, open, supervised, locked }` lifecycle (lib/studyLifecycle.js).
 */
// Dot colours, matching the Chip tones the full chip uses.
const DOT_COLORS = {
  neutral: "var(--MH-Theme-Neutrals-Dark, #6a6a6a)",
  success: "var(--MH-Theme-Success-Dark, #1d6b3a)",
  warning: "#c9952b",
  info: "var(--MH-Theme-Primary-Dark, #336f8a)",
};

/**
 * `size`: "full" (Collecting data · Open), "short" (Open — the tone carries
 * the stage) or "dot" (a coloured dot); the short forms keep the full label
 * in their tooltip. The builder header shrinks it as the bar narrows.
 */
export default function StudyStageChip({ state, onClick, className, size = "full" }) {
  const { t } = useTranslation("builder");
  if (!state || !(state.supervised || state.locked)) return null;

  let tone = "neutral";
  let label = stageLabel(t, state.stage);
  let shortLabel = label;
  if (state.stage === "COLLECTING") {
    tone = state.open ? "success" : "warning";
    shortLabel = state.open
      ? t("dataCollection.stageOpen", {}, { default: "Open" })
      : t("dataCollection.stageClosed", {}, { default: "Closed" });
    label = `${label} · ${shortLabel}`;
  } else if (state.stage === "FINISHED") {
    tone = "info";
    shortLabel = t("dataCollection.stageFinishedShort", {}, { default: "Finished" });
  }

  const hint = t("dataCollection.stageChipHint", {}, {
    default:
      "Your class follows this study's data collection. Open Study status to submit it or see its activity.",
  });
  const title = size === "full" ? hint : `${label}. ${hint}`;

  if (size === "dot") {
    const dot = (
      <span
        aria-hidden="true"
        style={{
          width: 10,
          height: 10,
          borderRadius: "50%",
          background: DOT_COLORS[tone],
          display: "block",
        }}
      />
    );
    const style = {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 24,
      height: 24,
      padding: 0,
      border: "none",
      borderRadius: "50%",
      background: "transparent",
      cursor: onClick ? "pointer" : "default",
    };
    return onClick ? (
      <button
        type="button"
        className={className}
        style={style}
        title={title}
        aria-label={label}
        onClick={onClick}
      >
        {dot}
      </button>
    ) : (
      <span className={className} style={style} title={title} role="img" aria-label={label}>
        {dot}
      </span>
    );
  }

  return (
    <Chip
      className={className}
      variant={onClick ? "interactive" : "static"}
      tone={tone}
      label={size === "short" ? shortLabel : label}
      truncate={false}
      onClick={onClick}
      title={title}
    />
  );
}
