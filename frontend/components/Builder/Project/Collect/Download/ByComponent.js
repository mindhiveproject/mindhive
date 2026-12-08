import { useState } from "react";
import { Dropdown } from "semantic-ui-react";
import Button from "../../../../DesignSystem/Button";
import { DownloadIcon } from "../../../../DesignSystem/Icons";

import { saveAs } from "file-saver";
import csvWithPlainNumbers from "../../../../../lib/csvWithPlainNumbers";
import { flattenRuntimeRow } from "../../../../../lib/runtime/flattenRow";

// Columns this export sets on every row, after the row's own fields.
const EXPORT_COLUMNS = [
  "url",
  "meta",
  "subtitle",
  "condition",
  "branch",
  "dataPolicy",
];
import moment from "moment";
import useTranslation from "next-translate/useTranslation";

import buildAggregateColumns from "../../../../../lib/yqParticipantAggregates";
import DownloadEmptyNotice from "./EmptyNotice";
import { runCountsAsData } from "../../../../../lib/runInclusion";

export default function DownloadByComponent({
  studyId,
  study,
  components,
  participantsInStudy,
  datasets,
  filteredDatasetTokens,
  emptyReason,
}) {
  const { t } = useTranslation("builder");
  const [selected, setSelected] = useState([]);

  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingRaw, setLoadingRaw] = useState(false);

  // the physiological aggregates collected while the participant was on each
  // task, flattened into one column per device channel and statistic
  const aggregateColumns = buildAggregateColumns({
    records: study?.dataSourceRecords || [],
    components,
  });

  const options = components.map((c) => ({
    ...c,
    key: c?.testId,
    text: `${c?.name} (${c?.subtitle || t("byComponent.noSubtitle", "no subtitle")}) (${c?.testId})`,
    value: c?.testId,
  }));

  const onChange = (event, data) => {
    setSelected(data?.value);
  };

  // pre-process and aggregate data on the subject level
  const process = ({ data }) => {
    const dataByTask = data
      .filter((result) => filteredDatasetTokens?.includes(result?.metadataId))
      .map((result) => {
        const userID =
          result?.user?.publicReadableId ||
          result?.user?.publicId ||
          result?.user?.id ||
          "john-doe";

        const guestID =
          result?.guest?.publicReadableId ||
          result?.guest?.publicId ||
          result?.guest?.id ||
          "john-doe";

        const participantId = result?.guest ? guestID : userID;
        const classCode =
          result?.user?.studentIn?.map((c) => c?.code) || undefined;
        const userType = result?.guest ? "guest" : "user";

        // record the between-subjects condition of the participant
        const personalID =
          (result?.guest ? result?.guest?.publicId : result?.user?.publicId) ||
          "";
        const [participant] = participantsInStudy.filter(
          (participant) => participant?.publicId === personalID
        );

        const [dataPolicy] = datasets
          .filter((d) => d?.token === result?.metadataId)
          .map((d) => d?.dataPolicy);

        return {
          participant: participantId,
          classCode,
          userType,
          study: result.study.title,
          task: result.task.title,
          testVersion: result.testVersion,
          subtitle: components
            .filter((c) => c?.testId === result.testVersion)
            .map((c) => c?.subtitle),
          timestamp: result.createdAt,
          condition: participant?.condition,
          // conditional branching, kept apart from the condition
          branch: participant?.branch,
          dataPolicy,
          ...result.data,
          ...aggregateColumns({
            publicId: personalID,
            testVersion: result.testVersion,
          }),
        };
      });
    return dataByTask;
  };

  // takes in the raw data and merge it together
  // it can extract either incremental or full data (dependent on what is available)
  const processRaw = ({ data }) => {
    const branchByPublicId = new Map(
      (participantsInStudy || []).map((p) => [p?.publicId, p?.branch])
    );
    const rows = data
      .filter((result) => result?.data)
      .map((result) =>
        result?.data.map((line) => ({
          // jsPsych and p5 rows can hold objects; CSV needs flat columns
          ...flattenRuntimeRow(line, result?.metadata?.runtimeType, [
            ...Object.keys(result?.metadata || {}),
            ...EXPORT_COLUMNS,
          ]),
          url: JSON.stringify(line?.url),
          meta: JSON.stringify(line?.meta),
          ...result?.metadata,
          subtitle: components
            .filter((c) => c?.testId === result?.metadata?.testVersion)
            .map((c) => c?.subtitle),
          condition: components
            .filter((c) => c?.testId === result?.metadata?.testVersion)
            .map((c) => c?.conditionLabel),
          // the conditional branches this participant followed (from their
          // path: a task after the branches rejoin sits in several)
          branch: branchByPublicId.get(result?.metadata?.publicId),
          dataPolicy: datasets
            .filter((d) => d?.token === result?.metadata?.id)
            .map((d) => d?.dataPolicy),
          // constant across every row of the task — the aggregate covers the
          // whole step, not one trial
          ...aggregateColumns({
            publicId: result?.metadata?.publicId,
            testVersion: result?.metadata?.testVersion,
          }),
        }))
      )
      .reduce((a, b) => a.concat(b), []);

    return rows;
  };

  // download the current state of the data as a csv file
  const save = ({ data, task, type }) => {
    const name = `${task?.name}_${
      task?.subtitle || task?.testId
    }_${type}_${moment().format()}`;
    const allKeys = data
      .map((line) => Object.keys(line))
      .reduce((a, b) => a.concat(b), []);
    const keys = Array.from(new Set(allKeys));
    const csv = csvWithPlainNumbers({ fields: keys, data });
    const blob = new Blob([csv], {
      type: "text/csv",
    });
    saveAs(blob, `${name}.csv`);
  };

  const resolvePromisesSeq = async (tasks) => {
    const results = [];
    for (const task of tasks) {
      results.push(await task);
    }
    return results;
  };

  const downloadAggregated = async () => {
    setLoadingSummary(true);
    const { summaryResults } = study;
    const downloadPromises = selected.map(async (taskId) => {
      const taskResults = summaryResults.filter(
        (res) => res?.testVersion === taskId
      );
      save({
        data: process({ data: taskResults }),
        task: components.filter((c) => c?.testId === taskId)[0],
        type: "aggregated",
      });
    });
    await resolvePromisesSeq(downloadPromises);
    setLoadingSummary(false);
  };

  const downloadRaw = async () => {
    setLoadingRaw(true);

    // select only files for chosen components
    const fileDirs =
      study?.datasets
        ?.filter(runCountsAsData)
        .map(
          (dataset) => dataset?.date.replaceAll("-", "/") + "/" + dataset?.token
        ) || [];

    // get the files from the server
    const requestOptions = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileDirs }),
    };
    const response = await fetch(`/api/download/rawfiles`, requestOptions);
    const data = await response.json();

    const downloadPromises = selected.map(async (taskId) => {
      const taskResults = data.filter(
        (res) => res?.metadata?.testVersion === taskId
      );
      save({
        data: processRaw({ data: taskResults }),
        task: components.filter((c) => c?.testId === taskId)[0],
        type: "raw",
      });
    });
    await resolvePromisesSeq(downloadPromises);
    setLoadingRaw(false);
  };

  // why the download buttons are not shown, or null when they are
  const noticeReason = !components?.length
    ? "noTasks"
    : emptyReason
    ? emptyReason
    : !selected?.length
    ? "selectTasks"
    : null;

  return (
    <div className="downloadByComponent">
      <h3>{t("byComponent.dataByTask", "Data by task in separate files")}</h3>
      {components?.length > 0 && (
        <Dropdown
          placeholder={t("byComponent.selectTasks", "Select tasks or surveys")}
          fluid
          multiple
          search
          selection
          options={options}
          onChange={onChange}
          value={selected}
        />
      )}
      <DownloadEmptyNotice reason={noticeReason} />
      {!noticeReason && (
        <div className="downloadButtons">
          <Button
            variant="primary"
            leadingIcon={<DownloadIcon />}
            disabled={loadingSummary}
            onClick={() => downloadAggregated()}
          >
            {loadingSummary
              ? t("byComponent.preparing", "Preparing download…")
              : t("byComponent.downloadAggregated", "Download aggregated data")}
          </Button>
          <Button
            variant="subtle"
            leadingIcon={<DownloadIcon />}
            disabled={loadingRaw}
            onClick={() => downloadRaw()}
          >
            {loadingRaw
              ? t("byComponent.preparing", "Preparing download…")
              : t("byComponent.downloadRaw", "Download raw data")}
          </Button>
        </div>
      )}
    </div>
  );
}
