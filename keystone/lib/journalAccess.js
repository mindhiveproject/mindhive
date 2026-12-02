// Who may read and change Data Journals: VizJournal (journal collection),
// VizPart (journal), VizChapter (workspace) and VizSection (component).
//
// A journal collection belongs to a study and/or a project board. Its team may
// read and change it, and everything inside it:
//   - the study's researchers (studyUpdateWhere in access.ts: study author and
//     collaborators, the author and collaborators of every board linked to the
//     study, staff of the study's classes);
//   - the board's author and collaborators, and staff of the board's class or
//     of the classes it is a template for.
// On top of that, journals an admin marked as templates (VizPart.isTemplate)
// can be read by every signed-in user, so they can be copied, along with their
// workspaces and components. Only admins may set the template flags.
//
// A journal (VizPart) can be private. A private journal is hidden from the rest
// of the team: only its author and the staff (creator, teaching team, mentors)
// of a class tied to its collection may read or change it, along with its
// workspaces and components. Students' new journals start private (see
// journalDefaultsPrivate in access.ts); journals made before authors were
// recorded have no author and stay shared. Admins and RESEARCHER-role users
// still read every journal (access.ts journalFilter) — private does not
// override that for now. Students may make their journals shared only once a
// teacher of the class turns on Class.settings.allowStudentJournalSharing
// (canShareJournal in access.ts).
//
// The class staff may also add people from the journal's scope (the study's
// team, the board's team, the teams of boards linked to the study — see
// journalCollaboratorScope) as collaborators on a journal: they read and
// change it, private or not, and read its collection.
//
// Datasets inside a journal keep their own rule (lib/datasourceAccess.js).

/**
 * Journal collections whose team `me` is on, from ids looked up once per
 * request: the studies `me` researches and the classes `me` staffs.
 */
function journalTeamWhere({ me, studyIds = [], staffClassIds = [] }) {
  return {
    OR: [
      { study: { id: { in: studyIds } } },
      {
        project: {
          OR: [
            { author: { id: { equals: me } } },
            { collaborators: { some: { id: { equals: me } } } },
            { usedInClass: { id: { in: staffClassIds } } },
            { templateForClasses: { some: { id: { in: staffClassIds } } } },
          ],
        },
      },
    ],
  };
}

/**
 * Journal collections tied to any of the given classes: a board used in or a
 * template for one of them, or a study run in one of them, authored or
 * co-authored by one of their students, or linked to a board used in one.
 * With the classes `me` staffs, these are the collections whose private
 * journals `me` may see; with the classes `me` studies in, the collections
 * where `me` counts as a student.
 */
function journalClassWhere(classIds = []) {
  const inClasses = { id: { in: classIds } };
  return {
    OR: [
      { project: { usedInClass: inClasses } },
      { project: { templateForClasses: { some: inClasses } } },
      { study: { classes: { some: inClasses } } },
      { study: { author: { studentIn: { some: inClasses } } } },
      {
        study: {
          collaborators: { some: { studentIn: { some: inClasses } } },
        },
      },
      { study: { proposal: { some: { usedInClass: inClasses } } } },
    ],
  };
}

/**
 * Whether a class lets its students share their journals with the team (make
 * them not private). Off unless a teacher turned it on
 * (Class.settings.allowStudentJournalSharing).
 */
function classAllowsStudentJournalSharing(settings) {
  let value = settings;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (err) {
      return false;
    }
  }
  return value?.allowStudentJournalSharing === true;
}

const TEMPLATE_PART = { isTemplate: { equals: true } };

/**
 * Filters for each journal list, given the ids of the journal collections the
 * user's team owns. `read` adds the admin-marked templates; `write` does not.
 * Private journals in those collections are left to their author (`me`) and
 * to the staff of the collections in `staffJournalIds`.
 */
function journalListFilters(
  journalIds = [],
  { me = null, staffJournalIds = [] } = {}
) {
  const openToMe = {
    OR: [
      { isPrivate: { equals: false } },
      ...(me ? [{ author: { id: { equals: me } } }] : []),
      { vizJournal: { id: { in: staffJournalIds } } },
    ],
  };
  const inTeamJournal = {
    AND: [{ vizJournal: { id: { in: journalIds } } }, openToMe],
  };
  const collaboratorOf = me
    ? [{ collaborators: { some: { id: { equals: me } } } }]
    : [];
  const partRead = { OR: [inTeamJournal, TEMPLATE_PART, ...collaboratorOf] };
  const partWrite = collaboratorOf.length
    ? { OR: [inTeamJournal, ...collaboratorOf] }
    : inTeamJournal;
  return {
    VizJournal: {
      read: collaboratorOf.length
        ? {
            OR: [
              { id: { in: journalIds } },
              { vizParts: { some: collaboratorOf[0] } },
            ],
          }
        : { id: { in: journalIds } },
      write: { id: { in: journalIds } },
    },
    VizPart: { read: partRead, write: partWrite },
    VizChapter: {
      read: { vizPart: partRead },
      write: { vizPart: partWrite },
    },
    VizSection: {
      read: { vizChapter: { vizPart: partRead } },
      write: { vizChapter: { vizPart: partWrite } },
    },
  };
}

/**
 * The people who may be added as collaborators on a journal in `collection`
 * ({ study, project } with author/collaborators ids, and study.proposal: the
 * boards linked to the study): the study's author and collaborators, the
 * board's author and collaborators, and those of boards linked to the study.
 * Returns unique ids, without `excludeId` (the journal's author).
 */
function journalCollaboratorScope(collection, excludeId = null) {
  const ids = new Set();
  const addTeam = (owner) => {
    if (!owner) return;
    if (owner.author?.id) ids.add(String(owner.author.id));
    (owner.collaborators || []).forEach((p) => p?.id && ids.add(String(p.id)));
  };
  addTeam(collection?.study);
  addTeam(collection?.project);
  (collection?.study?.proposal || []).forEach(addTeam);
  if (excludeId) ids.delete(String(excludeId));
  return [...ids];
}

// Each list's parent relation, which a new item must connect to something the
// caller may change.
const JOURNAL_PARENT = {
  VizPart: { field: "vizJournal", list: "VizJournal" },
  VizChapter: { field: "vizPart", list: "VizPart" },
  VizSection: { field: "vizChapter", list: "VizChapter" },
};

// Fields only admins may set: they publish a journal to everyone.
const ADMIN_ONLY_JOURNAL_FIELDS = ["isTemplate", "isPublic", "isFeatured"];

module.exports = {
  journalTeamWhere,
  journalClassWhere,
  journalListFilters,
  classAllowsStudentJournalSharing,
  journalCollaboratorScope,
  JOURNAL_PARENT,
  ADMIN_ONLY_JOURNAL_FIELDS,
};
