// May the caller share a dataset with its team (Datasource.sharedWithTeam, and
// collaborators picked from the team)? Teachers decide per class in the
// sharing grid (Class.settings.allowStudentDatasetSharing, on unless a
// teacher turns it off). When it is off, a student's datasets stay private:
// only the author reaches them.
//
// A dataset's classes are those of its study (Study.classes) and of its
// project board (ProposalBoard.usedInClass), including the study and board of
// the journals it is attached to. Admins and staff of one of those classes
// always may; a dataset with no class may.

import { journalContexts } from "./datasourceTeam";
const {
  PERMISSION_KEYS,
  CLASS_FIELDS,
  classesAllow,
} = require("./studentPermissions");

export async function datasetClasses(
  context: any,
  {
    studyIds = [],
    projectIds = [],
    journalIds = [],
  }: { studyIds?: string[]; projectIds?: string[]; journalIds?: string[] }
) {
  const sudo = context.sudo();
  const fromJournals = journalIds.length
    ? await journalContexts(context, journalIds)
    : { studyIds: [], projectIds: [] };
  const studies = [...new Set([...studyIds, ...fromJournals.studyIds])]
    .filter(Boolean)
    .map(String);
  const projects = [...new Set([...projectIds, ...fromJournals.projectIds])]
    .filter(Boolean)
    .map(String);
  if (!studies.length && !projects.length) return [];
  const OR: any[] = [];
  if (studies.length) {
    OR.push({ studies: { some: { id: { in: studies } } } });
  }
  if (projects.length) {
    OR.push({ studentProposals: { some: { id: { in: projects } } } });
  }
  return sudo.query.Class.findMany({ where: { OR }, query: CLASS_FIELDS });
}

/** May the session user share this dataset with its team? */
export async function mayShareDataset(
  context: any,
  links: { studyIds?: string[]; projectIds?: string[]; journalIds?: string[] },
  isAdmin: boolean
): Promise<boolean> {
  const me = context.session?.itemId;
  // Internal writes without a session (seeds, scripts) pass.
  if (!me) return true;
  if (isAdmin) return true;
  const classes = await datasetClasses(context, links);
  return classesAllow({
    me: String(me),
    classes,
    key: PERMISSION_KEYS.datasetSharing,
  });
}
