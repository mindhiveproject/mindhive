import { Checkbox, Loader } from "semantic-ui-react";
import useTranslation from "next-translate/useTranslation";

import { useMutation } from "@apollo/client";

import { CHANGE_DATASET_STATUS } from "../../../../../Mutations/Dataset";
import { GET_PARTICIPANT_RESULTS } from "../../../../../Queries/Result";
import { GET_STUDY_RESULTS } from "../../../../../Queries/Study";

import {
  GET_USER_RESULTS,
  GET_GUEST_RESULTS,
} from "../../../../../Queries/Result";

export default function ChangeDatasetStatus({
  studyId,
  participantId,
  dataset,
}) {
  const { t } = useTranslation("builder");
  const { isIncluded } = dataset;
  // A block without summary data never counts, even when ticked
  // (lib/runInclusion.js). Older loads without the field stay quiet.
  const neverCounts = dataset?.hasSummary === false;

  const [changeStatus, { loading }] = useMutation(CHANGE_DATASET_STATUS, {
    variables: { token: dataset?.token, isIncluded: !isIncluded },
    refetchQueries: [
      {
        query: GET_PARTICIPANT_RESULTS,
        variables: {
          studyId,
          participantId,
        },
      },
      {
        query: GET_STUDY_RESULTS,
        variables: {
          id: studyId,
        },
      },
      { query: GET_USER_RESULTS, variables: { id: participantId } },
      { query: GET_GUEST_RESULTS, variables: { id: participantId } },
    ],
  });

  const change = () => {
    changeStatus();
  };

  return (
    <div>
      {loading ? (
        <Loader active inline />
      ) : (
        <Checkbox checked={isIncluded} onClick={change} />
      )}
      {neverCounts ? (
        <div
          className="MH-Type-Body-Small"
          style={{ color: "#8A5A00", marginTop: "4px" }}
        >
          {t(
            "dataset.noSummaryHint",
            "No summary data: this block is not counted, even if ticked.",
          )}
        </div>
      ) : null}
    </div>
  );
}
