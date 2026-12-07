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
import Popover from "../../../DesignSystem/Popover";
import Button from "../../../DesignSystem/Button";
import Chip from "../../../DesignSystem/Chip";
import IconButton from "../../../DesignSystem/IconButton";
import Navbar, { NavbarItem } from "../../../DesignSystem/Navbar";
import { NavigateBackIcon } from "../../../DesignSystem/Icons";
import {
  builderBackHref,
  builderHref,
  getBuilderMode,
  getNavTabs,
  isProjectArea,
} from "../../shared/identity";
import { getLastNonBuilderPath } from "../../shared/lastPage";

// Bar sizes (px of the bar itself, not the viewport).
const BAR_XL = 1440;
const BAR_LG = 1024;
// Below this the tabs move to a second row (at narrower widths the title
// would be left with a few characters next to the five tab icons).
const SM_MAX = 720;
// Width the title keeps before the tabs start dropping labels.
const TITLE_MIN = 160;
// What each tab mode needs: five labelled tabs; the selected one labelled and
// four icons; five 40px icons. The strip never goes below the icons.
const TABS_MIN = { full: 780, compact: 350, icons: 240 };
// Avatars before the "+N" chip, by bar size; 0 leaves a count on the button.
const MAX_AVATARS = { xl: 5, lg: 3, md: 1, sm: 0 };

// Material "save" glyph, for the Save button when the bar is narrow.
const SaveIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"
      fill="currentColor"
    />
  </svg>
);

// The header's Save button; an icon with the label as its name when compact.
function SaveButton({ compact, label, disabled, onClick }) {
  if (compact) {
    return (
      <IconButton
        variant="tonal"
        elevated={false}
        ariaLabel={label}
        title={label}
        icon={SaveIcon}
        disabled={disabled}
        onClick={onClick}
      />
    );
  }
  return (
    <Button type="button" variant="tonal" disabled={disabled} onClick={onClick}>
      {label}
    </Button>
  );
}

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
  // Hovering, focusing or tapping the title opens a light popover with the
  // full title and the student chips; without students, only when the title
  // is cut off.
  const titleRef = useRef(null);
  const [titleOpen, setTitleOpen] = useState(false);
  const closeTitle = useCallback(() => setTitleOpen(false), []);
  const openTitle = () => {
    const el = titleRef.current;
    const cutOff = !!el && el.scrollWidth > el.clientWidth;
    if (projectMembers.length > 0 || cutOff) setTitleOpen(true);
  };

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

  // The bar measures itself and decides, in order, what gives up space as it
  // narrows: the title shrinks first (down to TITLE_MIN), then the tabs drop
  // their labels (full → only the selected one → icons), and the tabs never
  // go below the width of their five icons. The stage chip, the facepile and
  // the Save button shorten by bar size. Below SM_MAX the tabs move to their
  // own row.
  const barRef = useRef(null);
  const navRef = useRef(null);
  const stageRef = useRef(null);
  const rightRef = useRef(null);
  const [barSize, setBarSize] = useState("xl");
  const [navState, setNavState] = useState("full");
  useEffect(() => {
    const bar = barRef.current;
    const nav = navRef.current;
    if (!bar || !nav || typeof ResizeObserver === "undefined") return undefined;

    const sync = () => {
      const width = bar.clientWidth;
      const size =
        width >= BAR_XL ? "xl" : width >= BAR_LG ? "lg" : width >= SM_MAX ? "md" : "sm";
      setBarSize(size);
      if (size === "sm") {
        setNavState("icons");
        return;
      }
      // What the title and the tabs share: the bar less everything else.
      const style = getComputedStyle(bar);
      const titleEl = bar.querySelector(":scope > .navTitle");
      // laid-out children only (a <style> tag takes no gap)
      const shown = [...bar.children].filter(
        (child) => getComputedStyle(child).display !== "none"
      );
      const others = shown.filter((child) => child !== titleEl && child !== nav);
      const othersWidth = others.reduce((sum, child) => sum + child.offsetWidth, 0);
      const gap = parseFloat(style.columnGap) || 0;
      const pool =
        width -
        (parseFloat(style.paddingLeft) || 0) -
        (parseFloat(style.paddingRight) || 0) -
        othersWidth -
        gap * (shown.length - 1);
      const titleText = titleEl?.querySelector(".studyTitle");
      const titleNeed = titleText ? Math.min(TITLE_MIN, titleText.scrollWidth) : 0;
      const forTabs = pool - titleNeed;
      if (forTabs >= TABS_MIN.full) setNavState("full");
      else if (forTabs >= TABS_MIN.compact) setNavState("compact");
      else setNavState("icons");
    };

    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    // The others change size as data loads (facepile, Save button, stage
    // chip) and with barSize; the tab strip holds its min-width, so only the
    // title would notice, and the title is left out of the sum on purpose.
    [nav, stageRef.current, rightRef.current].forEach(
      (el) => el && observer.observe(el)
    );
    return () => observer.disconnect();
  }, [!!dataCollection, hideTitle]);

  const compactSave = barSize === "md" || barSize === "sm";

  // "compact" keeps the selected tab's label and collapses the rest; "icons"
  // collapses everything.
  const isItemCollapsed = (key) =>
    navState === "icons" || (navState === "compact" && tab !== key);

  return (
    <div
      ref={barRef}
      className={`navigation navigationUnified navBar--${barSize}`}
    >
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
          // The page the user came from wins; a fresh tab or deep link has
          // none and goes to the class page (or Develop).
          router.push(
            getLastNonBuilderPath() ||
              builderBackHref({ area, user, project, study })
          );
        }}
      />
      {!hideTitle && (
        <div className="navTitle">
          <span
            ref={titleRef}
            className="studyTitle"
            onMouseEnter={openTitle}
            onMouseLeave={closeTitle}
            onFocus={openTitle}
            onBlur={closeTitle}
            onClick={openTitle}
            tabIndex={0}
          >
            {title}
          </span>
          <Popover
            open={titleOpen}
            anchorRef={titleRef}
            onClose={closeTitle}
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
                overflowWrap: "anywhere",
              }}
            >
              <span>{title}</span>
              {projectMembers.length > 0 && (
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
              )}
            </div>
          </Popover>
        </div>
      )}
      {dataCollection ? (
        <div className="navStudyStage" ref={stageRef}>
          <StudyStageChip
            state={dataCollection}
            onClick={openStatus}
            size={barSize === "xl" ? "full" : barSize === "sm" ? "dot" : "short"}
          />
        </div>
      ) : null}
      <div
        className="builderNavbar"
        ref={navRef}
        style={{ "--tabs-min": `${barSize === "sm" ? 0 : TABS_MIN[navState]}px` }}
      >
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
      <div className="right" ref={rightRef}>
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
            <PeopleButton
              user={user}
              boardId={project?.id}
              hasUnsavedChanges={hasStudyChanged}
              maxAvatars={MAX_AVATARS[barSize]}
            />
          ) : (
            <PeopleButton
              user={user}
              studyId={project.study.id}
              currentBoardId={project.id}
              presence={presence}
              hasUnsavedChanges={hasStudyChanged}
              maxAvatars={MAX_AVATARS[barSize]}
            />
          ))}

        {mode === "study" && (
          <PeopleButton
            user={user}
            studyId={study?.id}
            presence={presence}
            hasUnsavedChanges={hasStudyChanged}
            maxAvatars={MAX_AVATARS[barSize]}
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
          <SaveButton
            compact={compactSave}
            label={saveBtnName}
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
          />
        )}

        {saveStatus && !isCanvasLocked && (
          <SaveStatus {...saveStatus} compact={compactSave} />
        )}

        {saveBtnFunction && !isCanvasLocked && (
          <SaveButton
            compact={compactSave}
            label={saveBtnName}
            disabled={
              saveStatus
                ? saveStatus.state === "saving"
                : !(hasStudyChanged || area === "cloneofstudy")
            }
            onClick={() => saveBtnFunction()}
          />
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
  // Narrow bar: only a save in progress, a version notice or a failure
  // shows; the idle "Saved …" label is dropped to leave room for the tabs.
  compact = false,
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
  if (compact && state !== "saving" && !versionNotice) return null;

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
