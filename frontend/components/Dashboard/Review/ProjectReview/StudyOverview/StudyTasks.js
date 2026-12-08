import { useEffect, useState } from "react";
import TaskBlock from "./Blocks/TaskBlock";
import Tooltip from "../../../../DesignSystem/Tooltip";
import useTranslation from "next-translate/useTranslation";

import { StyledTasksPreview } from "../../../../styles/StyledStudyPage";

// A simulated path's identity and name. A path through a rule block also
// counts its branch, as two branches may hold the same tasks.
function keyOfPath(path) {
  return (path || [])
    .map((p) => (p?.type === "routing" ? `branch:${p?.branchName}` : p?.testId))
    .join("-");
}

function labelOfPath(path) {
  return (path || [])
    .filter((p) => p?.type === "branching" || p?.type === "routing")
    .map((p) =>
      p?.type === "routing" ? p?.branchLabel || p?.branchName : p?.conditionLabel
    )
    .join("-");
}

// The share of participants on a path through a rule block depends on their
// answers, so the preview's count does not estimate it.
function dependsOnAnswers(path) {
  return (path || []).some((p) => p?.type === "routing");
}

export default function StudyTasks({ study }) {
  const { t } = useTranslation("builder");
  const flow = study?.flow || {};

  const [paths, setPaths] = useState([]);

  const getRandomInt = (min, max) => {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min) + min); // The maximum is exclusive and the minimum is inclusive
  };

  const selectCondition = ({ conditions }) => {
    const probabilities = conditions
      .map((condition, num) =>
        Array.from(`${num}`.repeat(parseInt(condition?.probability)))
      )
      .flat();
    const rand = getRandomInt(0, probabilities.length);
    const conditionNumber = parseInt(probabilities[rand]);
    return {
      conditionName: conditions[conditionNumber]?.name,
      conditionLabel: conditions[conditionNumber]?.label,
    };
  };

  const getNextStep = ({ stages, currentFlow, currentPosition }) => {
    if (!currentFlow || currentFlow.length === 0) {
      return stages;
    }

    const currentStage = currentFlow[currentPosition];
    if (!currentStage) {
      return stages;
    }

    // registration
    if (currentStage?.type === "my-anchor") {
      stages.push({
        ...currentStage,
        type: "registration",
      });
      return getNextStep({
        stages,
        currentFlow,
        currentPosition: 1,
      });
    }

    // task
    if (currentStage?.type === "my-node") {
      stages.push({
        ...currentStage,
        type: "task",
      });
      return getNextStep({
        stages,
        currentFlow,
        currentPosition: currentPosition + 1,
      });
    }

    // between-subjects conditions block
    if (currentStage?.type === "design") {
      const { conditionName, conditionLabel } = selectCondition({
        conditions: currentStage?.conditions,
      });
      stages.push({
        ...currentStage,
        type: "branching",
        conditionName,
        conditionLabel,
      });
      const [branchedFlow] = currentStage?.conditions
        .filter((c) => c?.label === conditionLabel)
        .map((c) => c.flow);
      return getNextStep({
        stages,
        currentFlow: branchedFlow,
        currentPosition: 0,
      });
    }

    if (currentStage?.type === "rule") {
      // which branch a participant follows depends on their answers, which
      // the preview does not know: every branch is listed as its own path
      const branches = currentStage?.branches || [];
      const branch = branches[getRandomInt(0, branches.length)];
      stages.push({
        ...currentStage,
        branches: undefined,
        type: "routing",
        branchName: branch?.name,
        branchLabel: branch?.label,
      });
      return getNextStep({
        stages,
        currentFlow: branch?.flow,
        currentPosition: 0,
      });
    }
  };

  const findPath = () => {
    const path = getNextStep({
      stages: [],
      currentFlow: flow,
      currentPosition: 0,
    });
    return path;
  };

  // get the study task
  useEffect(() => {
    function findPossiblePaths() {
      let paths = {};
      // simulate for 100 times
      for (let i = 0; i < 100; i++) {
        let path = findPath();
        paths[keyOfPath(path)] = {
          frequency: paths[keyOfPath(path)]?.frequency + 1 || 1,
          path: path,
          label: labelOfPath(path),
        };
      }
      setPaths(paths);
    }
    if (study) {
      findPossiblePaths();
    }
  }, [study]);

  if (Object.values(paths).length === 0) {
    return <p>{t("selector.studyDesign.noTasksFound")}</p>;
  }

  return (
    <StyledTasksPreview>
      <div className="studyTasksPreview">
        {Object.values(paths).map(({ frequency, path, label }) => (
          <div className="condition">
            {path?.filter((block) => block?.type === "task").length > 0 && (
              <div className="firstLine">
                <div>{label}</div>
                {dependsOnAnswers(path) ? (
                  <Tooltip
                    content={t("studyFlow.preview.dependsOnAnswersInfo", {}, {
                      default:
                        "This path goes through a conditional branch. Which branch a participant follows depends on their earlier answers, so the path has no fixed share of participants. The preview lists the branches it reached as separate paths.",
                    })}
                  >
                    <div>
                      {t("studyFlow.preview.dependsOnAnswers", {}, {
                        default: "Depends on answers",
                      })}
                    </div>
                  </Tooltip>
                ) : (
                  <Tooltip content={t("selector.studyDesign.conditionProbabilityInfo")}>
                    <div>{frequency}%</div>
                  </Tooltip>
                )}
              </div>
            )}

            <div className="taskBlocks">
              {path?.map((block) => {
                if (block?.type === "task") {
                  return <TaskBlock task={block} />;
                }
              })}
            </div>
          </div>
        ))}
      </div>
    </StyledTasksPreview>
  );
}
