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

    const words = (key) => String(key).replace(/_/g, " ");
    // A template's own milestone comes with its title; a platform milestone
    // is named here, in the reader's language.
    const milestone = (key, title) =>
      title || (key ? tx(`milestone.${key}`) || words(key) : "");
    const step = (key, title) => {
      if (title) return title;
      const label = tx(`step.${key}`) || words(key);
      return label.charAt(0).toUpperCase() + label.slice(1);
    };

    const needQuery = (need) => ({
      count: need.count,
      title: need.title || "",
      days: need.days,
      milestone: milestone(need.milestone, need.milestoneTitle),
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
      if (need.kind === "chooseProject") {
        const variant = need.choice === "severalMain" ? "SeveralMain" : "NoMain";
        return {
          tone: "soon",
          title: tx(`needs.chooseProject.title${variant}`, { title: need.title || "" }),
          meta: tx(`needs.chooseProject.meta${variant}`),
          reason: tx("why", { reason: tx("needs.chooseProject.reason") }),
        };
      }
      if (need.kind === "chooseClass") {
        return {
          tone: "soon",
          title: tx("needs.chooseClass.title"),
          meta: tx("needs.chooseClass.meta"),
          reason: tx("why", { reason: tx("needs.chooseClass.reason") }),
        };
      }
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
        milestone: milestone(item.milestone, item.milestoneTitle),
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
          milestone: milestone(item.milestone, item.milestoneTitle),
        }),
        when: PERIOD_ACTIVITY.has(item.kind) ? "" : relative(item.at),
      };
    }

    function describePipeline(pipeline) {
      const title = tx(`pipeline.${pipeline.kind}.title`);
      if (pipeline.kind === "myProject") {
        const className = pipeline.className || "";
        if (!pipeline.title) {
          return {
            title,
            caption: tx("pipeline.myProject.none", { className }),
            note: tx("pipeline.myProject.noProjectNote"),
          };
        }
        return {
          title,
          caption: tx("pipeline.myProject.caption", { title: pipeline.title, className }),
          note: pipeline.steps?.length ? "" : tx("pipeline.myProject.noMilestones"),
        };
      }
      if (pipeline.kind === "classProjects") {
        return {
          title,
          caption: tx("pipeline.classProjects.caption", {
            count: pipeline.total ?? 0,
            template: pipeline.template || tx("pipeline.classProjects.otherTemplate"),
            place:
              pipeline.className ||
              tx("pipeline.classProjects.classes", { count: pipeline.classCount ?? 0 }),
          }),
        };
      }
      return {
        title,
        caption: tx(`pipeline.${pipeline.kind}.caption`, { count: pipeline.total ?? 0 }),
        note: pipeline.otherCount
          ? tx(`pipeline.${pipeline.kind}.other`, { count: pipeline.otherCount })
          : "",
      };
    }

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
      step,
      stage: (key) => tx(`stage.${key}`),
      describeNeed,
      describeWaiting,
      describeActivity,
      describePipeline,
      describeArea,
    };
  }, [t, lang]);
}
