import { gql, useQuery } from "@apollo/client";

import { studentPermission } from "./classStudentPermissions";

// The classes of the studies and project boards something belongs to, with
// their settings and staff, to apply a student permission
// (lib/classStudentPermissions.js) in the UI.
const STUDENT_PERMISSION_CLASSES = gql`
  query STUDENT_PERMISSION_CLASSES($studyIds: [ID!], $projectIds: [ID!]) {
    classes(
      where: {
        OR: [
          { studies: { some: { id: { in: $studyIds } } } }
          { studentProposals: { some: { id: { in: $projectIds } } } }
        ]
      }
    ) {
      id
      settings
      creator {
        id
      }
      teachingTeam {
        id
      }
      mentors {
        id
      }
    }
  }
`;

const isAdmin = (user) =>
  (user?.permissions || []).some((p) => p?.name === "ADMIN");

const isStaff = (klass, userId) =>
  !!userId &&
  [
    klass?.creator?.id,
    ...(klass?.teachingTeam || []).map((p) => p?.id),
    ...(klass?.mentors || []).map((p) => p?.id),
  ].includes(userId);

/**
 * { allowed, loading } for a student permission `key` on something linked to
 * these studies and boards. Admins and class staff always; nothing linked or
 * no class, yes; otherwise when one of the classes has it on. The server
 * applies the same rule. Not allowed while loading.
 */
export default function useStudentPermission({
  key,
  studyIds = [],
  projectIds = [],
  user,
}) {
  const studies = [...new Set(studyIds.filter(Boolean))].sort();
  const projects = [...new Set(projectIds.filter(Boolean))].sort();
  const skip = !studies.length && !projects.length;
  const { data, loading } = useQuery(STUDENT_PERMISSION_CLASSES, {
    variables: { studyIds: studies, projectIds: projects },
    skip,
  });
  if (skip || isAdmin(user)) return { allowed: true, loading: false };
  if (loading || !data) return { allowed: false, loading: true };
  const classes = data.classes || [];
  const allowed =
    !classes.length ||
    classes.some((klass) => isStaff(klass, user?.id)) ||
    classes.some((klass) => studentPermission(klass.settings, key));
  return { allowed, loading: false };
}
