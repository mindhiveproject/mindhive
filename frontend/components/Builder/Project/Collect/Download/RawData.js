import { useState } from "react";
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
import useTranslation from "next-translate/useTranslation";

import buildAggregateColumns from "../../../../../lib/yqParticipantAggregates";

export default function DownloadRawData({
  slug,
  fileDirs,
  components,
  datasets,
  dataSourceRecords,
  participantsInStudy = [],
}) {
  const { t } = useTranslation("builder");
  const [loading, setLoading] = useState(false);

  // the physiological aggregates collected while the participant was on each
  // task, flattened into one column per device channel and statistic
  const aggregateColumns = buildAggregateColumns({
    records: dataSourceRecords || [],
    components,
  });

  const download = async () => {
    setLoading(true);

    const requestOptions = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileDirs }),
    };

    const response = await fetch(`/api/download/rawfiles`, requestOptions);
    const data = await response.json();

    const branchByPublicId = new Map(
      participantsInStudy.map((p) => [p?.publicId, p?.branch])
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

    const allKeys = rows
      .map((line) => Object.keys(line))
      .reduce((a, b) => a.concat(b), []);
    const keys = Array.from(new Set(allKeys));
    const csv = csvWithPlainNumbers({ fields: keys, data: rows });
    const blob = new Blob([csv], {
      type: "text/csv",
    });
    saveAs(blob, `${slug}.csv`);

    setLoading(false);
  };

  return (
    <>
      <Button
        variant="subtle"
        leadingIcon={<DownloadIcon />}
        disabled={loading}
        onClick={() => download()}
      >
        {loading
          ? t("byComponent.preparing", "Preparing download…")
          : t("byComponent.downloadRaw", "Download raw data")}
      </Button>
    </>
  );
}
