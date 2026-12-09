import { gql, useQuery } from "@apollo/client";

import { getOptionKey } from "./classTemplateBoards";
import {
  STUDENT_PERMISSION_KEYS,
  studentPermission,
} from "./classStudentPermissions";
import { isAdminUser, staffClassIds } from "./studyBoardLinks";

// The classes' settings and the student's own boards copied from the offered
// templates, to know which template options they have used up.
const BOARD_TEMPLATE_LIMITS = gql`
  query BOARD_TEMPLATE_LIMITS(
    $classIds: [ID!]
    $templateIds: [ID!]
    $userId: ID!
  ) {
    classes(where: { id: { in: $classIds } }) {
      id
      settings
    }
    proposalBoards(
      where: {
        author: { id: { equals: $userId } }
        usedInClass: { id: { in: $classIds } }
        clonedFrom: { id: { in: $templateIds } }
      }
    ) {
      id
      usedInClass {
        id
      }
      clonedFrom {
        id
      }
    }
  }
`;

/**
 * The keys of the template options a student may not pick: they already
 * authored a board in that option's class copied from that template, and the
 * class does not allow more than one (allowStudentMultipleBoardsPerTemplate;
 * keystone/lib/boardPerTemplateLimit.js enforces it). `fallbackClassId` is
 * the class of options without their own (public templates). Admins and class
 * staff are never limited.
 */
export default function useBoardTemplateLimits({
  options,
  fallbackClassId,
  user,
}) {
  const classOf = (option) => option?.class?.id ?? fallbackClassId;
  const classIds = [
    ...new Set((options || []).map(classOf).filter(Boolean)),
  ].sort();
  const templateIds = [
    ...new Set((options || []).map((o) => o?.board?.id).filter(Boolean)),
  ].sort();
  const skip =
    !user?.id || isAdminUser(user) || !classIds.length || !templateIds.length;

  const { data } = useQuery(BOARD_TEMPLATE_LIMITS, {
    variables: { classIds, templateIds, userId: user?.id },
    skip,
    fetchPolicy: "cache-and-network",
  });

  const blocked = new Set();
  if (skip || !data) return blocked;

  const staff = staffClassIds(user);
  const used = new Set(
    (data.proposalBoards || []).map(
      (b) => `${b?.usedInClass?.id}:${b?.clonedFrom?.id}`
    )
  );
  const classesById = new Map((data.classes || []).map((c) => [c.id, c]));

  for (const option of options || []) {
    const classId = classOf(option);
    const klass = classesById.get(classId);
    if (!klass || staff.has(classId)) continue;
    if (
      studentPermission(
        klass.settings,
        STUDENT_PERMISSION_KEYS.multipleBoardsPerTemplate
      )
    ) {
      continue;
    }
    if (used.has(`${classId}:${option?.board?.id}`)) {
      blocked.add(getOptionKey(option));
    }
  }
  return blocked;
}
