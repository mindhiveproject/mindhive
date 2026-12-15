import { useState } from "react";
import { useMutation } from "@apollo/client";

import { SET_DASHBOARD_CLASS } from "../../../Mutations/DashboardOverview";
import { UPDATE_PROJECT_BOARD } from "../../../Mutations/Proposal";
import { boardRuleMessage } from "../../../../lib/mainProject";

/**
 * A question the overview asks so that a student's view follows one class
 * and one project: which class they work in now (saved on their profile), or
 * which project is their main one in the class (ProposalBoard.isMain, which
 * their teacher sees too). Shown in place of the next step.
 */
export default function Choice({ need, text, onDone, onCancel }) {
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState("");
  const [setClass] = useMutation(SET_DASHBOARD_CLASS);
  const [updateBoard] = useMutation(UPDATE_PROJECT_BOARD);
  const { title, meta, reason } = text.describeNeed(need);

  async function choose(option) {
    setBusy(option.id);
    setProblem("");
    try {
      if (need.kind === "chooseClass") {
        await setClass({ variables: { classId: option.id } });
      } else if (need.choice === "severalMain") {
        // Keep this one: the student's other main projects here stop being main.
        for (const other of need.options) {
          if (other.id !== option.id) {
            // One at a time: each is a separate board, checked on its own.
            // eslint-disable-next-line no-await-in-loop
            await updateBoard({ variables: { id: other.id, input: { isMain: false } } });
          }
        }
      } else {
        // The server swaps out the student's other main project in the class,
        // or refuses when it is shared with someone else (lib/mainProject.js).
        await updateBoard({ variables: { id: option.id, input: { isMain: true } } });
      }
      await onDone();
    } catch (error) {
      setProblem(boardRuleMessage(error) || text.tx("choice.failed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="overviewNextStep overviewChoice" aria-labelledby="overview-choice">
      <div className="overviewNextStepText">
        <span className="overviewKicker">{text.tx("nextStep")}</span>
        <h2 id="overview-choice" className="overviewNextStepTitle">
          {title}
        </h2>
        {meta && <p className="overviewNextStepMeta">{meta}</p>}
        {reason && <p className="overviewNextStepReason">{reason}</p>}
        <div className="overviewChoiceOptions" role="group" aria-labelledby="overview-choice">
          {(need.options || []).map((option) => (
            <button
              type="button"
              key={option.id}
              className="overviewChoiceOption"
              disabled={!!busy}
              aria-busy={busy === option.id}
              onClick={() => choose(option)}
            >
              {option.title || option.code}
            </button>
          ))}
          {onCancel && (
            <button
              type="button"
              className="overviewChoiceCancel"
              disabled={!!busy}
              onClick={onCancel}
            >
              {text.tx("studentClass.cancel")}
            </button>
          )}
        </div>
        {problem && (
          <p className="overviewChoiceProblem" role="alert">
            {problem}
          </p>
        )}
      </div>
    </section>
  );
}
