import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client";

import TaskRun from "../../Tasks/Run/Main";
import Prompt from "./Prompt/Main";
import StudyDataSourcesRuntime from "./DataSources/Main";

import { UPDATE_USER_STUDY_INFO } from "../../Mutations/User";
import { UPDATE_GUEST_STUDY_INFO } from "../../Mutations/Guest";
import { RECORD_STUDY_CONDITIONS } from "../../Mutations/Study";

import { CURRENT_USER_QUERY } from "../../Queries/User";
import { GET_GUEST } from "../../Queries/Guest";
import { STUDY_COMPONENTS } from "../../Queries/Study";
import { selectCondition as selectStudyCondition } from "../../../lib/studyConditions";
import { routingValuesFor } from "../../../lib/studyRules";
import { getNextSteps, reachesTask } from "../../../lib/studyPath";

export default function Manager({
  user,
  study,
  task,
  version,
  studiesInfo,
  info,
}) {
  // get the latest state of components (participants' conditions) with a query
  const { data: studyComponentsData } = useQuery(STUDY_COMPONENTS, {
    variables: { studyId: study?.id },
  });
  const components = { ...studyComponentsData?.study?.components };

  const { path } = info;
  // null until the step is resolved below: the task must not mount (and start
  // a run) with a step-less, version-less first render.
  const [currentStep, setCurrentStep] = useState(null);

  // find out the current step
  useEffect(() => {
    async function findCurrentStep() {
      if (task && version) {
        let step = {};
        const steps =
          path.filter(
            (step) => step?.componentID === task && step?.testId === version
          ) || [];
        if (steps.length) {
          step = steps[0];
        }
        setCurrentStep(step);
      } else {
        setCurrentStep(path[path.length - 1] ?? {});
      }
    }
    if (info) {
      findCurrentStep();
    }
  }, [info]);

  const [page, setPage] = useState("test"); // two pages: test and post
  const [runToken, setRunToken] = useState(undefined);
  const [nextStep, setNextStep] = useState(undefined); // next task for participant

  const [updateUserStudyInfo] = useMutation(UPDATE_USER_STUDY_INFO, {
    variables: { id: user?.id },
    refetchQueries: [{ query: CURRENT_USER_QUERY }],
  });

  const [updateGuestStudyInfo] = useMutation(UPDATE_GUEST_STUDY_INFO, {
    variables: { publicId: user?.publicId },
    refetchQueries: [
      { query: GET_GUEST, variables: { publicId: user?.publicId } },
    ],
  });

  const [recordStudyConditions] = useMutation(RECORD_STUDY_CONDITIONS, {
    refetchQueries: [
      { query: STUDY_COMPONENTS, variables: { studyId: study?.id } },
    ],
  });

  const closePrompt = () => {
    setPage(undefined);
  };

  const selectCondition = ({ conditions }) =>
    selectStudyCondition({ conditions, components });

  // the steps after the task that just finished, walking the path that
  // already holds its answers (conditional branching may test them)
  const findNextSteps = (updatedPath) =>
    getNextSteps({
      flow: study?.flow,
      path: updatedPath,
      selectCondition,
    });

  const onTaskFinish = async ({
    runToken: completedRunToken,
    currentStep,
    isTaskRetaken,
    aggregated,
  }) => {
    // the answers of this task that conditional branching rules test; kept
    // on its step (nothing else of the answers is). A retake keeps the
    // answers, and so the branch, of the first run.
    const routingValues = isTaskRetaken
      ? null
      : routingValuesFor({
          flow: study?.flow,
          blockId: currentStep?.id,
          aggregated,
        });
    let updatedPath = path.map((step) => {
      if (step?.id === currentStep?.id) {
        if (isTaskRetaken) {
          return {
            ...step,
            timestampsRetakeFinished: step?.timestampsRetakeFinished?.length
              ? step?.timestampsRetakeFinished.concat(Date.now())
              : [Date.now()],
          };
        } else {
          return {
            ...step,
            finished: true,
            timestampFinished: Date.now(),
            ...(routingValues ? { routingValues } : {}),
          };
        }
      } else {
        return step;
      }
    });

    // if the task is not retaken, try to find next steps
    if (!isTaskRetaken) {
      // find the next task
      const nextSteps = findNextSteps(updatedPath);
      // the condition and branch steps on the way are kept even when they
      // lead to no task (a branch without blocks ends the study)
      updatedPath = updatedPath.concat(nextSteps);
      // update the path with the information about the next task
      if (reachesTask(nextSteps)) {
        setNextStep(nextSteps[nextSteps.length - 1]);
      } else {
        setNextStep(undefined);
        updatedPath = updatedPath.concat({ type: "end" });
        // update the study information with the condition name(s) that was used for this participant
        // counted by condition name (label for paths recorded without one);
        // conditional branching ("routing" steps) is never counted
        const takenConditions = updatedPath
          .filter((stage) => stage?.type === "branching")
          .map((stage) => stage?.conditionName || stage?.conditionLabel);
        if (takenConditions?.length) {
          // the server increments the counters (refetched for the next run)
          await recordStudyConditions({
            variables: {
              studyId: study?.id,
              conditionLabels: takenConditions.filter(Boolean),
            },
          });
        }
      }
    }

    // update user information
    const updatedStudiesInfo = {
      ...studiesInfo,
      [study?.id]: {
        ...studiesInfo[study?.id],
        info: { path: updatedPath },
      },
    };
    if (user.type === "GUEST") {
      await updateGuestStudyInfo({
        variables: { studiesInfo: updatedStudiesInfo },
      });
    } else {
      await updateUserStudyInfo({
        variables: { studiesInfo: updatedStudiesInfo },
      });
    }

    if (task) {
      // if a task was retaken, redirect to the main study page without prompt after the task
      const redirectPage =
        user.type === "GUEST"
          ? `/studies/${study?.slug}?guest=${user?.publicId}`
          : `/dashboard/discover/studies?name=${study?.slug}`;
      window.location = redirectPage;
    } else {
      setPage("post");
      setRunToken(completedRunToken);
    }
  };

  // One StudyDataSourcesRuntime wraps the whole participation rather than
  // being remounted per page: it owns live device connections and the
  // aggregate recorder, both of which need to survive the test -> post
  // transition, not reconnect/restart at the worst possible moment.
  if (
    currentStep &&
    ((page === "test" && (task || currentStep?.componentID)) ||
      page === "post")
  ) {
    return (
      <StudyDataSourcesRuntime study={study} user={user} currentStepId={currentStep?.id}>
        {page === "test" ? (
          <TaskRun
            user={user}
            study={study}
            id={task || currentStep?.componentID}
            testVersion={version || currentStep?.testId}
            currentStep={currentStep}
            isTaskRetaken={task && version}
            onFinish={onTaskFinish}
            isSavingData
          />
        ) : (
          <Prompt
            user={user}
            study={study}
            studiesInfo={studiesInfo}
            currentStep={currentStep}
            nextStep={nextStep}
            closePrompt={closePrompt}
            runToken={runToken}
          />
        )}
      </StudyDataSourcesRuntime>
    );
  }
}
