import { useState, useEffect } from "react";
import useTranslation from "next-translate/useTranslation";

import Header from "./Header";
import Grid from "./Grid";

import {
  studyStatusKeys,
  getTranslatedStudyStatuses,
  getStudyVersionName,
} from "../Participant/Results/Dataset";
import { runIsDone } from "../../../../../lib/runInclusion";
import { pathBranchLabels } from "../../../../../lib/studyPath";

function getUnique(array) {
  return [...new Set(array)];
}

export default function ParticipantsTable({
  query,
  study,
  components,
  users,
  guests,
  loading,
}) {
  const { t } = useTranslation("builder");
  // participants
  const [participants, setParticipants] = useState([]);
  // whether the rows have been built from loaded data at least once
  const [rowsBuilt, setRowsBuilt] = useState(false);

  // Get translated study statuses
  const studyStatuses = getTranslatedStudyStatuses(t);

  const processParticipant = ({ participant }) => {
    const generalInfo =
      { ...participant?.generalInfo, ...participant?.info } || {};
    const studyInfo = participant?.studiesInfo?.[study?.id];
    const path = studyInfo?.info?.path || [];

    // null (shown blank) when the participant has no path in this study, e.g.
    // a researcher of it who never ran it
    const startedAt = path[0]?.timestampFinished || null;

    // Compute duration
    // Get the event timestamps
    const timestampsRun = path.map((p) => p?.timestampRun).filter((t) => !!t);
    const timestampsFinished = path
      .map((p) => p?.timestampFinished)
      .filter((t) => !!t);
    const timestamps = [...timestampsRun, ...timestampsFinished];
    // Find the minimum and maximum values
    const minTimestamp = Math.min(...timestamps);
    const maxTimestamp = Math.max(...timestamps);
    // Calculate the duration in minutes (this will be used for filter)
    const duration = timestamps.length
      ? (maxTimestamp - minTimestamp) / (1000 * 60)
      : null;

    // the number of finished blocks: those that contributed summary data
    const numberCompleted = participant?.datasets?.filter(
      (dataset) => runIsDone(dataset) && dataset?.study?.id === study?.id
    ).length;

    // return condition labels
    const conditionLabels = getUnique(
      path
        .filter((stage) => stage?.conditionLabel)
        .map((stage) => stage?.conditionLabel)
    );
    const condition = conditionLabels.join(", ");

    // conditional branches the participant followed (never conditions)
    const branchLabels = pathBranchLabels(path);
    const branch = branchLabels.join(", ");

    // return consent decisions for this study
    const studyConsent = study?.consent || [];

    // if a participant agreed to the consent, display the title of the consent form
    const consent = studyConsent
      .map((consent) => {
        return generalInfo?.[`consent-${consent?.id}`] === "agree"
          ? consent?.title
          : "";
      })
      .join(", ");
    // consent form id → whether the participant agreed (bulk include filter)
    const consentAgreed = Object.fromEntries(
      studyConsent.map((consent) => [
        consent?.id,
        generalInfo?.[`consent-${consent?.id}`] === "agree",
      ])
    );

    // Whether all of the participant's finished blocks are included in analysis
    const areIncluded =
      participant?.datasets
        ?.filter(runIsDone)
        .map((dataset) => dataset?.isIncluded) || [];
    const includeAnalysis =
      areIncluded.length && areIncluded?.every((v) => !!v);

    const datasetStatuses = participant?.datasets?.map(
      (dataset) => dataset?.studyStatus
    );
    const uniqueDatasetStatuses = getUnique(datasetStatuses);
    // Now returns translated strings instead of translation keys
    const studyStatus = uniqueDatasetStatuses
      .filter((status) => status) // Filter out undefined/null statuses
      .map((status) => studyStatuses[status])
      .filter((translatedStatus) => translatedStatus); // Filter out any undefined translations

    const datasetVersions = participant?.datasets?.map(
      (dataset) => dataset?.studyVersion
    );
    const uniqueStudyVersions = getUnique(datasetVersions);
    const studyVersion = uniqueStudyVersions
      .filter((version) => version) // Filter out undefined/null statuses
      .map((version) => getStudyVersionName({ study, versionId: version }))
      .filter((versionName) => versionName);

    return {
      publicId: participant?.publicId,
      publicReadableId: participant?.publicReadableId,
      startedAt,
      duration,
      numberCompleted,
      condition,
      branch,
      consent,
      accountType: participant?.type,
      includeAnalysis,
      datasets: participant?.datasets,
      studyStatus,
      studyVersion,
      // raw values for the bulk include filters (BulkInclude.js)
      conditionLabels,
      branchLabels,
      consentAgreed,
      studyVersionIds: uniqueStudyVersions.filter((version) => version),
      studyStatusKeys: uniqueDatasetStatuses.filter((status) => status),
    };
  };

  // get participants and order them by the time moment when they joined the study
  useEffect(() => {
    async function getParticipants() {
      // rows read the participant's path for this study, so wait for the study
      // and the participants to load
      if (loading || !study?.id) return;
      const allParticipants = [...users, ...guests];
      const processed = allParticipants.map((participant) =>
        processParticipant({ participant })
      );
      setParticipants(processed);
      setRowsBuilt(true);
    }
    getParticipants();
  }, [study, users, guests, loading]);

  return (
    <div className="collectBoard">
      <Header
        study={study}
        slug={study.slug}
        participants={participants}
        components={components}
        loading={loading || !rowsBuilt}
      />
      <Grid
        query={query}
        studyId={study?.id}
        participants={participants}
        loading={loading || !rowsBuilt}
      />
    </div>
  );
}
