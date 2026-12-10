import { useLayoutEffect, useState } from "react";

const ROW_GAP = 16; // between the title and the people when on one row

// The width an element would take with nothing truncated: its box, with the
// truncated text's visible width swapped for its full width.
const naturalWidth = (box, text) =>
  box.offsetWidth - text.clientWidth + text.scrollWidth;

/**
 * Whether the study header (title, then who has access) fits on one row:
 * the title takes less than half the bar, and the people chips plus "+" fit
 * in full beside it. Otherwise they stack. Measured live, so it follows
 * renames, people added, the side panel opening or closing, and the window.
 *
 * @param {HTMLElement | null} bar - The .boardTopBar element (from a callback
 *   ref, so the measuring starts whenever it mounts).
 * @returns {boolean} true to put everything on one row
 */
export default function useTopBarLayout(bar) {
  const [inline, setInline] = useState(false);

  useLayoutEffect(() => {
    if (!bar || typeof ResizeObserver === "undefined") return undefined;

    // Observer callbacks already run after layout, so measure right away
    // (no animation frame, which a background tab can hold back).
    const measure = () => {
      const title = bar.querySelector(".boardTopBarTitleButton");
      const titleText = bar.querySelector(".boardTopBarTitleText");
      const chips = bar.querySelector(".boardTopBarPeopleChips");
      const actions = bar.querySelector(".boardTopBarPeopleActions");
      // renaming (an input instead of the title) or people shown on several
      // lines: keep the two rows
      if (
        !title ||
        !titleText ||
        !chips ||
        chips.classList.contains("boardTopBarPeopleChips--wrapped")
      ) {
        setInline(false);
        return;
      }
      const style = getComputedStyle(bar);
      const available =
        bar.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      // the title button hangs 8px into the bar's left padding
      const titleWidth =
        naturalWidth(title, titleText) +
        parseFloat(getComputedStyle(title).marginLeft);
      // the chips on one line in full, then the actions ("+"; "View more"
      // only shows when they do not fit), 8px apart.
      // Measured from the chips themselves: their box stretches on one row.
      const first = chips.firstElementChild;
      const last = chips.lastElementChild;
      const chipsWidth = first
        ? last.offsetLeft + last.offsetWidth - first.offsetLeft
        : 0;
      const peopleWidth = chipsWidth + 8 + (actions?.offsetWidth || 0);
      setInline(
        titleWidth < available / 2 &&
          titleWidth + ROW_GAP + peopleWidth <= available
      );
    };
    measure();
    const resizes = new ResizeObserver(measure);
    resizes.observe(bar);
    // the title renamed, people added or removed, the chips wrapped
    const mutations = new MutationObserver(measure);
    mutations.observe(bar, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      resizes.disconnect();
      mutations.disconnect();
    };
  }, [bar]);

  return inline;
}
