import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client";

import Chip from "../../../DesignSystem/Chip";
import { DASHBOARD_OVERVIEW } from "../../../Queries/DashboardOverview";
import {
  availableRoles,
  overviewHref,
  overviewForRole,
  roleLabelKey,
} from "../../../../lib/dashboardOverview";
import useOverviewText from "./useOverviewText";
import Choice from "./Choice";
import Pipeline from "./Pipeline";
import StyledOverview from "./StyledOverview";

// How many needs to list under the next step before "Needs you" gets long.
const MAX_NEEDS = 6;
// Questions the overview asks a student before it can follow one class and
// one project; they take the next step's place.
const CHOICES = new Set(["chooseClass", "chooseProject"]);
// The role a person last viewed the overview as, kept per browser.
const ROLE_STORAGE_KEY = "mindhive.dashboardOverview.role";

function readStoredRole() {
  try {
    return window.localStorage.getItem(ROLE_STORAGE_KEY) || "all";
  } catch (error) {
    return "all";
  }
}

function storeRole(role) {
  try {
    window.localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch (error) {
    // Private browsing or storage turned off: the choice lasts this visit.
  }
}

/**
 * The top of the dashboard Home: one next step, where the person's
 * projects, studies or opportunities are, what needs them, what they wait
 * on, recent activity and their areas. Data from the dashboardOverview
 * query (keystone/lib/dashboardOverview.js).
 */
export default function Overview() {
  const text = useOverviewText();
  const { data, loading, error, refetch } = useQuery(DASHBOARD_OVERVIEW, {
    fetchPolicy: "cache-and-network",
  });
  const overview = data?.dashboardOverview;
  // Read after mount: the server render has no localStorage.
  const [roleChoice, setRoleChoice] = useState("all");
  useEffect(() => setRoleChoice(readStoredRole()), []);
  // A student switching to another of their classes.
  const [changingClass, setChangingClass] = useState(false);

  if (!overview) {
    if (loading) {
      return (
        <StyledOverview aria-busy="true">
          <p className="overviewStatus">{text.tx("loading")}</p>
        </StyledOverview>
      );
    }
    if (error) {
      return (
        <StyledOverview>
          <p className="overviewStatus" role="alert">
            {text.tx("failed")}
          </p>
        </StyledOverview>
      );
    }
    return null;
  }

  // People with more than one role can look at one at a time.
  const roles = availableRoles(overview);
  const role = roles.includes(roleChoice) ? roleChoice : "all";
  const chooseRole = (next) => {
    setRoleChoice(next);
    storeRole(next);
  };
  const view = overviewForRole(overview, role);
  const [first, ...more] = view.needs;
  const needs = more.slice(0, MAX_NEEDS);
  const { waiting, activity, areas, pipelines } = view;

  // A student's view follows one class; with several, they can switch.
  const { student } = overview;
  const showsStudent = role === "all" || role === "student";
  const studentClass = student?.classes?.find((klass) => klass.id === student.classId);
  const showsClass = showsStudent && !!studentClass;
  const canChangeClass = showsClass && student.classes.length > 1;

  let top = <NextStep need={first} text={text} />;
  if (changingClass && canChangeClass) {
    top = (
      <Choice
        need={{ kind: "chooseClass", options: student.classes }}
        text={text}
        onDone={async () => {
          await refetch();
          setChangingClass(false);
        }}
        onCancel={() => setChangingClass(false)}
      />
    );
  } else if (first && CHOICES.has(first.kind)) {
    top = <Choice need={first} text={text} onDone={() => refetch()} />;
  }

  return (
    <StyledOverview aria-label={text.tx("title")}>
      {roles.length > 1 && (
        <div className="overviewRoles" role="group" aria-label={text.tx("viewAs")}>
          <span className="overviewRolesLabel">{text.tx("viewAs")}</span>
          {["all", ...roles].map((option) => (
            <Chip
              key={option}
              label={text.tx(`role.${option === "all" ? "all" : roleLabelKey(option, overview)}`)}
              selected={option === role}
              pressed={option === role}
              onClick={() => chooseRole(option)}
            />
          ))}
        </div>
      )}

      {overview.unavailable?.length > 0 && (
        <p className="overviewStatus" role="status">
          {text.tx("unavailable")}
        </p>
      )}

      {showsClass && (
        <p className="overviewStudentClass">
          <span>{text.tx("studentClass.label", { title: studentClass.title })}</span>
          {canChangeClass && !changingClass && (
            <button
              type="button"
              className="overviewLinkButton"
              onClick={() => setChangingClass(true)}
            >
              {text.tx("studentClass.change")}
            </button>
          )}
        </p>
      )}

      {top}

      {pipelines.map((pipeline, index) => (
        <Pipeline key={`${pipeline.kind}-${index}`} pipeline={pipeline} text={text} />
      ))}

      <div className="overviewColumns">
        {(needs.length > 0 || waiting.length > 0) && (
          <section className="overviewCard overviewNeeds" aria-labelledby="overview-needs">
            {needs.length > 0 && (
              <>
                <div className="overviewCardHeader">
                  <h2 id="overview-needs" className="overviewHeading">
                    {text.tx("needsYou")}
                  </h2>
                  <span className="overviewCount">{needs.length + (first ? 1 : 0)}</span>
                </div>
                <ul className="overviewList">
                  {needs.map((need, index) => (
                    <NeedRow key={`${need.kind}-${index}`} need={need} text={text} />
                  ))}
                </ul>
              </>
            )}
            {waiting.length > 0 && (
              <>
                <h3
                  id={needs.length ? undefined : "overview-needs"}
                  className="overviewSubheading"
                >
                  {text.tx("waitingOnOthers")}
                </h3>
                <ul className="overviewList">
                  {waiting.map((item, index) => {
                    const { text: line, meta } = text.describeWaiting(item);
                    const href = overviewHref(item.target);
                    return (
                      <li key={`${item.kind}-${index}`} className="overviewWaiting">
                        {href ? <Link href={href}>{line}</Link> : <span>{line}</span>}
                        {meta && <span className="overviewMeta">{meta}</span>}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        )}

        <section className="overviewCard overviewActivity" aria-labelledby="overview-activity">
          <h2 id="overview-activity" className="overviewHeading">
            {text.tx("happening")}
          </h2>
          {activity.length === 0 ? (
            <p className="overviewMeta">{text.tx("noActivity")}</p>
          ) : (
            <ul className="overviewList">
              {activity.map((item, index) => {
                const { initial, text: line, when } = text.describeActivity(item);
                const href = overviewHref(item.target);
                return (
                  <li key={`${item.kind}-${index}`} className="overviewActivityItem">
                    <span className="overviewAvatar" aria-hidden="true">
                      {initial}
                    </span>
                    <span className="overviewActivityText">
                      {href ? <Link href={href}>{line}</Link> : line}
                      {when && <span className="overviewMeta">{when}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {areas.length > 0 && (
        <section aria-labelledby="overview-areas">
          <h2 id="overview-areas" className="overviewHeading overviewAreasHeading">
            {text.tx("yourAreas")}
          </h2>
          <div className="overviewAreas">
            {areas.map((area, index) => {
              const { label, detail, cta } = text.describeArea(area);
              const href = overviewHref(area.target);
              return (
                <div key={`${area.kind}-${index}`} className="overviewCard overviewArea">
                  <span className="overviewAreaLabel">{label}</span>
                  {typeof area.count === "number" && (
                    <span className="overviewAreaValue">{area.count}</span>
                  )}
                  <span className="overviewAreaDetail">{detail}</span>
                  {href && (
                    <Link className="overviewAreaLink" href={href}>
                      {cta} →
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </StyledOverview>
  );
}

/** The most pressing need, or a calm card when nothing needs the person. */
function NextStep({ need, text }) {
  if (!need) {
    return (
      <section className="overviewCard overviewAllClear">
        <h2 className="overviewHeading">{text.tx("allClear")}</h2>
        <p className="overviewMeta">{text.tx("allClearBody")}</p>
      </section>
    );
  }
  const { title, meta, reason, cta, tone } = text.describeNeed(need);
  const href = overviewHref(need.target);
  return (
    <section className="overviewNextStep" aria-labelledby="overview-next-step">
      <div className="overviewNextStepText">
        <span className="overviewKicker">
          {tone === "urgent" ? text.tx("mostUrgent") : text.tx("nextStep")}
        </span>
        <h2 id="overview-next-step" className="overviewNextStepTitle">
          {title}
        </h2>
        {meta && <p className="overviewNextStepMeta">{meta}</p>}
        <p className="overviewNextStepReason">{reason}</p>
      </div>
      {href && (
        <Link className="overviewNextStepAction" href={href}>
          {cta}
        </Link>
      )}
    </section>
  );
}

function NeedRow({ need, text }) {
  const { title, meta, reason, cta, tag, tone } = text.describeNeed(need);
  const href = overviewHref(need.target);
  return (
    <li className="overviewNeed">
      <div className="overviewNeedText">
        <span className="overviewNeedTitle">{title}</span>
        {meta && <span className="overviewMeta">{meta}</span>}
        <span className="overviewReason">{reason}</span>
      </div>
      <span className={`overviewTag overviewTag--${tone}`}>{tag}</span>
      {href && (
        <Link className="overviewAction" href={href}>
          {cta}
        </Link>
      )}
    </li>
  );
}
