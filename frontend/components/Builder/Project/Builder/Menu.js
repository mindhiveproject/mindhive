import { useEffect, useRef, useState } from "react";
import useTranslation from "next-translate/useTranslation";

import Navbar, { NavbarItem } from "../../../DesignSystem/Navbar";
import ComponentSelector from "./Selector/Main";
import DesignBlockCard from "./Selector/DesignBlockCard";
import RuleBlockCard from "./Selector/RuleBlockCard";
import StudySettings from "./Settings/Main";
import StudyTasks from "../../../Dashboard/Review/Board/StudyOverview/StudyTasks";

const ICON_MASK = (src) => ({
  display: "block",
  width: 24,
  height: 24,
  backgroundColor: "currentColor",
  WebkitMaskImage: `url(${src})`,
  WebkitMaskSize: "contain",
  WebkitMaskRepeat: "no-repeat",
  WebkitMaskPosition: "center",
  maskImage: `url(${src})`,
  maskSize: "contain",
  maskRepeat: "no-repeat",
  maskPosition: "center",
});

export function MediumIcon({ src }) {
  return <span aria-hidden style={ICON_MASK(src)} />;
}

export function menuLabels(t) {
  return {
    addBlock: t("menu.addBlock", {}, { default: "Add a block" }),
    flow: t("menu.studyFlow", {}, { default: "Study Flow" }),
    study: t("menu.settings", {}, { default: "Settings" }),
  };
}

export const MENU_TAB_ICONS = {
  addBlock: "/assets/icons/builder/medium-add.svg",
  flow: "/assets/icons/builder/medium-study-flow.svg",
  study: "/assets/icons/builder/medium-settings.svg",
};

// The side panel's three tabs. Rendered in the side panel's header (beside
// its collapse toggle), apart from the tab content below.
export function MenuTabs({ tab, setTab }) {
  const { t } = useTranslation("builder");
  const labels = menuLabels(t);
  // Collapse from the navbar's own width, not the viewport. Window media
  // queries went icon-only while the side panel still had room for labels.
  const navRef = useRef(null);
  const [navState, setNavState] = useState("full");
  useEffect(() => {
    const el = navRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;

    const FULL_MIN = 420;
    const COMPACT_MIN = 260;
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

  const tabs = [
    { key: "addBlock", id: "addBlock" },
    { key: "flow", id: "flow" },
    { key: "study", id: "studySettings" },
  ];

  return (
    <div className="sidepanelNavbar" ref={navRef}>
      <Navbar variant="underline">
        {tabs.map(({ key, id }) => (
          <NavbarItem
            key={key}
            selected={tab === key}
            collapsed={isItemCollapsed(key)}
            onClick={() => setTab(key)}
            leadingIcon={
              isItemCollapsed(key) ? (
                <MediumIcon src={MENU_TAB_ICONS[key]} />
              ) : undefined
            }
            tooltipContent={isItemCollapsed(key) ? labels[key] : undefined}
            id={id}
          >
            {labels[key]}
          </NavbarItem>
        ))}
      </Navbar>
    </div>
  );
}

export default function Menu({
  canvas,
  user,
  addFunctions,
  study,
  handleChange,
  handleMultipleUpdate,
  tab,
  setTab,
  isCanvasLocked = false,
}) {
  return (
    <>
      {tab === "addBlock" && (
        <ComponentSelector
          canvas={canvas}
          user={user}
          addFunctions={addFunctions}
          onOpenStudyFlow={() => setTab("flow")}
          studyId={study?.id}
          isCanvasLocked={isCanvasLocked}
        />
      )}

      {tab === "flow" && (
        <div className="studyFlow" id="studyFlow">
          <DesignBlockCard
            addFunctions={addFunctions}
            isCanvasLocked={isCanvasLocked}
          />
          {/* only the React Flow canvas has conditional branching blocks */}
          {addFunctions?.addRuleToCanvas && (
            <RuleBlockCard
              addFunctions={addFunctions}
              isCanvasLocked={isCanvasLocked}
            />
          )}
          <StudyTasks study={study} />
        </div>
      )}

      {tab === "study" && (
        <StudySettings
          user={user}
          addFunctions={addFunctions}
          study={study}
          handleChange={handleChange}
          handleMultipleUpdate={handleMultipleUpdate}
        />
      )}
    </>
  );
}
