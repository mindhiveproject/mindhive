import Link from "next/link";

import TaskCard from "./TaskCard";
import { useEffect, useState } from "react";
import useTranslation from "next-translate/useTranslation";
import Button from "../../DesignSystem/Button";
import { childFlows } from "../../../lib/studyFlow";

export default function UserPath({ query, user, study, isDashboard, path }) {
  const { t } = useTranslation('common');
  const [nextBlock, setNextBlock] = useState(path[path?.length - 1]);

  // pass the guest publicId to the task page if the user type is guest
  const taskQuery =
    user?.type === "GUEST"
      ? {
          name: study.slug,
          guest: user?.publicId,
        }
      : {
          name: study.slug,
        };

  // check whether there are tasks left in the study
  const nextTaskType = path[path?.length - 1]?.type;

  let blockWithNextTask = [];

  const findTask = ({ taskId, flow }) => {
    for (let stage of flow) {
      if (stage?.type === "my-node") {
        if (stage?.id === taskId) {
          if (blockWithNextTask.length === 0) {
            blockWithNextTask.push(...flow);
          }
        }
      }
      // between-subjects conditions and conditional branches
      childFlows(stage).forEach(({ flow: nested }) => {
        findTask({
          taskId: taskId,
          flow: nested,
        });
      });
    }
  };

  const comparePathWithFlow = ({ path, flow }) => {
    let next;
    const lastTaskId = path[path?.length - 2]?.id;
    // search for the lastTaskId in the study flow
    findTask({
      taskId: lastTaskId,
      flow: flow,
    });
    // get the index of the lastTaskId
    const indexLastTask = blockWithNextTask
      .map((task) => task?.id)
      .indexOf(lastTaskId);
    if (blockWithNextTask[indexLastTask + 1]) {
      next = blockWithNextTask[indexLastTask + 1];
    }
    return next;
  };

  // find any updates in the current structure of the study
  useEffect(() => {
    function findStudyUpdates() {
      const block = comparePathWithFlow({ path: path, flow: study?.flow });
      setNextBlock(block);
    }
    // only look for study updates if there is no next task ID and the path was ended in the past
    if (nextTaskType === "end") {
      findStudyUpdates();
    }
  }, [study]);

  return (
    <>
      {user?.type === "GUEST" && (
        <div className="guestMessage">
          <p dangerouslySetInnerHTML={{ __html: t('userPath.guestMessage', { id: user?.publicReadableId }) }} />
        </div>
      )}

      {path
        .filter(
          (step) =>
            (step?.type === "task" && step?.finished) || step?.type === "end"
        )
        .map((step, num) => {
          if (step?.type === "end") {
            return (
              <div key={num}>
                <hr></hr>
              </div>
            );
          } else {
            return <TaskCard key={num} step={step} user={user} study={study} />;
          }
        })}

      {(path.length === 0 || (nextBlock && nextBlock?.type !== "end")) && (
        <Link
          href={{
            pathname: `/participate/run`,
            query: taskQuery,
          }}
        >
          <div className="controlBtns">
            <Button variant="filled">
              {t("userPath.startNextTask", {}, { default: "Start the next task" })}
            </Button>
          </div>
        </Link>
      )}
    </>
  );
}
