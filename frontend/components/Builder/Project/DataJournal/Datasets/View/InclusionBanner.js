import useTranslation from "next-translate/useTranslation";

/**
 * One line above a study dataset's table: what counts as data right now
 * (keystone/lib/runInclusion.js). A block counts when it is ticked in Test &
 * Collect and sent its summary data. Copies of study data are frozen, so they
 * say that instead of showing live counts.
 */
export default function InclusionBanner({ counts, isSnapshot }) {
  const { t } = useTranslation("builder");
  const base = "dataJournal.datasets.view.inclusion";

  let text = null;
  if (isSnapshot) {
    text = t(`${base}.snapshot`, {}, {
      default:
        "This copy is a snapshot: its rows are frozen as they were when it was made. Changes in Test & Collect do not reach it.",
    });
  } else if (counts) {
    const parts = [
      t(`${base}.participants`, { count: counts.participants }, {
        default: "{{count}} participants",
      }),
      t(`${base}.included`, { count: counts.includedBlocks }, {
        default: "{{count}} blocks included",
      }),
      t(`${base}.excluded`, { count: counts.excludedBlocks }, {
        default: "{{count}} not ticked",
      }),
    ];
    if (counts.participantsWithGaps) {
      parts.push(
        t(`${base}.gaps`, { count: counts.participantsWithGaps }, {
          default: "{{count}} with missing blocks (shown as NA)",
        }),
      );
    }
    if (counts.unfinishedTicked) {
      parts.push(
        t(`${base}.unfinished`, { count: counts.unfinishedTicked }, {
          default: "{{count}} ticked but unfinished (not counted)",
        }),
      );
    }
    text = parts.join(" · ");
  }
  if (!text) return null;

  const tip = t(`${base}.hint`, {}, {
    default:
      "A block counts as data when it is ticked in Test & Collect and sent its summary data.",
  });
  return (
    <div
      role="status"
      title={isSnapshot ? undefined : tip}
      className="MH-Type-Body-Small"
      style={{
        margin: "0 0 8px",
        padding: "6px 10px",
        borderRadius: "8px",
        background: "#F3F3F3",
        color: "#5D5763",
      }}
    >
      {text}
    </div>
  );
}
