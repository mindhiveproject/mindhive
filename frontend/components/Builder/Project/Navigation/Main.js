import { useQuery } from "@apollo/client";
import { useRouter } from "next/router";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import moment from "moment";
import useTranslation from "next-translate/useTranslation";

import PeopleButton from "../../shared/StudyBoardLinks/PeopleButton";

import { PROPOSAL_QUERY } from "../../../Queries/Proposal";
import { MY_STUDY } from "../../../Queries/Study";
import StudyOptions from "../../../Studies/Bank/StudyOptions";
import { useStudyDataCollection } from "../../shared/studyDataCollection/useStudyDataCollection";
import StudyStageChip, {
  openStudyStatus,
} from "../../shared/studyDataCollection/StudyStageChip";
import Tooltip from "../../../DesignSystem/Tooltip";
import Popover from "../../../DesignSystem/Popover";
import Button from "../../../DesignSystem/Button";
import Chip from "../../../DesignSystem/Chip";
import IconButton from "../../../DesignSystem/IconButton";
import Navbar, { NavbarItem } from "../../../DesignSystem/Navbar";
import { NavigateBackIcon } from "../../../DesignSystem/Icons";
import {
  builderHref,
  dashboardBackPath,
  getBuilderMode,
  getNavTabs,
  isProjectArea,
} from "../../shared/identity";

export default function Navigation({
  proposalId,
  query,
  tab,
  user,
  saveBtnName,
  saveBtnFunction,
  hasStudyChanged,
  saveStatus,
  cardId,
  isCanvasLocked,
  connectModalOpen,
  onConnectModalOpenChange,
  presence,
}) {
  const router = useRouter();
  const { t } = useTranslation("builder");

  const { area, selector } = query;
  const mode = getBuilderMode(area);
  const projectSelector = isProjectArea(area) ? proposalId || selector : null;
  const studySelector = isProjectArea(area) ? null : selector;

  const { data: projectData } = useQuery(PROPOSAL_QUERY, {
    variables: { id: projectSelector },
    skip: !projectSelector,
  });
  const project = projectData?.proposalBoard || { title: "" };

  const { data: studyData } = useQuery(MY_STUDY, {
    variables: { id: studySelector },
    skip: !studySelector,
  });
  const study = studyData?.study || {
    title: "",
    collaborators: [],
    classes: [],
    consent: [],
  };

  const navItems = getNavTabs({ mode, t });

  const title =
    mode === "project"
      ? project?.title || t("header.myProjectBoard", "My Project Board")
      : study?.title || t("myStudies", "My Studies");

  // In study mode, only show the study title when the study is linked to a
  // project board.
  const hideTitle =
    mode !== "project" &&
    !((study?.proposal?.length ?? 0) > 0 || !!study?.proposalMain?.id);

  // In project mode the title tooltip also lists the students on the board, so
  // a teacher can tell at a glance whose project this is.
  const projectMembers =
    mode === "project"
      ? [project?.author, ...(project?.collaborators || [])].filter(
          (person, i, all) =>
            person?.username &&
            all.findIndex(
              (p) => (p?.id || p?.username) === (person.id || person.username)
            ) === i
        )
      : [];
  // Hovering the title opens a light popover with the title and student chips.
  const titleRef = useRef(null);
  const [membersOpen, setMembersOpen] = useState(false);
  const closeMembers = useCallback(() => setMembersOpen(false), []);

  const tryToLeave = (e) => {
    if (hasStudyChanged) {
      if (!confirm(t("unsavedChangesWarning"))) {
        e.preventDefault();
      }
    }
  };

  const studyForNav = mode === "project" ? project?.study : study;

  // Where a class-supervised study stands, next to the title; opens Settings
  // → Study status in the builder (from another tab, through the builder).
  const { state: dataCollection } = useStudyDataCollection(studyForNav?.id);
  const openStatus = () => {
    if (tab === "builder") {
      openStudyStatus();
      return;
    }
    router.push(
      builderHref({ area, selector, tab: "builder", query: { panel: "status" } })
    );
  };

  // Collapse from the navbar's own width, not the viewport — same pattern as
  // the study-builder side panel (Builder/Project/Builder/Menu.js). Thresholds
  // are higher here because the project journey has five labeled tabs.
  const navRef = useRef(null);
  const [navState, setNavState] = useState("full");
  useEffect(() => {
    const el = navRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;

    const FULL_MIN = 700;
    const COMPACT_MIN = 380;
    const sync = () => {
      const width = el.clientWidth;
      if (width >= FULL_MIN) setNavState("full");
      else if (width >= COMPACT_MIN) setNavState("compact");
      else setNavState("icons");
    };

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // "compact" keeps the selected tab's label and collapses the rest; "icons"
  // collapses everything.
  const isItemCollapsed = (key) =>
    navState === "icons" || (navState === "compact" && tab !== key);

  return (
    <div className="navigation navigationUnified">
      <IconButton
        variant="subtle"
        elevated={false}
        ariaLabel={t("navigation.goBack", {}, { default: "Go back" })}
        title={t("navigation.goBack", {}, { default: "Go back" })}
        icon={<NavigateBackIcon />}
        size="large"
        onClick={(e) => {
          if (hasStudyChanged) {
            if (!confirm(t("unsavedChangesWarning"))) {
              e.preventDefault();
              return;
            }
          }
          router.push({ pathname: dashboardBackPath(area) });
        }}
      />
      {!hideTitle && (
        <div className="navTitle">
          {projectMembers.length > 0 ? (
            <>
              <span
                ref={titleRef}
                className="studyTitle"
                onMouseEnter={() => setMembersOpen(true)}
                onMouseLeave={closeMembers}
                onFocus={() => setMembersOpen(true)}
                onBlur={closeMembers}
                tabIndex={0}
              >
                {title}
              </span>
              <Popover
                open={membersOpen}
                anchorRef={titleRef}
                onClose={closeMembers}
                side="bottom"
                width={320}
                ariaLabel={title}
              >
                <div
                  className="MH-Type-Body-Small"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: 12,
                    pointerEvents: "none",
                  }}
                >
                  <span>{title}</span>
                  <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {projectMembers.map((person) => (
                      <Chip
                        key={person.id || person.username}
                        variant="static"
                        tone="default"
                        label={person.username}
                        style={{ height: 24, padding: "2px 8px", maxWidth: 200 }}
                      />
                    ))}
                  </span>
                </div>
              </Popover>
            </>
          ) : (
            <Tooltip content={title} side="bottom" delayMs={650} maxWidth={400}>
              <span className="studyTitle">{title}</span>
            </Tooltip>
          )}
        </div>
      )}
      {dataCollection ? (
        <div className="navStudyStage">
          <StudyStageChip state={dataCollection} onClick={openStatus} />
        </div>
      ) : null}
      <div className="builderNavbar" ref={navRef}>
        <Navbar variant="underline" dense hoverUnderline id="menue">
          {navItems.map((item) => {
            const collapsed = isItemCollapsed(item.value);
            return (
              <NavbarItem
                key={item.value}
                as={Link}
                href={
                  item.href ||
                  builderHref({
                    area,
                    selector,
                    tab: item.value,
                  })
                }
                onClick={tryToLeave}
                selected={tab === item.value}
                collapsed={collapsed}
                tooltipContent={collapsed ? item.name : undefined}
                leadingIcon={
                  <img
                    src={`/assets/icons/project/${item.value}.svg`}
                    alt=""
                    width="24"
                    height="24"
                  />
                }
              >
                {item.name}
              </NavbarItem>
            );
          })}
        </Navbar>
      </div>
      <div className="right">
        {mode === "cloneofstudy" && studySelector && (
          <span className="saveFirstMessage">
            {t(
              "navigation.cloneSavePrompt",
              "Change the study name and click the Save button"
            )}
          </span>
        )}

        {/* People: the board's on the board tab, the study's elsewhere
            (lib/studyBoardLinks.js facepilePeople). On the Study Builder
            tab the canvas header lists them too (StudyPeopleRow); the
            facepile is where live presence shows. */}
        {mode === "project" &&
          (tab === "board" || !project?.study?.id ? (
            <PeopleButton user={user} boardId={project?.id} hasUnsavedChanges={hasStudyChanged} />
          ) : (
            <PeopleButton
              user={user}
              studyId={project.study.id}
              currentBoardId={project.id}
              presence={presence}
              hasUnsavedChanges={hasStudyChanged}
            />
          ))}

        {mode === "study" && (
          <PeopleButton
            user={user}
            studyId={study?.id}
            presence={presence}
            hasUnsavedChanges={hasStudyChanged}
          />
        )}

        <StudyOptions
          user={user}
          study={studyForNav}
          project={mode === "project" ? project : undefined}
          area={area}
          hasStudyChanged={hasStudyChanged}
          linkSection={
            mode === "project" && tab === "board"
              ? "study"
              : ["builder", "page", "collect"].includes(tab) ||
                // the study builder's own board tab ("Connect to class")
                (mode === "study" && tab === "board") ||
                connectModalOpen
              ? "class"
              : null
          }
          classEditRequest={!!connectModalOpen}
          onClassEditHandled={() => onConnectModalOpenChange?.(false)}
          variant="popover"
        />

        {cardId && (
          <Button
            type="button"
            variant="tonal"
            disabled={!(hasStudyChanged || area === "cloneofstudy")}
            onClick={async () => {
              await saveBtnFunction();
              router.push(
                builderHref({
                  area,
                  selector,
                })
              );
            }}
          >
            {saveBtnName}
          </Button>
        )}

        {saveStatus && !isCanvasLocked && <SaveStatus {...saveStatus} />}

        {saveBtnFunction && !isCanvasLocked && (
          <Button
            type="button"
            variant="tonal"
            disabled={
              saveStatus
                ? saveStatus.state === "saving"
                : !(hasStudyChanged || area === "cloneofstudy")
            }
            onClick={() => saveBtnFunction()}
          >
            {saveBtnName}
          </Button>
        )}
      </div>
    </div>
  );
}

// Shows that the page is saved automatically: when it was last saved, a save
// in progress, a failed save with a retry, or the outcome of saving a version
function SaveStatus({
  state,
  errorLabel,
  errorMessage,
  lastSavedAt,
  versionNotice,
  onRetry,
}) {
  const { t } = useTranslation("builder");

  // refresh the label once a save is no longer recent
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  if (state === "error") {
    return (
      <span
        className="saveStatus saveStatus--error"
        role="status"
        title={errorMessage || undefined}
      >
        {errorLabel ||
          t("navigation.saveFailed", {}, { default: "Couldn't save" })}
        <button type="button" className="saveStatusRetry" onClick={onRetry}>
          {t("navigation.retrySave", {}, { default: "Retry" })}
        </button>
      </span>
    );
  }

  let label = null;
  if (state === "saving") {
    label = t("navigation.saving", {}, { default: "Saving…" });
  } else if (versionNotice === "saved") {
    label = t("navigation.versionSaved", {}, { default: "Version saved" });
  } else if (versionNotice === "unchanged") {
    label = t(
      "navigation.versionUnchanged",
      {},
      { default: "No changes since the last version" }
    );
  } else if (lastSavedAt && moment().diff(lastSavedAt, "hours") < 1) {
    // auto-saves keep the time within seconds while someone is working, so
    // the exact age is only shown on hover
    label = t("navigation.savedRecently", {}, { default: "Saved recently" });
  } else if (lastSavedAt) {
    label = t(
      "navigation.lastSaved",
      { time: moment(lastSavedAt).fromNow() },
      { default: "Saved {{time}}" }
    );
  }
  if (!label) return null;

  return (
    <span
      className="saveStatus"
      role="status"
      title={lastSavedAt ? moment(lastSavedAt).format("LLL") : undefined}
    >
      {label}
    </span>
  );
}
