import { Checkbox, Loader } from "semantic-ui-react";

import useSetDatasetsIncluded from "./useSetDatasetsIncluded";

export default function ChangeDatasetStatuses({ datasets, studyId }) {
  const areIncluded =
    datasets
      ?.filter((dataset) => dataset?.isCompleted)
      .map((dataset) => dataset?.isIncluded) || [];
  const allIncluded = areIncluded.length && areIncluded?.every((v) => !!v);

  // One request for all of the participant's runs, shown at once in the
  // table (see useSetDatasetsIncluded).
  const { setIncluded, running } = useSetDatasetsIncluded({ studyId });

  const change = () => {
    const target = !allIncluded;
    const ids = (datasets || [])
      .filter((dataset) => !!dataset?.isIncluded !== target)
      .map((dataset) => dataset?.id);
    setIncluded(ids, target);
  };

  if (areIncluded?.length) {
    return (
      <div className="switcher">
        {running ? (
          <Loader active inline size="tiny" />
        ) : (
          <Checkbox checked={!!allIncluded} onClick={change} />
        )}
      </div>
    );
  } else {
    return <div></div>;
  }
}
