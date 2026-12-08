import { useMemo } from "react";
import useTranslation from "next-translate/useTranslation";

import { englishText, needTone } from "../../../../lib/dashboardOverview";

const DAY_MS = 24 * 60 * 60 * 1000;
// Activity the server sums over a period instead of dating each event.
const PERIOD_ACTIVITY = new Set(["newAccounts", "platformSubmissions"]);

// Locale codes like es-la or hi-ma are well formed, but guard anyway: a
// locale Intl rejects should fall back to the browser's, not break the page.
function makeFormatter(make) {
  try {
    return make();
  } catch (error) {
    return null;
  }
}

/**
 * Words for the overview: every server code (need, waiting item, activity,
 * stage, area) turned into text in the current locale, falling back to the
 * English in lib/dashboardOverview.js where a locale has no translation yet.
 */
export default function useOverviewText() {
  const { t, lang } = useTranslation("home");

  return useMemo(() => {
    const tx = (path, query = {}) =>
      t(`overview.${path}`, query, { default: englishText(path, query) ?? "" });

    const dateFormat =
      makeFormatter(() => new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" })) ||
      new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
    const relativeFormat =
      makeFormatter(() => new Intl.RelativeTimeFormat(lang, { numeric: "auto" })) ||
      new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

    const date = (iso) => (iso ? dateFormat.format(new Date(iso)) : "");
    const relative = (iso) => {
      if (!iso) return "";
      const days = Math.round((Date.now() - new Date(iso).getTime()) / DAY_MS);
      return relativeFormat.format(-Math.max(days, 0), "day");
    };

    // A custom milestone has no translation: show its key as words.
    const milestone = (key) =>
      key ? tx(`milestone.${key}`) || String(key).replace(/_/g, " ") : "";

    const needQuery = (need) => ({
      count: need.count,
      title: need.title || "",
      days: need.days,
      milestone: milestone(need.milestone),
    });

    function needMeta(need) {
      const { kind } = need;
      if (kind === "boardsSubmitted" || kind === "inactiveProjects") {
        return need.title
          ? tx(`needs.${kind}.metaClass`, { title: need.title })
          : tx(`needs.${kind}.metaClasses`, { count: need.classCount });
      }
      if (kind === "feedbackReceived" || kind === "opportunityReturned") {
        return tx(`needs.${kind}.meta`, { count: need.count ?? 0 });
      }
      if (kind === "assignmentsOpen") {
        return tx(`needs.${kind}.meta`, { count: need.count, title: need.title || "" });
      }
      return tx(`needs.${kind}.meta`);
    }

    function describeNeed(need) {
      const tone = needTone(need);
      const query = needQuery(need);
      return {
        tone,
        title: tx(`needs.${need.kind}.title`, query),
        meta: needMeta(need),
        reason: tx("why", { reason: tx(`needs.${need.kind}.reason`) }),
        cta: tx(`needs.${need.kind}.cta`),
        tag: need.due ? tx("tag.closes", { date: date(need.due) }) : tx(`tag.${tone}`),
      };
    }

    const describeWaiting = (item) => ({
      text: tx(`waiting.${item.kind}`, {
        title: item.title || "",
        milestone: milestone(item.milestone),
      }),
      meta: item.since ? tx("waiting.since", { date: date(item.since) }) : "",
    });

    function describeActivity(item) {
      const actor = item.actor || tx("someone");
      return {
        initial: (item.kind === "submitted" ? actor : item.title || "MindHive").charAt(0),
        text: tx(`activity.${item.kind}`, {
          actor,
          count: item.count,
          days: item.days,
          title: item.title || "",
          milestone: milestone(item.milestone),
        }),
        when: PERIOD_ACTIVITY.has(item.kind) ? "" : relative(item.at),
      };
    }

    const describePipeline = (pipeline) => ({
      title: tx(`pipeline.${pipeline.kind}.title`),
      caption:
        pipeline.kind === "myProject"
          ? tx("pipeline.myProject.caption", {
              title: pipeline.title || "",
              className: pipeline.className || "",
            })
          : tx(`pipeline.${pipeline.kind}.caption`, { count: pipeline.total ?? 0 }),
    });

    // The number each area's detail line counts, where it has one.
    const AREA_DETAIL_COUNT = {
      staffClasses: "students",
      studies: "collecting",
      opportunities: "published",
    };
    const describeArea = (area) => {
      const countField = AREA_DETAIL_COUNT[area.kind];
      return {
        label: tx(`area.${area.kind}.label`),
        detail: tx(`area.${area.kind}.detail`, {
          ...(countField ? { count: area[countField] ?? 0 } : {}),
          days: area.days,
        }),
        cta: tx(`area.${area.kind}.cta`) || tx("area.open"),
      };
    };

    return {
      tx,
      milestone,
      stage: (key) => tx(`stage.${key}`),
      describeNeed,
      describeWaiting,
      describeActivity,
      describePipeline,
      describeArea,
    };
  }, [t, lang]);
}
