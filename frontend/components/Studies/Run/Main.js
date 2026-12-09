import Manager from "./Manager";

import { StyledStudyRun } from "../../styles/StyledStudyPage";
import { useState, useEffect } from "react";
import { selectCondition as selectStudyCondition } from "../../../lib/studyConditions";
import { stepsFrom, stepsAfterUpdate } from "../../../lib/studyPath";

// have one landing page to run the study
// the function should check what is the status of the user (new, ongoing)
// and assign correct task to show
export default function RunStudy({ user, study, task, version }) {
  const { flow } = study;

  // recorded number of participants in each condition
  const components = study?.components || {};

  const studiesInfo = user?.studiesInfo || {};

  const userInfo = studiesInfo[study?.id]?.info;

  const [info, setInfo] = useState(userInfo);

  // initiate a new path if there is no information about the user path
  useEffect(() => {
    async function initiateUserPath() {
      const nextStep = stepsFrom({ flow, selectCondition });
      if (nextStep) {
        // a condition or branch without blocks right at the start: the
        // study ends there
        const last = nextStep[nextStep.length - 1]?.type;
        const ended = last === "branching" || last === "routing";
        const updatedInfo = {
          ...info,
          path: ended ? nextStep.concat({ type: "end" }) : nextStep,
        };
        setInfo(updatedInfo);
      }
    }
    if (!info || info?.path.length === 0) {
      initiateUserPath();
    }
  }, [user, study]);

  const selectCondition = ({ conditions }) =>
    selectStudyCondition({ conditions, components });

  // if there there is a path already exists and the users does not repeat a task
  if (info && info?.path && !task) {
    const { path } = info;
    const nextTaskType = path[path?.length - 1]?.type;
    // if there is an update and a new task or between-subjects branching appeared after end
    // it should be added to the path
    if (nextTaskType === "end") {
      const nextSteps = stepsAfterUpdate({
        flow: study?.flow,
        path,
        selectCondition,
      });
      if (nextSteps.length) {
        const updatedInfo = {
          ...info,
          path: info.path.concat(nextSteps),
        };
        setInfo(updatedInfo);
      }
    }
  }

  return (
    <StyledStudyRun>
      {info && user && (
        <Manager
          user={user}
          study={study}
          task={task}
          version={version}
          studiesInfo={studiesInfo}
          info={info}
        />
      )}
    </StyledStudyRun>
  );
}
