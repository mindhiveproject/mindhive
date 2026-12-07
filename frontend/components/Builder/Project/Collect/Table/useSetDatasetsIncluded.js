import { useState } from "react";
import { useApolloClient } from "@apollo/client";

import { BULK_CHANGE_DATASET_STATUS } from "../../../../Mutations/Dataset";
import { GET_STUDY_RESULTS } from "../../../../Queries/Study";

// Runs per request: keeps each request small enough to stay quick while
// still turning hundreds of runs into a handful of calls.
const CHUNK_SIZE = 200;

// The Collect table reads runs as StudyCollectDataset (a separate GraphQL type
// from Dataset), so the mutation's result does not reach it on its own: mark
// them in the cache directly. This is what makes a tick show at once.
function writeIncluded(cache, ids, isIncluded) {
  ids.forEach((id) => {
    cache.modify({
      id: cache.identify({ __typename: "StudyCollectDataset", id }),
      fields: { isIncluded: () => isIncluded },
    });
  });
}

/**
 * Sets isIncluded on a list of runs (dataset ids) of one study, in batches.
 * Inclusion is always a person's choice: callers only run this on a click.
 *
 * Returns { setIncluded, running, progress }. `setIncluded(ids, isIncluded)`
 * resolves to { ok, failed }, where `failed` counts runs the server refused.
 * Pass only runs whose isIncluded differs from `isIncluded`: a refused run is
 * put back to the opposite value.
 */
export default function useSetDatasetsIncluded({ studyId }) {
  const client = useApolloClient();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const setIncluded = async (ids, isIncluded) => {
    const unique = [...new Set(ids.filter(Boolean))];
    if (!unique.length) return { ok: 0, failed: 0 };
    setRunning(true);
    setProgress({ done: 0, total: unique.length });
    let ok = 0;
    let failed = 0;
    try {
      for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
        const chunk = unique.slice(i, i + CHUNK_SIZE);
        // Show the change before the server answers; it is rolled back
        // below for any run the server refuses.
        writeIncluded(client.cache, chunk, isIncluded);
        let returned = [];
        try {
          const { data } = await client.mutate({
            mutation: BULK_CHANGE_DATASET_STATUS,
            variables: {
              data: chunk.map((id) => ({
                where: { id },
                data: { isIncluded },
              })),
            },
            // a refused run comes back as null with an error; keep the rest
            errorPolicy: "all",
          });
          returned = data?.updateDatasets || [];
        } catch (e) {
          returned = [];
        }
        const changed = new Set(
          returned.filter((d) => d?.id).map((d) => d.id)
        );
        const refused = chunk.filter((id) => !changed.has(id));
        if (refused.length) writeIncluded(client.cache, refused, !isIncluded);
        ok += changed.size;
        failed += refused.length;
        setProgress({ done: Math.min(i + chunk.length, unique.length), total: unique.length });
      }
    } finally {
      setRunning(false);
      // Downloads read inclusion from the study's results: refresh them once,
      // in the background, rather than after every run.
      if (studyId) {
        client
          .query({
            query: GET_STUDY_RESULTS,
            variables: { id: studyId },
            fetchPolicy: "network-only",
          })
          .catch(() => {});
      }
    }
    return { ok, failed };
  };

  return { setIncluded, running, progress };
}
