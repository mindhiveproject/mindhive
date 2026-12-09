import { gql, useQuery } from "@apollo/client";

import { canPickCollaboratorsOnNew } from "./studyBoardLinks";

// The settings of the classes a new board or study goes into, to know whether
// a student may pick collaborators there (canPickCollaboratorsOnNew).
const CLASSES_COLLABORATOR_SETTINGS = gql`
  query CLASSES_COLLABORATOR_SETTINGS($ids: [ID!]) {
    classes(where: { id: { in: $ids } }) {
      id
      settings
    }
  }
`;

/**
 * { allowed, loading } for picking collaborators on a new board or study
 * (`kind`) in the classes with `classIds`. Not allowed while loading, so the picker never
 * shows for a student whose class turns out to forbid it.
 */
export default function useCanPickCollaboratorsOnNew({ kind, classIds, user }) {
  const ids = [...new Set((classIds || []).filter(Boolean))].sort();
  const { data, loading } = useQuery(CLASSES_COLLABORATOR_SETTINGS, {
    variables: { ids },
    skip: !ids.length,
  });
  if (!ids.length) return { allowed: true, loading: false };
  if (loading || !data) return { allowed: false, loading: true };
  return {
    allowed: canPickCollaboratorsOnNew({ kind, classes: data.classes, user }),
    loading: false,
  };
}
