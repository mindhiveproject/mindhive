import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import useTranslation from 'next-translate/useTranslation';
import Button from '../../DesignSystem/Button';
import { StudySourcesContext } from '../../Studies/Run/DataSources/Main';
import RuntimeFrame from './RuntimeFrame';
import { createRunBuffer } from './runBuffer';
import { createRuntimeSaveClient } from './runtimeSaveClient';

// Same as the Lab.js runner: how long the participant waits for the final
// save before the study moves on regardless.
const SAVE_TIMEOUT = 15000;

// The window, unless a host (the study's data-source bar) says how much of it
// is left.
const FRAME_BOX = {
  position: 'relative',
  width: '100%',
  height: 'var(--MH-Run-Height, 100vh)',
};

// Sits beside the help button that floats in the window's bottom-right corner
// (HelpButton: 40px, 20px from the edges) as one row with it: the same
// baseline, 8px apart.
const CONTINUE_STYLE = { position: 'absolute', right: 68, bottom: 20 };

const NOTICE_STYLE = {
  position: 'absolute',
  top: 16,
  left: 16,
  right: 16,
  maxWidth: 480,
};

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parameter values by name from a Template.parameters-format list. */
export function parameterValues(list) {
  return (list || []).reduce((values, parameter) => {
    if (parameter?.name) values[parameter.name] = parameter.value;
    return values;
  }, {});
}

/**
 * Runs one framed task (jsPsych or p5) as a study step: results travel over
 * the mindhive-runtime/2 bridge into a run buffer, and the study moves on
 * once the full result is saved, or the save times out, as for Lab.js. A
 * crash ends the run with FAILURE and offers Continue.
 *
 * Every marker is also passed to the study's marker stream, if it has one,
 * so it lands on the same clock as the devices recording next to it.
 *
 * @param {"JSPSYCH" | "P5"} runtime
 * @param {(nonce: string) => string} buildSrc - The task document's URL; a
 *   stable function, since a new identity rebuilds the frame.
 * @param {string} sandbox - Never with `allow-same-origin`.
 * @param {object} params - Parameter values sent in `init`.
 * @param {string} title - Accessible name of the frame.
 * @param {object} [runContext] - From startRun; required when saving.
 * @param {boolean} [isSavingData] - False in preview: nothing is sent (D12).
 * @param {object} [bus] - Live parameter values (see RuntimeFrame).
 * @param {Array} [sources] - Device state for the frame (see RuntimeFrame).
 * @param {(parameters: object) => void} [onDeclare]
 * @param {boolean} [canContinue] - Offer a Continue button that finishes the
 *   run, for a task that has no end of its own.
 * @param {React.ReactNode} [notice] - Shown over the top of the frame.
 */
export default function RuntimeTaskShell({
  runtime,
  buildSrc,
  sandbox,
  params,
  title,
  runContext,
  isSavingData,
  onFinish,
  currentStep,
  isTaskRetaken,
  bus,
  sources,
  onDeclare,
  canContinue = false,
  notice,
}) {
  const { t } = useTranslation('common');
  const studySources = useContext(StudySourcesContext);
  const [state, setState] = useState('running');
  const doneRef = useRef(false);
  const finishRef = useRef(null);
  finishRef.current = { onFinish, currentStep, isTaskRetaken };
  const runToken = isSavingData ? runContext?.runToken : null;

  const { client, buffer } = useMemo(() => {
    if (!runToken) {
      return {
        client: null,
        buffer: createRunBuffer({ save: async () => {} }),
      };
    }
    const saveClient = createRuntimeSaveClient({ runToken });
    return {
      client: saveClient,
      buffer: createRunBuffer({
        save: saveClient.save,
        beacon: saveClient.beacon,
      }),
    };
  }, [runToken]);

  useEffect(() => {
    const onPageHide = () => buffer.flushOnUnload();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      buffer.dispose();
    };
  }, [buffer]);

  // `aggregated` is the run's summary, which conditional branching may test
  const complete = useCallback(
    (aggregated) => {
      const {
        onFinish: finish,
        currentStep: step,
        isTaskRetaken: retaken,
      } = finishRef.current;
      finish?.({
        runToken,
        currentStep: step,
        isTaskRetaken: retaken,
        aggregated: aggregated || {},
      });
    },
    [runToken]
  );

  const handleFinish = useCallback(
    (result) => {
      if (doneRef.current) return;
      doneRef.current = true;
      setState('saving');
      const stored = runToken
        ? Promise.race([
            buffer.finish(result).catch(() => {}),
            wait(SAVE_TIMEOUT),
          ])
        : Promise.resolve();
      stored.then(() => {
        // A standalone preview has nowhere to go next.
        if (!finishRef.current.onFinish) setState('finished');
        complete(result?.aggregated);
      });
    },
    [buffer, complete, runToken]
  );

  const handleFailure = useCallback(
    ({ message }) => {
      if (doneRef.current) return;
      doneRef.current = true;
      buffer.dispose();
      // The run ends with FAILURE; a retake starts a new Dataset.
      client?.fail(message).catch(() => {});
      setState('failed');
    },
    [buffer, client]
  );

  if (state === 'failed') {
    return (
      <div role="alert" data-runtime-shell={runtime}>
        <p>
          {t(
            'runtime.taskFailed',
            {},
            {
              default:
                'This task stopped because of an error. Your earlier answers in this study are saved.',
            }
          )}
        </p>
        <button type="button" onClick={() => complete()}>
          {t('runtime.continue', {}, { default: 'Continue' })}
        </button>
      </div>
    );
  }

  if (state === 'finished') {
    return (
      <div role="status" data-runtime-shell={runtime}>
        <p>
          {t(
            'runtime.previewFinished',
            {},
            { default: 'The task has finished. Nothing was saved in preview.' }
          )}
        </p>
      </div>
    );
  }

  return (
    <div data-runtime-shell={runtime} style={FRAME_BOX}>
      <RuntimeFrame
        buildSrc={buildSrc}
        sandbox={sandbox}
        runtime={runtime}
        mode={runToken ? 'persist' : 'preview'}
        params={params}
        bus={bus}
        sources={sources}
        autoFocus
        title={title}
        onDeclare={onDeclare}
        onRows={(rows) => buffer.addRows(rows)}
        onMarker={(marker) => {
          buffer.addMarker(marker);
          studySources?.mark(marker.label, marker.time);
        }}
        onFinish={handleFinish}
        onFailure={handleFailure}
      />
      {notice && <div style={NOTICE_STYLE}>{notice}</div>}
      {canContinue && state === 'running' && (
        <Button
          variant="filled"
          style={CONTINUE_STYLE}
          onClick={() => handleFinish({ aggregated: {} })}
        >
          {t('runtime.continue', {}, { default: 'Continue' })}
        </Button>
      )}
      {state === 'saving' && (
        <p role="status">
          {t(
            'runtime.savingResults',
            {},
            { default: 'Saving your responses…' }
          )}
        </p>
      )}
    </div>
  );
}
