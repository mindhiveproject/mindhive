import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";
import clsx from "clsx";

import Menu, { MenuTabs, MediumIcon, MENU_TAB_ICONS, menuLabels } from "./Menu";
import { OPEN_STUDY_STATUS_EVENT } from "../../shared/studyDataCollection/StudyStageChip";
import Component from "./Component/Main";
import DataSources from "./DataSources/Main";
import DataSourceSettings from "./DataSources/Settings";
import TaskPreview from "../../../Tasks/Preview/Main";

import { StyledCanvasBuilder } from "../../../styles/StyledBuilder";
import Modal from "./Modal/Main";
import RuleSettings from "./Modal/RuleSettings";
import StudyPreview from "../../../Studies/Preview/Main";
import StudyTitle from "./StudyTitle";
import StudyPeopleRow from "./StudyPeopleRow";
import useTopBarLayout from "./useTopBarLayout";

import { GET_CLASSES } from "../../../Queries/Classes";
import StudyConnector from "../../../Projects/StudyConnector/Main";
import MessageCard from "../../../DesignSystem/MessageCard";
import SideMenu, {
  SIDE_MENU_RAIL_WIDTH,
  SideMenuGroup,
  SideMenuItem,
} from "../../../DesignSystem/SideMenu";
import {
  AddIcon,
  FeedbackIcon,
  MopIcon,
  UndoIcon,
} from "../../../DesignSystem/Icons";

// The actions menu's open width: room for its longest label ("External
// datasource") on one line, uncropped; no descriptions.
const ACTIONS_MENU_WIDTH = 272;
// Remembers, per browser, whether the actions menu was left open.
const ACTIONS_MENU_STORAGE_KEY = "mindhive.studyBuilder.actionsMenuOpen";
// Remembers, per browser, whether the side panel was left open.
const SIDEPANEL_STORAGE_KEY = "mindhive.studyBuilder.sidepanelOpen";

// The side panel's open width for a board this wide: the tabs' panel, or the
// wider one a block's, design's or rule's settings get.
const sidepanelWidth = (boardWidth, wide) =>
  Math.round(
    Math.max(
      280,
      wide
        ? Math.min(700, boardWidth * 0.65)
        : Math.min(548, boardWidth * 0.46)
    )
  );

export default function Builder({
  query,
  user,
  study,
  project,
  handleChange,
  handleMultipleUpdate,
  // what the panels need from the canvas (Storm or React Flow, see
  // canvasAdapter.js); renderCanvas(panelOpeners) draws it
  canvas,
  renderCanvas,
  addFunctions,
  markStudyChanged,
  isCanvasLocked,
  canUndo,
  undoCanvas,
  // optional: why live collaboration is off, at the foot of the actions menu
  statusChip = null,
  // optional: the "Tidy up" action ({ onClick, disabled }), React Flow only
  tidyUp = null,
  // optional: told which block is open in the side panel (id or null)
  onPanelNodeChange,
}) {
  const { t } = useTranslation("builder");
  const [node, setNode] = useState(null);
  const [componentId, setComponentId] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isStudyPreviewOpen, setStudyPreviewOpen] = useState(false);
  // a task preview opened from the rule panel's "Try a value": its values
  // go back to the panel ({ taskId, onComplete }), apart from the block preview
  const [ruleTestPreview, setRuleTestPreview] = useState(null);
  const [dataSourceSettingsId, setDataSourceSettingsId] = useState(null);

  // Physiological data is opt-in per class; a study gets the data sources
  // panel when at least one of its classes has turned the setting on. Read
  // from the server rather than study.classes, which only holds ids after a
  // class is linked in the builder.
  const classIds = (study?.classes || []).map((cl) => cl?.id).filter(Boolean);
  const { data: classesData } = useQuery(GET_CLASSES, {
    variables: { input: { id: { in: classIds } } },
    skip: !classIds.length,
  });
  const physiologicalDataEnabled = (classesData?.classes || []).some(
    (cl) => cl?.settings?.physiologicalDataEnabled === true
  );
  // "default" shows the Menu tabs; "block", "design", "rule" (conditional
  // branching) and "dataSource" swap
  // in a detail panel (Menu stays mounted, just hidden, so its tab survives).
  const [sidepanelMode, setSidepanelMode] = useState("default");
  // Held here rather than in Menu so the data source settings panel can send
  // the user to the Study Flow tab.
  const [menuTab, setMenuTab] = useState("addBlock");

  // The actions menu on the canvas's left: open by default, then as the
  // viewer last left it (read after mount so the server render matches).
  const [isActionsMenuOpen, setActionsMenuOpen] = useState(true);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ACTIONS_MENU_STORAGE_KEY);
      if (saved === "false") setActionsMenuOpen(false);
    } catch (e) {
      // storage blocked: keep the default
    }
  }, []);
  // The side panel on the canvas's right: open by default, then as the
  // viewer last left it; collapsed, it is a rail of the three tabs.
  const [isSidepanelOpen, setSidepanelOpenState] = useState(true);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEPANEL_STORAGE_KEY);
      if (saved === "false") setSidepanelOpenState(false);
    } catch (e) {
      // storage blocked: keep the default
    }
  }, []);
  const setSidepanelOpen = (open) => {
    setSidepanelOpenState(open);
    try {
      window.localStorage.setItem(SIDEPANEL_STORAGE_KEY, String(open));
    } catch (e) {
      // storage blocked: the choice lasts this visit only
    }
  };
  // Opening a block's, design's, rule's or data source's settings shows them.
  useEffect(() => {
    if (sidepanelMode !== "default") setSidepanelOpenState(true);
  }, [sidepanelMode]);

  // SideMenu animates to a width in px, so the panel's share of the board is
  // worked out from the board's own width.
  const boardRef = useRef(null);
  const [boardWidth, setBoardWidth] = useState(0);
  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const sync = () => setBoardWidth(el.clientWidth);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
    // the board only exists once a study is connected and not in preview
  }, [study?.id, isStudyPreviewOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // The study header: title and people on one row when both fit.
  const [topBar, setTopBar] = useState(null);
  const isTopBarInline = useTopBarLayout(topBar);

  const toggleActionsMenu = () => {
    setActionsMenuOpen((open) => {
      try {
        window.localStorage.setItem(ACTIONS_MENU_STORAGE_KEY, String(!open));
      } catch (e) {
        // storage blocked: the choice lasts this visit only
      }
      return !open;
    });
  };

  // The header's stage chip (StudyStageChip) opens Settings → Study status,
  // directly or through `?panel=status` from another tab.
  const router = useRouter();
  useEffect(() => {
    const showStatus = () => {
      setSidepanelMode("default");
      setSidepanelOpenState(true);
      setMenuTab("study");
      // After the Settings tab renders and its cards load (they shift the
      // section down).
      setTimeout(() => {
        document
          .getElementById("studyStatus")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    };
    window.addEventListener(OPEN_STUDY_STATUS_EVENT, showStatus);
    if (router.query?.panel === "status") {
      showStatus();
      const { panel, ...rest } = router.query;
      router.replace({ pathname: router.pathname, query: rest }, undefined, {
        shallow: true,
      });
    }
    return () => window.removeEventListener(OPEN_STUDY_STATUS_EVENT, showStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.query?.panel]);

  // The Storm canvas reacts to keys and drags anywhere on the page; it is
  // paused while a side panel is in use (React Flow needs none of this)
  if (isCanvasLocked) {
    canvas?.setInteractionLocked?.(true);
  }

  const unlockCanvasIfEditable = () => {
    if (!isCanvasLocked) {
      canvas?.setInteractionLocked?.(false);
    }
  };

  const panelNodeId =
    sidepanelMode === "block" ||
    sidepanelMode === "design" ||
    sidepanelMode === "rule"
      ? node?.getID?.() ?? node?.options?.id ?? null
      : null;
  useEffect(() => {
    onPanelNodeChange?.(panelNodeId);
  }, [panelNodeId]); // eslint-disable-line react-hooks/exhaustive-deps -- report changes only

  const openComponentModal = ({
    node,
    isInfoOpen,
    isPreviewOpen,
    isEditorOpen,
  }) => {
    if (isCanvasLocked) return; // Prevent opening modals when locked
    setNode(node);
    setIsInfoOpen(!!isInfoOpen);
    setIsPreviewOpen(!!isPreviewOpen);
    setIsEditorOpen(!!isEditorOpen);
    setComponentId(node?.options?.componentID);
    if (isInfoOpen || isEditorOpen) {
      setDataSourceSettingsId(null);
      unlockCanvasIfEditable();
      setSidepanelMode("block");
    }
  };

  const closeComponentModal = () => {
    setComponentId(null);
    setIsInfoOpen(false);
    setIsEditorOpen(false);
    setIsPreviewOpen(false);
    setSidepanelMode("default");
  };

  const openDataSourceSettings = (id) => {
    setComponentId(null);
    setIsInfoOpen(false);
    setIsEditorOpen(false);
    setIsPreviewOpen(false);
    unlockCanvasIfEditable();
    setDataSourceSettingsId(id);
    setSidepanelMode("dataSource");
  };

  const closeDataSourceSettings = () => {
    setDataSourceSettingsId(null);
    setSidepanelMode("default");
  };

  const openDesignSettings = ({ node }) => {
    if (isCanvasLocked) return;
    setComponentId(null);
    setIsInfoOpen(false);
    setIsEditorOpen(false);
    setIsPreviewOpen(false);
    setDataSourceSettingsId(null);
    setNode(node);
    setSidepanelMode("design");
  };

  const closeDesignSettings = () => {
    setSidepanelMode("default");
    unlockCanvasIfEditable();
  };

  // A conditional branching block's rules (only the React Flow canvas has
  // these blocks)
  const openRuleSettings = ({ node }) => {
    if (isCanvasLocked) return;
    setComponentId(null);
    setIsInfoOpen(false);
    setIsEditorOpen(false);
    setIsPreviewOpen(false);
    setDataSourceSettingsId(null);
    setNode(node);
    setSidepanelMode("rule");
  };

  const openStudyFlowTab = () => {
    closeDataSourceSettings();
    setMenuTab("flow");
  };

  // Same result as selecting the block and pressing Backspace: the block and
  // its links leave the canvas (one undo step); its task is kept.
  const deleteNodeFromCanvas = () => {
    if (isCanvasLocked || !node) return;
    canvas?.removeNode(node);
    closeComponentModal();
  };

  const openBlockPreview = useCallback(() => {
    setIsPreviewOpen(true);
  }, []);

  const updateCanvas = ({ task, operation }) => {
    if (isCanvasLocked) return; // Prevent updates when locked
    // the blocks showing this block's task (same task and version) all
    // follow the edit
    canvas?.updateTaskNodes(
      {
        componentID: node?.options?.componentID,
        testId: node?.options?.testId,
      },
      {
        componentID: task?.id,
        name: task?.title,
        details: addFunctions.shorten(task?.description),
        subtitle: addFunctions.shorten(task?.subtitle),
        askDataUsageQuestion: task?.askDataUsageQuestion,
        // the node now holds its own copy, so editing it again updates
        // that copy instead of copying the original once more
        ...(operation === "create" ? { createCopy: false } : {}),
      }
    );
    markStudyChanged();
  };

  const openStudyPreview = () => {
    setStudyPreviewOpen(true); // Allow preview even when locked
  };

  // Wrap addFunctions to block task additions when locked
  const lockedAddFunctions = {
    ...addFunctions,
    addAnchor: () => {
      if (isCanvasLocked) return;
      addFunctions.addAnchor();
    },
    addComment: () => {
      if (isCanvasLocked) return;
      addFunctions.addComment();
    },
    addNode: () => {
      if (isCanvasLocked) return;
      if (addFunctions.addNode) addFunctions.addNode();
    },
    addTask: () => {
      if (isCanvasLocked) return;
      if (addFunctions.addTask) addFunctions.addTask();
    },
  };

  if (isStudyPreviewOpen) {
    return (
      <StudyPreview study={study} close={() => setStudyPreviewOpen(false)} />
    );
  }

  if (!study?.id) {
    return (
      <div>
        <StudyConnector user={user} project={project} />
      </div>
    );
  }

  const needsStartingPoint = !!canvas?.isReady && !canvas.hasStartingPoint();
  // Blocks on the canvas; the data sources panel suggests the devices their
  // visuals need.
  const canvasTaskIds = canvas?.getTaskIds?.() || [];

  const wideSidepanel =
    sidepanelMode === "block" ||
    sidepanelMode === "design" ||
    sidepanelMode === "rule";
  const actionsLabel = t("builder.actionsMenu", {}, { default: "Actions" });
  const panelWidth = boardWidth
    ? sidepanelWidth(boardWidth, wideSidepanel)
    : wideSidepanel
    ? 700
    : 548;
  const shownPanelWidth = isSidepanelOpen ? panelWidth : SIDE_MENU_RAIL_WIDTH;
  const tabLabels = menuLabels(t);

  // From the rail: back to the tabs, on the one picked, closing any
  // block/design/rule/data source settings.
  const openSidepanelTab = (key) => {
    if (sidepanelMode === "block") closeComponentModal();
    else if (sidepanelMode === "design" || sidepanelMode === "rule")
      closeDesignSettings();
    else if (sidepanelMode === "dataSource") closeDataSourceSettings();
    setMenuTab(key);
    setSidepanelOpen(true);
  };

  // The canvas's actions, one list with no section headings.
  const actionsMenu = (
    <SideMenu
      className="boardActionsMenu"
      title={actionsLabel}
      ariaLabel={actionsLabel}
      collapsed={!isActionsMenuOpen}
      onToggle={toggleActionsMenu}
      openLabel={t("builder.openActionsMenu", {}, {
        default: "Open actions menu",
      })}
      closeLabel={t("builder.closeActionsMenu", {}, {
        default: "Close actions menu",
      })}
      width={ACTIONS_MENU_WIDTH}
    >
      <SideMenuGroup>
        <SideMenuItem
          id="commentButton"
          icon={<FeedbackIcon />}
          label={t("builder.addComment", {}, { default: "Add a comment" })}
          onClick={lockedAddFunctions.addComment}
          disabled={isCanvasLocked}
        />
        {/* only while the canvas has no starting point */}
        {needsStartingPoint && (
          <SideMenuItem
            id="addStartingPointButton"
            icon={<AddIcon />}
            label={t("builder.addStartingPoint", {}, {
              default: "Add starting point",
            })}
            onClick={lockedAddFunctions.addAnchor}
            disabled={isCanvasLocked}
          />
        )}
        {tidyUp && (
          <SideMenuItem
            id="tidyUpButton"
            icon={<MopIcon />}
            label={t("canvas.tidyUp", {}, { default: "Tidy up" })}
            title={t("canvas.tidyUpHint", {}, {
              default:
                "Arrange the blocks from the starting point down, branches side by side",
            })}
            onClick={tidyUp.onClick}
            disabled={isCanvasLocked || tidyUp.disabled}
          />
        )}
        {typeof undoCanvas === "function" && (
          <SideMenuItem
            id="undoButton"
            icon={<UndoIcon />}
            label={t("builder.undo", {}, { default: "Undo" })}
            onClick={undoCanvas}
            disabled={isCanvasLocked || !canUndo}
          />
        )}
      </SideMenuGroup>
      {physiologicalDataEnabled && (
        <SideMenuGroup divided>
          <DataSources
            study={study}
            user={user}
            canvasTaskIds={canvasTaskIds}
            dataSourceSettingsId={dataSourceSettingsId}
            onOpenSettings={openDataSourceSettings}
          />
        </SideMenuGroup>
      )}
      {/* why live collaboration is off, right after the actions */}
      {statusChip && (
        <SideMenuGroup>
          <li>{statusChip}</li>
        </SideMenuGroup>
      )}
    </SideMenu>
  );

  return (
    <StyledCanvasBuilder>
      <div
        className="board"
        id="board"
        ref={boardRef}
        // the top stack ends where the side panel (or its rail) begins
        style={{ "--sidepanel-w": `${shownPanelWidth}px` }}
        // onContextMenu={(e) => e.preventDefault()}
      >
        {renderCanvas?.({
          openComponentModal,
          openDesignSettings,
          openRuleSettings,
          openStudyPreview,
        })}
        <div className="sidepanel" id="sidepanel" data-canvas-overlay>
          <SideMenu
            className={clsx(
              "studySidePanel",
              wideSidepanel && "studySidePanel--block"
            )}
            title={t("builder.sidepanel", {}, { default: "Study builder panel" })}
            // the tabs; a block's/design's/rule's settings bring their own
            // titled header, so only the toggle shows above them
            header={
              sidepanelMode === "default" ? (
                <MenuTabs tab={menuTab} setTab={setMenuTab} />
              ) : (
                <span />
              )
            }
            side="right"
            collapsed={!isSidepanelOpen}
            onToggle={() => setSidepanelOpen(!isSidepanelOpen)}
            openLabel={t("builder.openSidepanel", {}, {
              default: "Open side panel",
            })}
            closeLabel={t("builder.closeSidepanel", {}, {
              default: "Close side panel",
            })}
            width={panelWidth}
            style={{ height: "100%" }}
          >
            {!isSidepanelOpen && (
              <SideMenuGroup>
                {["addBlock", "flow", "study"].map((key) => (
                  <SideMenuItem
                    key={key}
                    icon={<MediumIcon src={MENU_TAB_ICONS[key]} />}
                    label={tabLabels[key]}
                    selected={sidepanelMode === "default" && menuTab === key}
                    onClick={() => openSidepanelTab(key)}
                  />
                ))}
              </SideMenuGroup>
            )}
            {/* Kept mounted while collapsed, so a search or an unsaved edit
                survives the panel being folded away. */}
            <div className="sidepanelContent" hidden={!isSidepanelOpen}>
              <div
                className="sidepanelDefaultHost"
                hidden={sidepanelMode !== "default"}
              >
                <Menu
                  user={user}
                  canvas={canvas}
                  addFunctions={lockedAddFunctions}
                  study={study}
                  handleChange={handleChange}
                  handleMultipleUpdate={handleMultipleUpdate}
                  isCanvasLocked={isCanvasLocked}
                  tab={menuTab}
                  setTab={setMenuTab}
                />
              </div>
              {sidepanelMode === "block" && componentId && (
                <Component
                  key={componentId}
                  query={query}
                  user={user}
                  study={study}
                  componentId={componentId}
                  close={() => closeComponentModal()}
                  isInfoOpen={isInfoOpen}
                  isPreviewOpen={false}
                  isEditorOpen={isEditorOpen}
                  updateCanvas={updateCanvas}
                  addFunctions={lockedAddFunctions}
                  node={node}
                  sharesTask={!!canvas?.sharesTask(node)}
                  onOpenPreview={openBlockPreview}
                  onDeleteFromCanvas={
                    isCanvasLocked ? undefined : deleteNodeFromCanvas
                  }
                />
              )}
              {sidepanelMode === "design" && node && (
                <Modal
                  key={node?.getID?.() || node?.options?.id || "design"}
                  user={user}
                  node={node}
                  canvas={canvas}
                  close={() => closeDesignSettings()}
                  markStudyChanged={markStudyChanged}
                  study={study}
                />
              )}
              {sidepanelMode === "rule" && node && (
                <RuleSettings
                  key={node?.getID?.() || node?.options?.id || "rule"}
                  node={node}
                  canvas={canvas}
                  close={() => closeDesignSettings()}
                  markStudyChanged={markStudyChanged}
                  runPreview={(taskId, onComplete) =>
                    setRuleTestPreview({ taskId, onComplete })
                  }
                />
              )}
              {sidepanelMode === "dataSource" && dataSourceSettingsId && (
                <DataSourceSettings
                  key={dataSourceSettingsId}
                  study={study}
                  studyDataSourceId={dataSourceSettingsId}
                  onClose={closeDataSourceSettings}
                  onOpenStudyFlow={openStudyFlowTab}
                />
              )}
            </div>
          </SideMenu>
        </div>
        {/* Floating over the canvas, left of the side panel: the study's
            header (title, then who has access) and, under it, the actions
            menu (down to the zoom controls) beside the locked warning. */}
        <div
          className="boardTopStack"
        >
          <div
            ref={setTopBar}
            className={clsx(
              "boardTopBar",
              isTopBarInline && "boardTopBar--inline"
            )}
            data-canvas-overlay
          >
            <StudyTitle
              study={study}
              projectId={project?.id}
              disabled={isCanvasLocked}
              onSaved={(title) =>
                handleChange?.({ target: { name: "title", value: title } })
              }
            />
            <StudyPeopleRow
              user={user}
              studyId={study?.id}
            />
          </div>
          <div className="boardTopStackBody">
            {actionsMenu}
            {isCanvasLocked && (
              // The side panel's Settings tab holds the study status controls.
              <div className="lockedMessageOverlay" data-canvas-overlay>
                <MessageCard
                  variant="warning"
                  message={
                    <>
                      <strong>
                        {t("builder.studyBuilderLocked", {}, {
                          default: "Study Builder Locked",
                        })}
                      </strong>
                      {". "}
                      {t("builder.lockedMessage", {}, {
                        default:
                          "This study has been submitted and cannot be edited. To make changes, please ask your teacher to un-submit the study.",
                      })}
                    </>
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {isPreviewOpen && componentId && (
        <TaskPreview
          user={user}
          study={study}
          id={componentId}
          close={() => {
            setIsPreviewOpen(false);
            if (sidepanelMode !== "block") {
              closeComponentModal();
            }
          }}
        />
      )}
      {ruleTestPreview && (
        <TaskPreview
          user={user}
          study={study}
          id={ruleTestPreview.taskId}
          onComplete={ruleTestPreview.onComplete}
          close={() => setRuleTestPreview(null)}
        />
      )}
    </StyledCanvasBuilder>
  );
}
