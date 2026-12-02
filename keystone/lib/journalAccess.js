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
// override that for now.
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
  const partRead = { OR: [inTeamJournal, TEMPLATE_PART] };
  return {
    VizJournal: {
      read: { id: { in: journalIds } },
      write: { id: { in: journalIds } },
    },
    VizPart: { read: partRead, write: inTeamJournal },
    VizChapter: {
      read: { vizPart: partRead },
      write: { vizPart: inTeamJournal },
    },
    VizSection: {
      read: { vizChapter: { vizPart: partRead } },
      write: { vizChapter: { vizPart: inTeamJournal } },
    },
  };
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
  JOURNAL_PARENT,
  ADMIN_ONLY_JOURNAL_FIELDS,
};
