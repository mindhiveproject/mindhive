import { useState, useEffect, useReducer, useRef, useCallback } from "react";
import useTranslation from "next-translate/useTranslation";
import { useApolloClient } from "@apollo/client";

import uniqid from "uniqid";

import createEngine, {
  DiagramModel,
} from "@projectstorm/react-diagrams";

// factories
import { TasksFactory } from "./Diagram/factories/TasksFactory";
import { AnchorFactory } from "./Diagram/factories/AnchorFactory";
import { CommentsFactory } from "./Diagram/factories/CommentsFactory";
import { DesignFactory } from "./Diagram/factories/DesignFactory";
import { InPortFactory } from "./Diagram/factories/InPortFactory";
import { OutPortFactory } from "./Diagram/factories/OutPortFactory";
import { AdvancedLinkFactory } from "./Diagram/factories/LinkFactory";

// models
import { TaskModel } from "./Diagram/models/TaskModel";
import { CommentModel } from "./Diagram/models/CommentModel";
import { AnchorModel } from "./Diagram/models/AnchorModel";
import { DesignModel } from "./Diagram/models/DesignModel";

import Navigation from "../Navigation/Main";
import Builder from "./Builder";
import Widget from "./Widget";
import { createStormCanvas } from "./canvasAdapter";
import { setCycleWarningHandler } from "../../shared/diagramCycle";
import CycleLinkPreventedModal from "../../shared/CycleLinkPreventedModal";
import VersionChoiceModal from "./VersionChoiceModal";
import {
  configureStrictDiagramLinks,
} from "../../shared/strictDiagramLinks";
import { isStudyLocked } from "../../../../lib/studyLock";
import useAutoSave from "../../../../lib/useAutoSave";
import { hasRuleBlocks } from "../../../../lib/studyGraph";
import { MY_TASK_VERSION_USAGE, TASK_OWNERSHIP } from "../../../Queries/Task";
import { COPY_TASK_FOR_STUDY } from "../../../Mutations/Task";
import { STUDY_DATA_SOURCES } from "../../../Queries/DataSourceBlock";
import { UPDATE_STUDY_DATA_SOURCE } from "../../../Mutations/DataSourceBlock";

export default function Engine({
  query,
  user,
  tab,
  study,
  project,
  handleChange,
  handleMultipleUpdate,
  saveStudy,
}) {
  const { t } = useTranslation("builder");

  // Lock the canvas once the study is submitted
  const isCanvasLocked = isStudyLocked(study);
  // A study that does not exist yet (new, clone, project without a study) is
  // created with the Save button; changes to an existing one are auto-saved
  const isAutoSaveEnabled =
    !isCanvasLocked && !!study?.id && query?.area !== "cloneofstudy";

  // "saved" or "unchanged" after the Save version button, shown for a moment
  const [versionNotice, setVersionNotice] = useState(null);
  const [canUndo, setCanUndo] = useState(false);
  const [cycleWarningOpen, setCycleWarningOpen] = useState(false);
  // force update canvas
  const forceUpdate = useReducer((bool) => !bool)[1];
  const [engine, setEngine] = useState(null);

  const engineRef = useRef(null);
  const undoSlotRef = useRef(null);
  const baselineRef = useRef(null);
  const skipHistoryRef = useRef(false);
  const structuralChangePendingRef = useRef(false);
  const isCanvasLockedRef = useRef(isCanvasLocked);
  isCanvasLockedRef.current = isCanvasLocked;
  const saveDesignRef = useRef(async () => null);

  const {
    hasUnsavedChanges: hasStudyChanged,
    saveState,
    saveError,
    markChanged,
    saveNow,
    autoSave,
    retry: retrySave,
  } = useAutoSave({
    save: (options) => saveDesignRef.current(options),
    isEnabled: isAutoSaveEnabled,
  });

  const markStudyChanged = useCallback(() => {
    if (isCanvasLockedRef.current) return;
    markChanged();
  }, [markChanged]);

  // Storm listens for keyup/keydown on document and does event.key.toLowerCase().
  // Typing in the sidepanel (or any field) must not reach that handler.
  useEffect(() => {
    const ignoreCanvasKeysWhenEditing = (event) => {
      const el = event.target;
      if (!(el instanceof Element)) return;
      if (
        el.closest(".sidepanel") ||
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        el.isContentEditable
      ) {
        event.stopImmediatePropagation();
      }
    };
    document.addEventListener("keydown", ignoreCanvasKeysWhenEditing, true);
    document.addEventListener("keyup", ignoreCanvasKeysWhenEditing, true);
    return () => {
      document.removeEventListener("keydown", ignoreCanvasKeysWhenEditing, true);
      document.removeEventListener("keyup", ignoreCanvasKeysWhenEditing, true);
    };
  }, []);

  const serializeModel = useCallback((model) => {
    if (!model) return null;
    try {
      return JSON.stringify(model.serialize());
    } catch (e) {
      return null;
    }
  }, []);

  const getActiveModel = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return null;
    return eng.getModel?.() || eng.model || null;
  }, []);

  const captureBaseline = useCallback(
    (model) => {
      const m = model || getActiveModel();
      baselineRef.current = serializeModel(m);
    },
    [getActiveModel, serializeModel]
  );

  const pushUndoFromCurrent = useCallback(() => {
    if (isCanvasLockedRef.current) return;
    const snapshot = serializeModel(getActiveModel());
    if (!snapshot) return;
    undoSlotRef.current = snapshot;
    setCanUndo(true);
  }, [getActiveModel, serializeModel]);

  const markStructuralChange = useCallback(() => {
    if (skipHistoryRef.current || isCanvasLockedRef.current) return;
    // Coalesce link+node events from one gesture so undo stays the true pre-state
    if (!structuralChangePendingRef.current) {
      if (baselineRef.current) {
        undoSlotRef.current = baselineRef.current;
        setCanUndo(true);
      }
      structuralChangePendingRef.current = true;
      queueMicrotask(() => {
        captureBaseline();
        markStudyChanged();
        structuralChangePendingRef.current = false;
      });
    }
  }, [captureBaseline, markStudyChanged]);

  // Moving a block or editing a comment is saved, but is not an undo step
  const registerNodeListeners = useCallback(
    (node) => {
      node?.registerListener?.({
        positionChanged: () => markStudyChanged(),
        contentChanged: () => markStudyChanged(),
      });
    },
    [markStudyChanged]
  );

  // Undo only for block structure changes (add/remove/connect), not pan or node drag.
  const registerModelListeners = useCallback(
    (model) => {
      if (!model) return;
      model.getNodes?.().forEach(registerNodeListeners);
      model.registerListener({
        linksUpdated: (event) => {
          // a new link is dragged out loose and connected when it is dropped
          if (event?.isCreated) {
            event.link?.registerListener?.({
              targetPortChanged: () => markStudyChanged(),
            });
          }
          markStructuralChange();
        },
        nodesUpdated: (event) => {
          if (event?.isCreated) registerNodeListeners(event.node);
          markStructuralChange();
        },
      });
    },
    [markStructuralChange, markStudyChanged, registerNodeListeners]
  );

  const replaceModel = useCallback(
    (model) => {
      const eng = engineRef.current;
      if (!eng || !model) return;
      eng.setModel(model);
      registerModelListeners(model);
      captureBaseline(model);
      forceUpdate();
      eng.repaintCanvas?.();
    },
    [captureBaseline, registerModelListeners, forceUpdate]
  );

  const withHistorySnapshot = useCallback(
    (fn) => {
      if (isCanvasLockedRef.current) return;
      pushUndoFromCurrent();
      skipHistoryRef.current = true;
      try {
        fn();
      } finally {
        captureBaseline();
        skipHistoryRef.current = false;
        markStudyChanged();
      }
    },
    [pushUndoFromCurrent, captureBaseline, markStudyChanged]
  );

  const undoCanvas = useCallback(() => {
    if (!undoSlotRef.current || isCanvasLockedRef.current) return;
    const eng = engineRef.current;
    if (!eng) return;
    skipHistoryRef.current = true;
    try {
      const model = new DiagramModel();
      model.deserializeModel(JSON.parse(undoSlotRef.current), eng);
      eng.setModel(model);
      registerModelListeners(model);
      undoSlotRef.current = null;
      setCanUndo(false);
      captureBaseline(model);
      markStudyChanged();
      forceUpdate();
      eng.repaintCanvas?.();
    } finally {
      skipHistoryRef.current = false;
    }
  }, [captureBaseline, registerModelListeners, forceUpdate, markStudyChanged]);

  const clearUndo = useCallback(() => {
    undoSlotRef.current = null;
    setCanUndo(false);
    captureBaseline();
  }, [captureBaseline]);

  useEffect(() => {
    function handleEngine() {
      const nextEngine = createEngine();
      nextEngine.setModel(new DiagramModel());
      // Create custom node
      nextEngine.getNodeFactories().registerFactory(new TasksFactory());
      // Create custom comment
      nextEngine.getNodeFactories().registerFactory(new CommentsFactory());
      // Create custom anchor
      nextEngine.getNodeFactories().registerFactory(new AnchorFactory());
      // Create custom study design node
      nextEngine.getNodeFactories().registerFactory(new DesignFactory());
      // Register ports
      nextEngine.getPortFactories().registerFactory(new InPortFactory());
      nextEngine.getPortFactories().registerFactory(new OutPortFactory());
      // Register links
      nextEngine.getLinkFactories().registerFactory(new AdvancedLinkFactory());

      // disable creating new nodes when clicking on the link
      nextEngine.maxNumberPointsPerLink = 0;
      configureStrictDiagramLinks(nextEngine);
      // load the saved model
      if (study?.diagram) {
        const model = new DiagramModel();
        model.deserializeModel(JSON.parse(study?.diagram), nextEngine);
        nextEngine.setModel(model);
      } else {
        const anchor = new AnchorModel({});
        nextEngine.getModel().addNode(anchor);
      }
      engineRef.current = nextEngine;
      setEngine(nextEngine);
    }
    handleEngine();
    // Specify how to clean up after this effect:
    return function cleanup() {
      // saveDiagramState();
    };
  }, []);
  // study?.diagram - was removed from the previous line not to update every time when the study state is updated

  useEffect(() => {
    setCycleWarningHandler(() => {
      setCycleWarningOpen(true);
    });
    return () => setCycleWarningHandler(null);
  }, []);

  // Attach undo listeners once the engine exists
  useEffect(() => {
    if (!engine) return;
    const model = engine.getModel?.() || engine.model;
    registerModelListeners(model);
    captureBaseline(model);
  }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps -- register once when engine mounts

  // Zero state: a new study (or a legacy save) holds only the anchor, parked at
  // the canvas origin under the top actions. Move it to the middle of the
  // visible board (the sidepanel overlays the right side of the canvas).
  const hasCenteredZeroStateRef = useRef(false);
  const centerZeroStateAnchor = useCallback(
    (model) => {
      if (hasCenteredZeroStateRef.current || isCanvasLockedRef.current) return;
      const nodes = model?.getNodes?.() || [];
      const [anchor] = nodes;
      if (
        nodes.length !== 1 ||
        anchor?.getType?.() !== "my-anchor" ||
        anchor.getX() !== 0 ||
        anchor.getY() !== 0
      ) {
        hasCenteredZeroStateRef.current = true;
        return;
      }
      const canvas = engine?.getCanvas?.();
      if (!canvas?.clientWidth) return;
      hasCenteredZeroStateRef.current = true;
      const sidepanelWidth =
        document.getElementById("sidepanel")?.offsetWidth || 0;
      const visibleWidth = Math.max(canvas.clientWidth - sidepanelWidth, 0);
      const nodeWidth = anchor.width || 378;
      const nodeHeight = anchor.height || 200;
      const zoom = (model.getZoomLevel?.() || 100) / 100;
      anchor.setPosition(
        Math.max((visibleWidth - nodeWidth) / 2 - model.getOffsetX(), 0) / zoom,
        Math.max((canvas.clientHeight - nodeHeight) / 2 - model.getOffsetY(), 0) /
          zoom
      );
      captureBaseline(model);
      return anchor;
    },
    [engine, captureBaseline]
  );

  useEffect(() => {
    if (!engine) return;
    let cancelled = false;
    const id = requestAnimationFrame(() => {
      const model = engine.getModel?.();
      const centeredAnchor = centerZeroStateAnchor(model);
      model?.getNodes?.().forEach((node) => {
        Object.values(node.getPorts?.() || {}).forEach((port) => {
          port.reportPosition?.();
        });
      });
      if (!centeredAnchor) {
        engine.repaintCanvas?.();
        return;
      }
      // Storm's ResizeObserver fires in this same frame, before React renders
      // the move, and re-measures the anchor's ports from the old DOM position.
      // Measure them again once the centered anchor is actually on screen.
      engine.repaintCanvas(true).then(() => {
        if (cancelled || !engine.getCanvas?.()) return;
        Object.values(centeredAnchor.getPorts?.() || {}).forEach((port) => {
          try {
            port.updateCoords(engine.getPortCoords(port));
          } catch (e) {
            // port element not mounted
          }
        });
        engine.repaintCanvas();
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [engine, study?.diagram, centerZeroStateAnchor]);

  const getRandomIntInclusive = (min, max) => {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1) + min); // The maximum is inclusive and the minimum is inclusive
  };

  const shorten = (text) => {
    if (text && text.split(" ").length > 12) {
      const short = text.split(" ").slice(0, 12).join(" ");
      return `${short} ...`;
    }
    return text;
  };

  // save the state of the diagram to the more general study state
  const saveDiagramState = () => {
    const model = engine?.model;
    // Serializing. A link that is not connected on both ends (one that is
    // being dragged while an auto-save runs) is left out
    const serialized = model?.serialize();
    const linkLayer = serialized?.layers?.find(
      (layer) => layer?.type === "diagram-links"
    );
    if (linkLayer?.models) {
      linkLayer.models = Object.fromEntries(
        Object.entries(linkLayer.models).filter(
          ([, link]) => link?.sourcePort && link?.targetPort
        )
      );
    }
    const diagram = JSON.stringify(serialized);
    // Get the study flow
    const flow = createStudyFlow();
    return {
      diagram,
      flow,
    };
  };

  const apolloClient = useApolloClient();

  // Points a block just added to the canvas at the user's own copy of its
  // task, so later edits to the original (by its author) never change this
  // study. Blocks of a task the user built themselves keep the original unless
  // `always` is set ("Create a copy"); the Study Builder never edits that
  // original either, see Component/Wrapper.js. The user's own versions are
  // reused when unused, otherwise the user picks (VersionChoiceModal).
  // Version choice dialog: resolves with "copy" or "cancel".
  const [versionChoice, setVersionChoice] = useState(null);
  const askVersionChoice = (details) =>
    new Promise((resolve) => {
      setVersionChoice({ ...details, resolve });
    });
  const chooseVersion = (choice) => {
    versionChoice?.resolve?.(choice);
    setVersionChoice(null);
  };

  // Where one of the user's versions is used, besides the block just added:
  // other blocks on this canvas, other studies' saved diagrams, and whether
  // it holds collected data.
  const getVersionUsage = async (task, node) => {
    const onCanvas = engine
      .getModel()
      .getNodes()
      .some(
        (other) =>
          other?.getID?.() !== node.getID() &&
          other?.options?.componentID === task.id
      );
    const { data } = await apolloClient.query({
      query: MY_TASK_VERSION_USAGE,
      variables: { userId: user?.id, taskIds: [task.id] },
      fetchPolicy: "network-only",
    });
    const usedIn = (data?.studies || [])
      .filter(
        (other) =>
          other?.id !== study?.id &&
          typeof other?.diagram === "string" &&
          other.diagram.includes(task.id)
      )
      .map((other) => other.title);
    const hasData = (data?.tasks?.[0]?.datasetsCount || 0) > 0;
    return {
      usedIn,
      onCanvas,
      hasData,
      used: onCanvas || hasData || usedIn.length > 0,
    };
  };

  const giveNodeOwnTask = async (node, { always = false } = {}) => {
    const originalId = node?.options?.componentID;
    if (!originalId) return;
    try {
      const { data } = await apolloClient.query({
        query: TASK_OWNERSHIP,
        variables: { id: originalId },
        fetchPolicy: "network-only",
      });
      const task = data?.task;
      const owns =
        task?.author?.id === user?.id ||
        (task?.collaborators || []).some((c) => c?.id === user?.id);
      const isOwnCopy = !!task?.copiedFrom?.id && !task?.public;
      if (owns && !always && !isOwnCopy) return;

      // One of the user's own versions: reuse it when nothing else uses it,
      // otherwise ask. A task never ends up behind two study blocks.
      if (owns && isOwnCopy && !always) {
        const usage = await getVersionUsage(task, node);
        if (!usage.used) return;
        const choice = await askVersionChoice({ title: task?.title, ...usage });
        if (choice === "cancel") {
          if (engine.getModel().getNode(node.getID())) {
            node.remove();
            engine.repaintCanvas();
            markStudyChanged();
            forceUpdate();
          }
          return;
        }
      }

      const res = await apolloClient.mutate({
        mutation: COPY_TASK_FOR_STUDY,
        variables: { id: originalId },
      });
      const copyId = res?.data?.copyTaskForStudy?.id;
      // The new copy belongs in the panel's "My versions" list right away.
      apolloClient.refetchQueries({ include: ["MY_TASKS"] }).catch(() => {});
      // the block may have been removed while the copy was being made
      if (!copyId || !engine.getModel().getNode(node.getID())) return;
      node.updateOptions({ componentID: copyId, createCopy: false });
      engine.repaintCanvas();
      markStudyChanged();
      forceUpdate();
    } catch (error) {
      alert(
        t(
          "engine.copyFailed",
          {},
          {
            default:
              "This block could not get its own copy of the task. Remove it and add it again.",
          }
        )
      );
    }
  };

  // Opens the settings panel of a block that was just added, so the user
  // sees right away what the block needs (e.g. a design block's conditions).
  // Skipped if the block was removed in the meantime.
  const openNodeSettings = (node) => {
    const eng = engineRef.current || engine;
    if (!node || isCanvasLockedRef.current) return;
    if (!eng?.getModel?.()?.getNode?.(node.getID())) return;
    if (node.options?.type === "design") {
      eng.openDesignSettings?.({ node });
    } else if (node.options?.componentID) {
      eng.openComponentModal?.({
        node,
        isEditorOpen: true,
        isInfoOpen: false,
        isPreviewOpen: false,
      });
    }
  };

  // A dropped or added task block first gets the study's own copy of its
  // task, then opens on that copy (never on the original).
  const onTaskNodeAdded = (node, options) =>
    giveNodeOwnTask(node, options).finally(() => openNodeSettings(node));

  const addComponentToCanvas = ({
    name,
    details,
    componentID,
    taskType,
    subtitle,
    createCopy,
  }) => {
    if (isCanvasLocked)
      return alert(t("engine.studyLocked", "The study has been locked"));
    withHistorySnapshot(() => {
      let newNode;
      if (createCopy) {
        newNode = new TaskModel({
          color: "white",
          name,
          details: shorten(details),
          componentID,
          testId: uniqid.time(),
          taskType,
          subtitle: `${t("engine.copy", "COPY")} ${shorten(subtitle)}`,
        });
      } else {
        newNode = new TaskModel({
          color: "white",
          name,
          details: shorten(details),
          componentID,
          testId: uniqid.time(),
          taskType,
          subtitle: shorten(subtitle),
        });
      }
      const event = {
        clientX: getRandomIntInclusive(300, 500),
        clientY: getRandomIntInclusive(300, 500),
      };
      const point = engine.getRelativeMousePoint(event);
      newNode.setPosition(point);
      engine.getModel().addNode(newNode);
      forceUpdate();
      onTaskNodeAdded(newNode, { always: !!createCopy });
    });
  };

  // Data sources limited to some blocks (`scope: { steps: [...] }`) that run
  // during `sourceBlockId` also run during `newBlockId`, so a duplicated block
  // records the same way as the one it was made from.
  const copyBlockDataSources = async (sourceBlockId, newBlockId) => {
    if (!study?.id) return;
    try {
      const { data } = await apolloClient.query({
        query: STUDY_DATA_SOURCES,
        variables: { studyId: study.id },
        fetchPolicy: "network-only",
      });
      const rows = (data?.studyDataSources || []).filter(
        (row) =>
          Array.isArray(row.scope?.steps) &&
          row.scope.steps.includes(sourceBlockId) &&
          !row.scope.steps.includes(newBlockId)
      );
      await Promise.all(
        rows.map((row) =>
          apolloClient.mutate({
            mutation: UPDATE_STUDY_DATA_SOURCE,
            variables: {
              id: row.id,
              data: {
                scope: { ...row.scope, steps: [...row.scope.steps, newBlockId] },
              },
            },
          })
        )
      );
    } catch (error) {
      console.error("Could not add the duplicated block to its data sources", error);
    }
  };

  // Blocks whose duplicate is being made, so a double click makes only one
  const duplicatingRef = useRef(new Set());

  // Puts a copy of a task block on the canvas, with the parameters set on
  // that block: the block's own task is copied first (copyTaskForStudy), then
  // the new block points at that copy, so editing one block never changes the
  // other. The new block is placed next to the original and is not linked to
  // anything, so it stays out of the study flow until the user connects it.
  const duplicateNode = async (node) => {
    if (isCanvasLockedRef.current) {
      alert(t("engine.studyLocked", {}, { default: "The study has been locked" }));
      return;
    }
    const sourceTaskId = node?.options?.componentID;
    const sourceBlockId = node?.getID?.();
    if (!sourceTaskId || !sourceBlockId) return;
    if (duplicatingRef.current.has(sourceBlockId)) return;
    duplicatingRef.current.add(sourceBlockId);
    try {
      let copyId;
      try {
        const res = await apolloClient.mutate({
          mutation: COPY_TASK_FOR_STUDY,
          variables: { id: sourceTaskId },
        });
        copyId = res?.data?.copyTaskForStudy?.id;
      } catch (error) {
        console.error(error);
      }
      if (!copyId) {
        alert(
          t(
            "engine.duplicateFailed",
            {},
            { default: "This block could not be duplicated. Please try again." }
          )
        );
        return;
      }
      const eng = engineRef.current || engine;
      if (!eng || isCanvasLockedRef.current) return;

      let newNode;
      withHistorySnapshot(() => {
        newNode = new TaskModel({
          color: node.color || "white",
          name: node.options?.name,
          details: node.options?.details,
          componentID: copyId,
          testId: uniqid.time(),
          taskType: node.options?.taskType,
          subtitle: node.options?.subtitle,
          askDataUsageQuestion: node.options?.askDataUsageQuestion,
        });
        const { x = 0, y = 0 } = node.getPosition?.() || {};
        newNode.setPosition(x + 40, y + 40);
        eng.getModel().addNode(newNode);
      });
      if (!newNode) return;
      forceUpdate();
      eng.repaintCanvas?.();
      await copyBlockDataSources(sourceBlockId, newNode.getID());
    } finally {
      duplicatingRef.current.delete(sourceBlockId);
    }
  };

  const addStudyTemplateToCanvas = ({ study: templateStudy }) => {
    if (isCanvasLocked) {
      alert(t("engine.studyLocked", {}, { default: "The study has been locked" }));
      return null;
    }

    const { diagram } = templateStudy || {};
    if (!diagram) {
      alert(
        t("version.missingDiagram", {}, {
          default: "This version has no saved diagram to load.",
        })
      );
      return null;
    }

    let parsed;
    try {
      parsed = typeof diagram === "string" ? JSON.parse(diagram) : diagram;
    } catch (e) {
      alert(
        t("version.invalidDiagram", {}, {
          default: "This version's diagram could not be loaded.",
        })
      );
      return null;
    }

    // this canvas has no conditional branching block (Router.js opens such
    // studies on the React Flow canvas)
    if (hasRuleBlocks(parsed)) {
      alert(
        t("engine.ruleBlocksNeedFlow", {}, {
          default:
            "This uses conditional branching, which this canvas cannot show. Open the study on the default canvas (without ?canvas=storm) to load it.",
        })
      );
      return null;
    }

    withHistorySnapshot(() => {
      const model = new DiagramModel();
      model.deserializeModel(parsed, engine);
      replaceModel(model);
    });

    return saveDiagramState();
  };

  const addComment = () => {
    if (isCanvasLocked)
      return alert(t("engine.studyLocked", "The study has been locked"));
    withHistorySnapshot(() => {
      const note = new CommentModel({
        author: user?.username,
        time: Date.now(),
        content: "",
      });
      const event = {
        clientX: getRandomIntInclusive(300, 500),
        clientY: getRandomIntInclusive(300, 500),
      };
      const point = engine.getRelativeMousePoint(event);
      note.setPosition(point);
      engine.getModel().addNode(note);
      forceUpdate();
    });
  };

  const addAnchor = () => {
    if (isCanvasLocked)
      return alert(t("engine.studyLocked", "The study has been locked"));
    withHistorySnapshot(() => {
      const anchor = new AnchorModel({});
      const event = {
        clientX: getRandomIntInclusive(300, 500),
        clientY: getRandomIntInclusive(300, 500),
      };
      const point = engine.getRelativeMousePoint(event);
      anchor.setPosition(point);
      engine.getModel().addNode(anchor);
      forceUpdate();
    });
  };

  const addDesignToCanvas = ({ name, details, conditions }) => {
    if (isCanvasLocked)
      return alert(t("engine.studyLocked", "The study has been locked"));
    let newNode;
    withHistorySnapshot(() => {
      newNode = new DesignModel({
        name,
        details,
        conditions,
      });
      const event = {
        clientX: getRandomIntInclusive(300, 500),
        clientY: getRandomIntInclusive(300, 500),
      };
      const point = engine.getRelativeMousePoint(event);
      newNode.setPosition(point);
      engine.getModel().addNode(newNode);
      forceUpdate();
    });
    openNodeSettings(newNode);
  };

  const onBeforeCanvasMutation = () => {
    pushUndoFromCurrent();
    skipHistoryRef.current = true;
  };

  const onAfterCanvasMutation = () => {
    captureBaseline(getActiveModel());
    skipHistoryRef.current = false;
    markStudyChanged();
    forceUpdate();
  };

  const onModelReplaced = (model) => {
    replaceModel(model);
    skipHistoryRef.current = false;
    markStudyChanged();
  };

  const addFunctions = {
    addComponentToCanvas,
    duplicateNode,
    giveNodeOwnTask,
    onTaskNodeAdded,
    openNodeSettings,
    addStudyTemplateToCanvas,
    addComment,
    addAnchor,
    addDesignToCanvas,
    getDiagramState: saveDiagramState,
    shorten,
  };

  // STUDY FLOW FUNCTIONS
  const findChildrenNodes = ({ node }) => {
    let children = [];
    if (node?.options?.type === "design") {
      const ports = Object.values(node?.ports).filter(
        (port) => port?.options?.type === "outCustomPort"
      );
      if (ports.length) {
        children = ports
          .map((port) =>
            Object.values(port?.links).map((link) => link?.targetPort?.parent)
          )
          .flat();
      }
    } else {
      if (
        node?.ports?.out?.links &&
        Object.values(node?.ports?.out?.links).length
      ) {
        children = Object.values(node?.ports?.out?.links).map(
          (link) => link?.targetPort?.parent
        );
      }
    }
    return children;
  };

  const findNodes = ({ currentNode, flow, position, path }) => {
    if (!currentNode) return;
    const nodeId = currentNode?.options?.id;
    // Stop if this node is already on the current path (cycle); allow diamonds.
    if (nodeId && path?.has(nodeId)) return;
    const nextPath = new Set(path);
    if (nodeId) nextPath.add(nodeId);

    // redefine what is the flow based on the type of the current node
    let currentFlow;
    if (currentNode?.options?.type === "design") {
      const ports = Object.values(currentNode?.ports).filter(
        (port) => port?.options?.type === "outCustomPort"
      );
      flow.push({
        ...currentNode?.options,
        position: position,
        conditions: ports.map((port) => ({
          name: port?.options?.name,
          label: port?.options?.label,
          assignmentType: port?.options?.assignmentType,
          probability: port?.options?.probability,
          rule: port?.options?.rule,
          flow: [],
        })),
      });
      const children = findChildrenNodes({ node: currentNode }) || [];
      children.forEach((child, num) => {
        // get the last pushed object with the corresponding flow
        currentFlow = flow[flow.length - 1].conditions[num].flow;
        findNodes({
          currentNode: child,
          flow: currentFlow,
          position: position + 1,
          path: nextPath,
        });
      });
    } else {
      // task node
      flow.push({ ...currentNode?.options, position: position });
      currentFlow = flow;
      // find children of the current node
      const children = findChildrenNodes({ node: currentNode }) || [];
      // for each of the children, repeat finding nodes
      children.forEach((child) => {
        findNodes({
          currentNode: child,
          flow: currentFlow,
          position: position + 1,
          path: nextPath,
        });
      });
    }
  };

  const createStudyFlow = () => {
    const model = engine?.model;
    const allNodes = model.getNodes() || [];
    const startingNode = allNodes.filter(
      (node) => node?.options?.type === "my-anchor"
    )[0];
    const flow = [];
    // find all nodes and append them to the flow
    findNodes({
      currentNode: startingNode,
      flow,
      position: 0,
      path: new Set(),
    });
    return flow;
  };

  saveDesignRef.current = async ({ createVersion = false } = {}) => {
    const { flow, diagram } = saveDiagramState();
    // saveStudy creates the study when it does not exist yet, and stores the
    // design as a new version when createVersion is set and it differs from
    // the most recent one
    return saveStudy({
      flow,
      diagram,
      descriptionInProposalCardId: study?.descriptionInProposalCardId,
      tags: study?.tags?.map((tag) => ({ id: tag?.id })) || [],
      createVersion,
    });
  };

  useEffect(() => {
    if (!versionNotice) return undefined;
    const timeout = setTimeout(() => setVersionNotice(null), 4000);
    return () => clearTimeout(timeout);
  }, [versionNotice]);

  // The Save button: stores the design as a new version, or creates the study
  // when it does not exist yet
  const saveVersion = async () => {
    const model = engine?.model;

    // CLEANUP: Remove any dangling/loose links before saving
    const linksToRemove = [];
    model.getLinks().forEach((link) => {
      if (!link.getSourcePort() || !link.getTargetPort()) {
        linksToRemove.push(link);
      }
    });
    skipHistoryRef.current = true;
    linksToRemove.forEach((link) => {
      link.remove();
    });
    skipHistoryRef.current = false;

    if (linksToRemove.length > 0) {
      // Detect Safari for conditional message
      const isSafariBrowser = /^((?!chrome|android).)*safari/i.test(
        navigator.userAgent
      );

      const safariNote = isSafariBrowser
        ? `\nNote for Safari users: The orange highlight border may not appear during dragging (a known browser limitation). Instead, drop the link directly on the top line (input area) of the next block.`
        : "";
      // Notify the user clearly
      alert(
        t(
          `We found ${linksToRemove.length} incomplete link${
            linksToRemove.length > 1 ? "s" : ""
          } (not connected on both ends) and removed ${
            linksToRemove.length > 1 ? "them" : "it"
          } automatically to keep your study valid.\n\n` +
            `How to create a correct connection between blocks:\n` +
            `1. Click and drag from the output port (small circle at the bottom of the starting block).\n` +
            `2. Move the link toward the next block – it should show a highlighted orange border when you're over a valid drop spot${
              isSafariBrowser ? " (or aim for the top line in Safari)" : ""
            }.\n` +
            `3. Release the mouse/button on the highlighted block (or top line in Safari).\n` +
            `4. Confirm success: A clear arrow should appear at the end of the link, pointing into the next block.\n\n` +
            `This arrow shows the direction of your study flow (from one block to the next).${safariNote}\n\n` +
            `Your study is now cleaned up and saved successfully!`,
          { count: linksToRemove.length }
        )
      );
      engine.repaintCanvas();
    }

    autoSave.cancel();
    let result;
    try {
      result = await saveNow({ createVersion: true, force: true });
    } catch (error) {
      alert(
        t(
          "engine.saveFailed",
          { message: error?.message || "" },
          {
            default:
              "The study could not be saved: {{message}}. Please check your connection and try again.",
          }
        )
      );
      return;
    }
    if (isAutoSaveEnabled) {
      setVersionNotice(result?.versionCreated ? "saved" : "unchanged");
    }
    clearUndo();
  };

  const handleStudyChange = (props) => {
    markStudyChanged();
    handleChange(props);
  };

  const handleStudyMultipleUpdate = (props) => {
    markStudyChanged();
    handleMultipleUpdate(props);
  };

  const canvas = createStormCanvas({
    engine,
    onBeforeCanvasMutation,
    onAfterCanvasMutation,
  });

  const renderCanvas = ({
    openComponentModal,
    openDesignSettings,
    openStudyPreview,
  }) => (
    <Widget
      engine={engine}
      studyId={study?.id}
      openComponentModal={openComponentModal}
      openDesignSettings={openDesignSettings}
      openStudyPreview={openStudyPreview}
      onBeforeCanvasMutation={onBeforeCanvasMutation}
      onAfterCanvasMutation={onAfterCanvasMutation}
      onModelReplaced={onModelReplaced}
      onTaskNodeAdded={addFunctions.onTaskNodeAdded}
      onDuplicateNode={addFunctions.duplicateNode}
      onDesignNodeAdded={addFunctions.openNodeSettings}
    />
  );

  return (
    <>
      <Navigation
        proposalId={query?.selector}
        query={query}
        user={user}
        tab={tab}
        saveBtnName={
          isAutoSaveEnabled
            ? t("engine.saveVersion", {}, { default: "Save version" })
            : t("engine.save", "Save")
        }
        saveBtnFunction={saveVersion}
        // auto-saved changes only need a warning when saving them failed
        hasStudyChanged={
          isAutoSaveEnabled ? saveState === "error" : hasStudyChanged
        }
        saveStatus={
          isAutoSaveEnabled
            ? {
                state: saveState,
                errorMessage: saveError?.message,
                lastSavedAt: study?.updatedAt,
                versionNotice,
                onRetry: retrySave,
              }
            : undefined
        }
        isCanvasLocked={isCanvasLocked}
      />
      <Builder
        query={query}
        user={user}
        project={project}
        study={study}
        handleChange={handleStudyChange}
        handleMultipleUpdate={handleStudyMultipleUpdate}
        canvas={canvas}
        renderCanvas={renderCanvas}
        addFunctions={addFunctions}
        markStudyChanged={markStudyChanged}
        isCanvasLocked={isCanvasLocked}
        canUndo={canUndo}
        undoCanvas={undoCanvas}
      />
      <CycleLinkPreventedModal
        open={cycleWarningOpen}
        onClose={() => setCycleWarningOpen(false)}
      />
      <VersionChoiceModal choice={versionChoice} onChoose={chooseVersion} />
    </>
  );
}
