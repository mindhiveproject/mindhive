// New file: components/DataJournal/useDatasourceData.js
import { useQuery } from "@apollo/client";
import { useMemo } from "react";
import useSWR from "swr";
import useTranslation from "next-translate/useTranslation";

import { DATASOURCE_STUDY_ROWS } from "../../../../Queries/SummaryResult";
import buildAggregateColumns from "../../../../../lib/yqParticipantAggregates";
import {
  OVERRIDES_KEY,
  applyDerivations,
} from "../../../../../lib/dataJournalDerivations";
import {
  planStudyColumnNames,
  repeatColumnName,
} from "../../../../../lib/studyColumnNames";

const fetcher = (url) => fetch(url).then((res) => res.json());

export function processRawData({
  rawdata,
  components,
  username,
  modifiedData = [],
  modifiedVariables = [],
  modifiedSettings = {},
  aggregateColumns = () => ({}),
  dataSourceGroup = (taskLabel) => taskLabel,
}) {
  const res = rawdata.map((result) => {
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

    const participantId = result?.type === "GUEST" ? guestID : userID;
    const classCode = result?.user?.studentIn?.map((c) => c?.code) || undefined;

    const component = components
      .filter((c) => c?.testId === result?.testVersion)
      .map((c) => ({
        name: c?.name,
        subtitle: c?.subtitle,
        condition: c?.conditionLabel,
      }))[0];
    const subtitle = component?.subtitle;
    const condition = component?.condition;

    // the physiological aggregates collected while this participant was on
    // this task (see lib/yqParticipantAggregates.js), joined by publicId
    const aggregates = aggregateColumns({
      publicId:
        result?.type === "GUEST" ? result?.guest?.publicId : result?.user?.publicId,
      testVersion: result?.testVersion,
    });

    return {
      general: {
        participant: participantId,
        classCode,
        userType: result?.type,
        condition,
      },
      task: {
        task: result.task.title,
        testVersion: result.testVersion,
        subtitle,
        group: dataSourceGroup(subtitle || component?.name),
        dataSourceFields: Object.keys(aggregates),
      },
      data: {
        ...result.data,
        ...aggregates,
      },
    };
  });

  // A saved row only brings back what the study cannot: the columns students
  // added and the cells they typed into. Study columns always come fresh, so
  // a participant's later results are not hidden behind an older save.
  const userFields = new Set(
    (modifiedVariables || [])
      .filter((v) => v?.type === "user" && v?.field != null)
      .map((v) => v.field),
  );
  userFields.add(OVERRIDES_KEY);
  const savedUserValues = (savedRow) => {
    const out = {};
    if (!savedRow) return out;
    for (const key of Object.keys(savedRow)) {
      if (userFields.has(key)) out[key] = savedRow[key];
    }
    return out;
  };

  // Column names are decided once for the whole study (lib/studyColumnNames.js),
  // so a column means the same task on every participant's row.
  const columnName = planStudyColumnNames({
    rows: res.map((row) => ({
      testVersion: row?.task?.testVersion,
      fields: Object.keys(row?.data || {}),
    })),
    components,
    reserved: ["participant", "isMine", ...Object.keys(res[0]?.general || {})],
  });

  const allParticipants = res.map((row) => row?.general?.participant);
  const participants = [...new Set(allParticipants)];

  let variableNames = [];
  let generalKeys = [];

  const dataByParticipant = participants.map((participant) => {
    const data = {};
    const participantData = res.filter(
      (row) => row?.general?.participant === participant
    );
    // task + field pairs already filled for this participant: a repeated run
    // of the same task goes to "<field>_<subtitle>", as before
    const filled = new Set();

    participantData.map((row) => {
      generalKeys = Object.keys(row?.general).map((k) => ({
        field: k,
        type: "general",
      }));
      generalKeys.map((key) => {
        data[key.field] = row?.general[key.field];
      });
      const resultKeys = Object.keys(row?.data).map((k) => ({
        field: k,
        task: row?.task?.task,
        testVersion: row?.task?.testVersion,
        subtitle: row?.task?.subtitle,
        type: "task",
        // aggregates are grouped under their task in the variable pickers
        group: row?.task?.dataSourceFields?.includes(k)
          ? row?.task?.group
          : undefined,
      }));
      resultKeys.forEach((key) => {
        const slot = `${key?.testVersion}\u0000${key?.field}`;
        const keyExtended = {
          ...key,
          field: filled.has(slot)
            ? repeatColumnName(key?.field, key?.subtitle)
            : columnName(key?.testVersion, key?.field),
        };
        filled.add(slot);
        data[keyExtended?.field] = row?.data[key?.field];
        if (
          !variableNames
            .map((variable) => variable?.field)
            .includes(keyExtended?.field)
        ) {
          variableNames.push(keyExtended);
        }
      });
    });

    let modifiedParticipantData = {};
    if (modifiedData?.length) {
      modifiedParticipantData = savedUserValues(
        modifiedData.find((row) => row?.participant === participant)
      );
    }

    return {
      participant,
      ...data,
      isMine: participant === username,
      ...modifiedParticipantData,
    };
  });

  variableNames = [...variableNames, ...generalKeys];

  let variables = [];
  if (modifiedVariables?.length) {
    const modifiedStudyVariables = variableNames.map((variable) => {
      if (modifiedVariables.map((v) => v?.field).includes(variable?.field)) {
        const modifiedVariable = modifiedVariables.find(
          (v) => v?.field === variable?.field
        );
        return variable?.group
          ? { ...modifiedVariable, group: variable.group }
          : modifiedVariable;
      } else {
        return {
          field: variable?.field,
          task: variable?.testVersion,
          testId: variable?.testVersion,
          subtitle: variable?.subtitle,
          type: variable?.type,
          group: variable?.group,
          editable: false,
        };
      }
    });
    const customVariables = modifiedVariables.filter(
      (v) =>
        !variableNames.map((variable) => variable?.field).includes(v?.field)
    );

    variables = [...modifiedStudyVariables, ...customVariables];
  } else {
    variables = variableNames.map((variable) => ({
      field: variable?.field,
      task: variable?.testVersion,
      testId: variable?.testVersion,
      subtitle: variable?.subtitle,
      type: variable?.type,
      group: variable?.group,
      editable: false,
    }));
  }

  const settings = modifiedSettings || {};

  // added columns follow their recipe, new participants included
  return {
    data: applyDerivations(dataByParticipant, variables),
    variables,
    settings,
  };
}

function parseFilePayload(raw, { isModifiedSlice }) {
  if (raw == null || typeof raw !== "string") return null;
  const trimmed = isModifiedSlice ? raw.trim() : raw.trim().slice(0, -1);
  try {
    return JSON.parse(trimmed || "{}");
  } catch {
    return null;
  }
}

export default function useDatasourceData({ datasource, user }) {
  const { t } = useTranslation("builder");
  const username = user?.publicReadableId || user?.publicId || user?.id;
  const { dataOrigin, study, content, settings: dsSettings, title, id } =
    datasource || {};

  const isStudyLike = dataOrigin === "STUDY" || dataOrigin === "TEMPLATE";
  const loadsStudyRows = isStudyLike && Boolean(study?.id) && Boolean(id);

  // Study rows come through the dataset, so anyone who may read it (a class it
  // was shared with, public) gets them, not only the study's researchers.
  const {
    data: studyData,
    loading: studyLoading,
    error: studyError,
  } = useQuery(DATASOURCE_STUDY_ROWS, {
    variables: { datasourceId: id },
    skip: !loadsStudyRows,
  });

  const modAddr =
    isStudyLike && content?.isModified ? content?.modified?.address : null;
  const modifiedStudyUrl =
    modAddr?.year != null &&
    modAddr?.month != null &&
    modAddr?.day != null &&
    modAddr?.token
      ? `/api/data/${modAddr.year}/${modAddr.month}/${modAddr.day}/${modAddr.token}?type=modified&datasource=${datasource?.id}`
      : null;

  const { data: modifiedStudyFileRaw, error: modifiedStudyFileErr } = useSWR(
    modifiedStudyUrl,
    fetcher
  );

  const isInlineSimulated =
    dataOrigin === "SIMULATED" &&
    Boolean(content?.simulated) &&
    !content?.isModified;
  const isUploadLike =
    !isInlineSimulated &&
    (dataOrigin === "UPLOADED" || dataOrigin === "SIMULATED");
  // An edited file lives at modified.address. Saving in place the first time
  // writes next to the upload, so for most datasets both match; a copy has
  // its own address, which reading uploaded.address used to miss.
  const uploadedAddr = isUploadLike
    ? (content?.isModified && content?.modified?.address?.token
        ? content.modified.address
        : content?.uploaded?.address)
    : null;
  const uploadType = content?.isModified
    ? "modified"
    : dataOrigin === "SIMULATED"
      ? "simulated"
      : "upload";
  const uploadedUrl =
    uploadedAddr?.year != null &&
    uploadedAddr?.month != null &&
    uploadedAddr?.day != null &&
    uploadedAddr?.token
      ? `/api/data/${uploadedAddr.year}/${uploadedAddr.month}/${uploadedAddr.day}/${uploadedAddr.token}?type=${uploadType}&datasource=${datasource?.id}`
      : null;

  const { data: uploadedFileRaw, error: uploadedFileErr } = useSWR(
    uploadedUrl,
    fetcher
  );

  return useMemo(() => {
    if (isInlineSimulated) {
      const simulated = content.simulated;
      const data = simulated?.data || [];
      return {
        data,
        variables: simulated?.metadata?.variables || [],
        settings: simulated?.metadata?.settings || dsSettings || {},
        components: simulated?.components || [],
        loading: false,
        error: null,
        emptyReason: data.length ? null : "empty",
      };
    }

    if (isStudyLike) {
      if (studyLoading || studyError || !studyData) {
        return {
          data: [],
          variables: [],
          settings: {},
          components: [],
          loading: studyLoading,
          error: studyError,
        };
      }

      if (modifiedStudyUrl) {
        if (modifiedStudyFileErr) {
          return {
            data: [],
            variables: [],
            settings: {},
            components: [],
            loading: false,
            error: modifiedStudyFileErr,
          };
        }
        if (modifiedStudyFileRaw == null) {
          return {
            data: [],
            variables: [],
            settings: {},
            components: [],
            loading: true,
            error: null,
          };
        }
      }

      // already limited to included runs on the server
      const studyObj = studyData?.datasourceStudyRows || {};
      const summaryResults = studyObj?.summaryResults || [];
      const emptyReason = studyObj?.includedCount ? null : "noneIncluded";

      const components = [];
      const findComponents = ({ flow, conditionLabel }) => {
        flow?.forEach((stage) => {
          if (stage?.type === "my-node") {
            components.push({
              // the flow node id, which is what the data source recorder keys
              // its per-step aggregate windows on
              id: stage?.id,
              testId: stage?.testId,
              name: stage?.name,
              subtitle: stage?.subtitle,
              conditionLabel,
            });
          }
          if (stage?.type === "design") {
            stage?.conditions?.forEach((condition) => {
              findComponents({
                flow: condition?.flow,
                conditionLabel: condition?.label,
              });
            });
          }
        });
      };
      findComponents({ flow: studyObj?.flow });

      let modifiedData = [];
      let modifiedVariables = [];
      let modifiedSettings = dsSettings || {};

      if (modifiedStudyUrl && typeof modifiedStudyFileRaw === "string") {
        const parsed = parseFilePayload(modifiedStudyFileRaw, {
          isModifiedSlice: true,
        });
        if (parsed) {
          modifiedData = parsed?.data || [];
          modifiedVariables = parsed?.metadata?.variables || [];
          modifiedSettings =
            parsed?.metadata?.settings || dsSettings || {};
        }
      }

      const { data, variables, settings } = processRawData({
        rawdata: summaryResults,
        components,
        username,
        modifiedData,
        modifiedVariables,
        modifiedSettings,
        aggregateColumns: buildAggregateColumns({
          records: studyObj?.dataSourceRecords || [],
          components,
        }),
        dataSourceGroup: (taskLabel) =>
          t(
            "dataJournal.dataSourceGroup",
            { task: taskLabel },
            { default: "{{task}} · Data sources" },
          ),
      });

      return {
        data,
        variables,
        settings,
        components,
        loading: false,
        error: null,
        emptyReason: data?.length ? null : emptyReason || "empty",
        // Totals behind the dataset view's banner (datasourceStudyRows counts).
        inclusionCounts: studyObj?.counts || null,
      };
    }

    if (isUploadLike) {
      if (!uploadedUrl) {
        return {
          data: [],
          variables: [],
          settings: {},
          components: [],
          loading: false,
          error: null,
        };
      }
      if (uploadedFileErr) {
        return {
          data: [],
          variables: [],
          settings: {},
          components: [],
          loading: false,
          error: uploadedFileErr,
        };
      }
      if (uploadedFileRaw == null) {
        return {
          data: [],
          variables: [],
          settings: {},
          components: [],
          loading: true,
          error: null,
        };
      }
      if (typeof uploadedFileRaw !== "string") {
        return {
          data: [],
          variables: [],
          settings: {},
          components: [],
          loading: false,
          error: new Error("Invalid data file"),
        };
      }

      const isModified = Boolean(content?.isModified);
      const trimmedData = isModified
        ? uploadedFileRaw.trim()
        : uploadedFileRaw.trim().slice(0, -1);
      let result;
      try {
        result = JSON.parse(trimmedData || "{}");
      } catch (e) {
        return {
          data: [],
          variables: [],
          settings: {},
          components: [],
          loading: false,
          error: e,
        };
      }
      const rawVariables = result?.metadata?.variables || [];
      const variables = rawVariables.map((v) =>
        v?.type === "general" ? { ...v, editable: true } : v,
      );
      const data = applyDerivations(result?.data || [], variables);
      const settings = result?.metadata?.settings || dsSettings || {};
      // A saved simulated dataset still has the tasks it was simulated from:
      // the variable list groups its task columns by them.
      const components =
        dataOrigin === "SIMULATED" && Array.isArray(content?.simulated?.components)
          ? content.simulated.components
          : [];

      return {
        data,
        variables,
        settings,
        components,
        loading: false,
        error: null,
        emptyReason: data?.length ? null : "empty",
      };
    }

    return {
      data: [],
      variables: [],
      settings: {},
      components: [],
      loading: false,
      error: null,
    };
  }, [
    isInlineSimulated,
    isStudyLike,
    isUploadLike,
    studyData,
    studyLoading,
    studyError,
    username,
    dsSettings,
    modifiedStudyUrl,
    modifiedStudyFileRaw,
    modifiedStudyFileErr,
    content,
    uploadedUrl,
    uploadedFileRaw,
    uploadedFileErr,
    t,
  ]);
}
