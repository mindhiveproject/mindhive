"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useMutation, useQuery } from "@apollo/client";

import { STUDY_DATA_SOURCES } from "../../../Queries/DataSourceBlock";
import { SAVE_STUDY_DATA_SOURCE_RECORD } from "../../../Mutations/DataSourceBlock";
import AggregateRecorder from "../../../../lib/yqAggregateRecorder";
import useSourceRuntime from "./useSourceRuntime";
import { blockInputs, useDescribedBlocks } from "../../../../lib/yqOutputs";
import ConnectScreen from "./ConnectScreen";
import StatusBar from "./StatusBar";
import PreviewPanel from "./PreviewPanel";

/**
 * Lets a descendant that is about to navigate away (the post-task prompt,
 * which reloads the page to reach the next task) await the participant's
 * aggregates being written first. Null outside a study run.
 */
export const DataSourceFlushContext = createContext(null);

/**
 * The study's live data sources, for a task that reads them (a p5 visual
 * mapping its parameters onto a device) or marks events on them: the active
 * rows, their runtime apis by row id, and `mark(label, time)`, which passes an
 * event to every connected marker input so it is recorded on the devices'
 * clock. Null outside a study run.
 */
export const StudySourcesContext = createContext(null);

function isActiveForStep(scope, stepId) {
  if (!scope || scope === "study") return true;
  if (Array.isArray(scope?.steps)) return scope.steps.includes(stepId);
  return true;
}

// A source only shows a live view of its own signal to the participant when
// its builder settings explicitly turn that on — off by default, since most
// data sources exist to measure something the participant isn't meant to see
// mid-task.
function canViewSignal(row) {
  return row?.settings?.viewSignal === true;
}

// Runs one linked data source's live pipeline and reports its status up to
// the orchestrator below — a bare controller component rather than a hook
// called in a loop, so the number of linked sources can change safely.
// Exported for the visual builder and viewer, which run their linked sources
// the same way.
export function SourceRuntime({ row, onStatus }) {
  const api = useSourceRuntime(row);
  const statusSignature = JSON.stringify(api.inputStatus);

  useEffect(() => {
    onStatus(row.id, api);
    // `api`'s functions are stable (useCallback); only report up again when
    // the connection state actually changed, or the pipeline booted and `points`
    // came in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.id, statusSignature, api.streaming, api.requiredConnected, api.points]);

  return null;
}

// The window is split between the status bar and the study under it, so the
// page itself never scrolls. The study scrolls inside its own pane, and tells
// anything that sizes itself to the window (a task frame, a lab.js page) to
// size to the pane instead through --MH-Run-Height.
const RUN_STYLE = {
  display: "flex",
  flexDirection: "column",
  height: "100vh",
};

const RUN_CONTENT_STYLE = {
  position: "relative",
  flex: "1 1 0%",
  minHeight: 0,
  overflowY: "auto",
  "--MH-Run-Height": "100%",
};

function defaultLeave(study, user) {
  window.location.href =
    user?.type === "GUEST" ? "/" : `/dashboard/discover/studies?name=${study?.slug}`;
}

/**
 * Wraps the study runtime with its linked data sources: a one-time connect
 * gate before the study can begin (if any source has inputs left to connect),
 * a persistent status bar once past it, and the shared data preview panel
 * either can open. Renders `children` directly when the study has no data
 * sources active for the current step.
 *
 * Once the gate is passed this also owns the AggregateRecorder for the whole
 * participation: it reuses the same receivers the connect UI already opened
 * (no reconnecting hardware), honors each source's "Record participant data"
 * and excluded-channel settings, and saves the recorder's running snapshot
 * to the server on every step close plus once more when this component
 * unmounts (the participant finishes or leaves). Manager.js keeps a single
 * instance of this component mounted for the whole run — from the first task
 * through the post-study prompt — specifically so this doesn't tear down and
 * reconnect devices partway through.
 */
export default function StudyDataSourcesRuntime({ study, user, currentStepId, children }) {
  const { data, loading } = useQuery(STUDY_DATA_SOURCES, {
    variables: { studyId: study?.id },
    skip: !study?.id,
  });

  const activeRows = useMemo(
    () => (data?.studyDataSources || []).filter((row) => isActiveForStep(row.scope, currentStepId)),
    [data, currentStepId]
  );

  useDescribedBlocks(activeRows.map((row) => row.block));

  const [apis, setApis] = useState({});
  const onStatus = useCallback((rowId, api) => {
    setApis((prev) => ({ ...prev, [rowId]: api }));
  }, []);

  const [gatePassed, setGatePassed] = useState(false);
  const [previewRowId, setPreviewRowId] = useState(null);

  const studySources = useMemo(
    () => ({
      rows: activeRows,
      apis,
      mark: (label, timestamp) => {
        activeRows.forEach((row) => {
          blockInputs(row.block).forEach((input) => {
            if (input.device !== "marker") return;
            apis[row.id]?.getReceiver(input.id)?.mark(label, { timestamp });
          });
        });
      },
    }),
    [activeRows, apis]
  );

  const recorderRef = useRef(null);
  if (!recorderRef.current) recorderRef.current = new AggregateRecorder();

  const [saveRecord] = useMutation(SAVE_STUDY_DATA_SOURCE_RECORD);
  const guestPublicId = user?.type === "GUEST" ? user?.publicId : undefined;

  const saveSnapshot = useCallback(
    (snapshot, { keepalive = false } = {}) => {
      if (!study?.id || !snapshot) return Promise.resolve();
      if (!snapshot.steps?.length && !snapshot.session?.length) {
        return Promise.resolve();
      }
      return saveRecord({
        variables: {
          studyId: study.id,
          guestPublicId,
          steps: snapshot.steps,
          session: snapshot.session,
        },
        // A save fired while the page is being torn down is cancelled with the
        // document unless it's allowed to outlive it.
        ...(keepalive ? { context: { fetchOptions: { keepalive: true } } } : {}),
      }).catch((err) => {
        // Best-effort: a dropped save shouldn't block the participant, and
        // the next step close (or the final flush) tries again with the
        // full running snapshot, not just the delta.
        console.error("Could not save data source aggregates", err);
      });
    },
    [saveRecord, study?.id, guestPublicId]
  );

  // Starts recording exactly once, right after every required input is
  // connected — reusing the receivers the connect screen already opened.
  useEffect(() => {
    if (!gatePassed || recorderRef.current.running) return;
    const receivers = {};
    activeRows.forEach((row) => {
      const rowReceivers = {};
      blockInputs(row.block).forEach((input) => {
        const receiver = apis[row.id]?.getReceiver(input.id);
        if (receiver) rowReceivers[input.id] = receiver;
      });
      receivers[row.id] = rowReceivers;
    });
    recorderRef.current.start(activeRows, receivers, currentStepId ?? null);
    // Deliberately only re-runs when the gate itself changes — activeRows
    // and apis are read at that moment, not tracked afterward.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gatePassed]);

  // An optional input can be connected after the gate; hand its receiver to
  // the already-running recorder as soon as that happens.
  const connectedSignature = JSON.stringify(
    activeRows.map((row) => [
      row.id,
      Object.entries(apis[row.id]?.inputStatus || {})
        .filter(([, status]) => status?.status === "connected")
        .map(([inputId]) => inputId),
    ])
  );
  useEffect(() => {
    if (!gatePassed) return;
    activeRows.forEach((row) => {
      blockInputs(row.block).forEach((input) => {
        if (apis[row.id]?.inputStatus[input.id]?.status !== "connected") return;
        const receiver = apis[row.id]?.getReceiver(input.id);
        if (receiver) recorderRef.current.attachReceiver(row.id, input.id, receiver);
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gatePassed, connectedSignature]);

  // Moves the recorder to the current step whenever it changes, saving the
  // step that just closed so a participant who drops off mid-study still
  // has everything collected up to their last completed step.
  useEffect(() => {
    if (!gatePassed || !recorderRef.current.running) return;
    recorderRef.current.setStep(currentStepId ?? null);
    saveSnapshot(recorderRef.current.snapshot());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gatePassed, currentStepId]);

  // Set once the participant is leaving the study: unmounts every
  // SourceRuntime, whose cleanup closes the devices, camera and pipelines, so
  // they stop competing with the exit for the main thread.
  const [released, setReleased] = useState(false);

  // Closes the recorder and resolves once its aggregates have been stored.
  // Idempotent — `stop()` clears `running`, so whichever exit path reaches it
  // first wins and the others become no-ops. `release: true` also shuts the
  // live sources down; the recorder is stopped synchronously first, so this
  // doesn't wait on the save.
  const flush = useCallback(
    (options) => {
      const saved = recorderRef.current.running
        ? saveSnapshot(recorderRef.current.stop(), options)
        : Promise.resolve();
      if (options?.release) setReleased(true);
      return saved;
    },
    [saveSnapshot]
  );

  // Backstop for the exits that can't await `flush`: a closed tab, a
  // back-navigation, or any reload that doesn't go through the prompt. React
  // cleanup doesn't run on page unload, so this can't fold into the unmount
  // effect below — without it a task's last window dies with the document.
  useEffect(() => {
    const flushOnHide = () => flush({ keepalive: true });
    window.addEventListener("pagehide", flushOnHide);
    return () => window.removeEventListener("pagehide", flushOnHide);
  }, [flush]);

  // Final flush on unmount — the participant finished the study or left it.
  useEffect(() => {
    return () => {
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Until the linked sources are known, whether the connect gate will replace
  // `children` is unknown too. Rendering them now would mount the task, which
  // starts a run (and creates its Dataset), only for the gate to unmount it
  // straight away — leaving an empty Dataset behind for every participation.
  if (loading && !data) return null;

  if (!activeRows.length) {
    return (
      <DataSourceFlushContext.Provider value={flush}>
        <StudySourcesContext.Provider value={studySources}>
          {children}
        </StudySourcesContext.Provider>
      </DataSourceFlushContext.Provider>
    );
  }

  const allRequiredConnected = activeRows.every((row) => apis[row.id]?.requiredConnected);
  const previewRow = activeRows.find((row) => row.id === previewRowId);

  const togglePreview = (rowId) => {
    const row = activeRows.find((r) => r.id === rowId);
    if (!canViewSignal(row)) return;
    setPreviewRowId((current) => (current === rowId ? null : rowId));
  };

  return (
    <DataSourceFlushContext.Provider value={flush}>
      <StudySourcesContext.Provider value={studySources}>
        {!released &&
          activeRows.map((row) => (
            <SourceRuntime key={row.id} row={row} onStatus={onStatus} />
          ))}

        {!gatePassed ? (
          <ConnectScreen
            study={study}
            rows={activeRows}
            apis={apis}
            allRequiredConnected={allRequiredConnected}
            onContinue={() => setGatePassed(true)}
            onPreview={togglePreview}
            onLeave={() => defaultLeave(study, user)}
          />
        ) : released ? (
          children
        ) : (
          <div style={RUN_STYLE}>
            <StatusBar
              study={study}
              rows={activeRows}
              apis={apis}
              activeRowId={previewRowId}
              onOpenPreview={togglePreview}
            />
            <div style={RUN_CONTENT_STYLE}>{children}</div>
          </div>
        )}

        {!released && previewRow && apis[previewRow.id] && canViewSignal(previewRow) && (
          <PreviewPanel row={previewRow} api={apis[previewRow.id]} onClose={() => setPreviewRowId(null)} />
        )}
      </StudySourcesContext.Provider>
    </DataSourceFlushContext.Provider>
  );
}
