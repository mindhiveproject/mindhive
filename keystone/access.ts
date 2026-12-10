// access functions, the access control returns yes or no

import { permissionsList } from "./schemas/fields";
import { ListAccessArgs, Session } from "./types";
import { Prisma } from "@prisma/client";
import { requestScope } from "./lib/requestScope";
const {
  canSeeSimulatedDatasets,
  datasourceReadWhere,
  datasourceStaffClauses,
} = require("./lib/datasourceAccess");
const {
  journalTeamWhere,
  journalClassWhere,
  journalListFilters,
  classAllowsStudentJournalSharing,
  journalCollaboratorScope,
  JOURNAL_PARENT,
} = require("./lib/journalAccess");

export function isSignedIn({ session }: ListAccessArgs) {
  return !!session; // if undefinened, return false
}

const generatedPermissions = Object.fromEntries(
  permissionsList.map((permission) => [
    permission,
    function ({ session }: ListAccessArgs) {
      return (
        session?.data.permissions
          ?.map((role) => role[permission])
          .filter((p) => !!p).length > 0
      );
    },
  ])
);

// Permissions check if someone meets a criteria - yes or no
// Issue #7: removed hardcoded `isAwesome` username bypass; use the
// canAccessAdminUI permission flag stored on the user's Role instead.
const {
  PERMISSION_KEYS: STUDENT_PERMISSION_KEYS,
  studentPermission,
} = require("./lib/studentPermissions");

const TICKET_ROLE_NAMES = ["ADMIN", "TESTER"];
// Who may upload and change jsPsych runtime assets. Using one in a Task stays
// open to every researcher.
const RUNTIME_ASSET_ROLE_NAMES = ["ADMIN", "TESTER"];

function hasRoleNamed(session: Session | undefined, names: string[]) {
  return !!session?.data.permissions?.some((role) => names.includes(role?.name));
}

export const permissions = {
  ...generatedPermissions,
  // ADMIN keeps the stored flag. TESTER is granted the same ticket access by name.
  canManageTickets({ session }: ListAccessArgs) {
    return (
      generatedPermissions.canManageTickets({ session }) ||
      hasRoleNamed(session, TICKET_ROLE_NAMES)
    );
  },
  // Admin UI operators count as ADMIN even if their role has another name.
  canManageRuntimeAssets({ session }: ListAccessArgs) {
    return (
      generatedPermissions.canAccessAdminUI({ session }) ||
      hasRoleNamed(session, RUNTIME_ASSET_ROLE_NAMES)
    );
  },
};

/** Admin UI operators who may manage network memberships and invites. */
export function canAdminManageNetworks({ session }: ListAccessArgs) {
  return (
    permissions.canManageUsers({ session }) ||
    permissions.canAccessAdminUI({ session })
  );
}

/** Teachers/mentors/reviewers who may read student ballot data for a round. */
function connectRoundStaffRoundClauses(me: string) {
  return [
    { createdBy: { id: { equals: me } } },
    { reviewers: { some: { id: { equals: me } } } },
    { classNetwork: { creator: { id: { equals: me } } } },
    { classNetwork: { admins: { some: { id: { equals: me } } } } },
    {
      classNetwork: {
        classes: { some: { creator: { id: { equals: me } } } },
      },
    },
    {
      classNetwork: {
        classes: { some: { teachingTeam: { some: { id: { equals: me } } } } },
      },
    },
    {
      classNetwork: {
        classes: { some: { mentors: { some: { id: { equals: me } } } } },
      },
    },
  ];
}

function classStaffSome(me: string) {
  return {
    OR: [
      { creator: { id: { equals: me } } },
      { teachingTeam: { some: { id: { equals: me } } } },
      { mentors: { some: { id: { equals: me } } } },
    ],
  };
}

/** Platform user admins (the canManageUsers permission). */
export function isAdmin({ session }: ListAccessArgs) {
  return !!permissions.canManageUsers({ session });
}

/**
 * Users with the RESEARCHER permission (granted by admins only — it is not
 * self-assignable at signup). The Research dashboard exports classes and
 * their boards, so researchers read all classes and assignments.
 */
export function isResearcher({ session }: ListAccessArgs) {
  return !!session?.data?.permissions?.some(
    (role) => role?.name === "RESEARCHER"
  );
}

/**
 * Class filter: classes where the session user is creator, co-teacher or
 * mentor. Admins match every class; anonymous callers match none.
 */
export function classStaffFilter({ session }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  return classStaffSome(session.itemId);
}

/**
 * Operation access for lists anyone may read but only signed-in users may
 * change. Per-item ownership is added with filters where it applies.
 */
export const signedInWrites = {
  query: () => true,
  create: isSignedIn,
  update: isSignedIn,
  delete: isSignedIn,
};

function authorOrCollaboratorWhere(me: string) {
  return {
    OR: [
      { author: { id: { equals: me } } },
      { collaborators: { some: { id: { equals: me } } } },
    ],
  };
}

/** Filter: items the session user authored or collaborates on; admins: all. */
export function authorOrCollaboratorFilter({ session }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  return authorOrCollaboratorWhere(String(session.itemId));
}

/** Filter: items the session user authored; admins: all. */
export function authorFilter({ session }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  return { author: { id: { equals: String(session.itemId) } } };
}

/**
 * Filter for records owned through their `study` relation (StudyImage,
 * StudyVersion, StudyDataSource): whoever may edit the study itself
 * (studyUpdateWhere). Class staff who can edit a student's study can also
 * edit its versions and data sources.
 */
export async function studyEditorFilter({ session, context }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const me = String(session.itemId);
  const studyIds = await cachedIds(context, "editableStudies", () =>
    findIds(context, "Study", studyUpdateWhere(me))
  );
  return { study: { id: { in: studyIds } } };
}

/**
 * Studies the user may edit: author, collaborators, the team of a project
 * board the study belongs to (board author and collaborators — group
 * projects create the study without collaborators), and staff of a class the
 * study is linked to or whose students author it (class dashboards assign
 * students to studies and change submission status).
 */
export function studyUpdateWhere(me: string) {
  const staffClass = { some: classStaffSome(me) };
  return {
    OR: [
      ...authorOrCollaboratorWhere(me).OR,
      { proposal: { some: authorOrCollaboratorWhere(me) } },
      { classes: staffClass },
      { author: { studentIn: staffClass } },
      { collaborators: { some: { studentIn: staffClass } } },
    ],
  };
}

/** Study updates: see studyUpdateWhere. */
export function studyUpdateFilter({ session }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  return studyUpdateWhere(String(session.itemId));
}

// ---------------------------------------------------------------------------
// Per-request id lookups for the read filters below.
//
// These filters used to express membership as nested relation chains (e.g.
// assignment → card → section → board → class → students). Prisma turns each
// chain into nested subqueries that run for every row, and again for every
// relation a response resolves, which made board and card loads slow. Instead
// each filter looks up the session user's ids once — classes they staff or
// study in, networks they are connected to — and filters
// with `id in [...]`. The rules are unchanged; only the SQL is cheaper.
//
// Lookups are cached per HTTP request (queries and mutations). Any write to a
// model these lookups read — class/network membership (Class, ClassNetwork,
// Profile) and the board → section → card → assignment chain — or any raw SQL
// write clears that request's cache once the write completes, so a mutation
// that changes them and then reads in the same request sees the new state. Clearing happens in Prisma middleware
// (attachAccessCacheInvalidation), which sees every write: context.db,
// context.query, sudo and raw. Without the cache, mutations that run many
// access checks (copyProposalBoard: hundreds) re-ran these lookups for each
// check and exhausted the database connection pool.
// ---------------------------------------------------------------------------

const idLookupCache = new WeakMap<object, Map<string, Promise<string[]>>>();

function cachedIds(
  context: any,
  key: string,
  compute: () => Promise<string[]>
): Promise<string[]> {
  const req = context?.req;
  if (!req) return compute();
  let cache = idLookupCache.get(req);
  if (!cache) {
    cache = new Map();
    idLookupCache.set(req, cache);
  }
  const cached = cache.get(key);
  if (cached) return cached;
  const lookup = compute();
  cache.set(key, lookup);
  return lookup;
}

const ACCESS_INPUT_MODELS = new Set([
  "Class",
  "ClassNetwork",
  "Profile",
  "ProposalBoard",
  "ProposalSection",
  "ProposalCard",
  "Assignment",
  "Homework",
  "Study",
  "VizJournal",
]);
const WRITE_ACTIONS = new Set([
  "create",
  "createMany",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
  "executeRaw",
  "executeRawUnsafe",
]);

/** Prisma middleware: clears the request's id cache after writes it depends on. */
export function attachAccessCacheInvalidation(prisma: any) {
  prisma.$use(async (params: any, next: (p: any) => Promise<any>) => {
    try {
      return await next(params);
    } finally {
      const isWrite = WRITE_ACTIONS.has(params.action);
      const touchesInputs = !params.model || ACCESS_INPUT_MODELS.has(params.model);
      if (isWrite && touchesInputs) {
        const req = requestScope.getStore()?.req;
        if (req) idLookupCache.delete(req);
      }
    }
  });
}

/** Ids of `listKey` items matching `where`, read as sudo. */
async function findIds(context: any, listKey: string, where: any) {
  const rows = await context.sudo().query[listKey].findMany({
    where,
    query: "id",
  });
  return rows.map((row: { id: string }) => String(row.id));
}

/**
 * Ids of the studies the session user may edit (studyUpdateWhere), whose
 * participants' data and results they may therefore read.
 */
function researcherStudyIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "researcherStudies", () =>
    findIds(context, "Study", studyUpdateWhere(String(me)))
  );
}

/** Ids of classes where the session user is creator, co-teacher or mentor. */
export function staffClassIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "staffClasses", () =>
    findIds(context, "Class", classStaffSome(String(me)))
  );
}

/** Ids of classes where the session user is a student. */
function studentClassIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "studentClasses", () =>
    findIds(context, "Class", {
      students: { some: { id: { equals: String(me) } } },
    })
  );
}

/** Ids of classes the session user belongs to (classMemberWhere). */
async function memberClassIds(context: any): Promise<string[]> {
  const [staff, student] = await Promise.all([
    staffClassIds(context),
    studentClassIds(context),
  ]);
  return [...new Set([...staff, ...student])];
}

/**
 * Data Journal datasets (Datasource) the session user may read: public ones,
 * ones shared with a class they belong to, and their own through authorship,
 * a study they research or a board they work on. See lib/datasourceAccess.js.
 */
export async function datasourceQueryFilter({
  session,
  context,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const [studyIds, staffIds, memberIds] = await Promise.all([
    researcherStudyIds(context),
    staffClassIds(context),
    memberClassIds(context),
  ]);
  return datasourceReadWhere({
    me: String(session.itemId),
    studyIds,
    staffClassIds: staffIds,
    memberClassIds: memberIds,
    canSeeSimulated: canSeeSimulatedDatasets(session),
  });
}

/**
 * Whether the session user may edit a dataset in place (its title,
 * collaborators and data) or delete it: its author, admins, and the staff of
 * a class whose boards or studies it belongs to (lib/datasourceAccess.js).
 */
export async function canManageDatasource(
  context: any,
  item: { id?: unknown; authorId?: unknown }
): Promise<boolean> {
  const session = context?.session;
  if (!session?.itemId || !item?.id) return false;
  if (item.authorId != null && item.authorId === session.itemId) return true;
  if (isAdmin({ session } as any)) return true;
  const staffIds = await staffClassIds(context);
  if (!staffIds.length) return false;
  const count = await context.sudo().db.Datasource.count({
    where: {
      AND: [
        { id: { equals: String(item.id) } },
        { OR: datasourceStaffClauses(staffIds) },
      ],
    },
  });
  return count > 0;
}

/**
 * Ids of the journal collections (VizJournal) whose team the session user is
 * on: the study's researchers or the board's team. See lib/journalAccess.js.
 */
function teamJournalIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "teamJournals", async () => {
    const [studyIds, staffIds] = await Promise.all([
      researcherStudyIds(context),
      staffClassIds(context),
    ]);
    return findIds(
      context,
      "VizJournal",
      journalTeamWhere({
        me: String(me),
        studyIds,
        staffClassIds: staffIds,
      })
    );
  });
}

/**
 * Ids of the journal collections tied to a class the session user staffs
 * (creator, teaching team, mentor): they may see private journals in them.
 */
function staffJournalIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "staffJournals", async () => {
    const staffIds = await staffClassIds(context);
    if (!staffIds.length) return [];
    return findIds(context, "VizJournal", journalClassWhere(staffIds));
  });
}

/** The journal list filters for the session user (lib/journalAccess.js). */
async function sessionJournalFilters(context: any) {
  const me = context?.session?.itemId;
  const [ids, staffIds] = await Promise.all([
    teamJournalIds(context),
    staffJournalIds(context),
  ]);
  return journalListFilters(ids, {
    me: me ? String(me) : null,
    staffJournalIds: staffIds,
  });
}

/**
 * Whether a journal the session user adds to a collection starts private: yes
 * for a student of a class tied to the collection, no for that class's staff,
 * admins and everyone else (researchers on their own studies).
 */
export async function journalDefaultsPrivate(
  context: any,
  collectionId: string
): Promise<boolean> {
  const session = context?.session;
  if (!session?.itemId || !collectionId || isAdmin({ session })) return false;
  const sudo = context.sudo();
  const [staffIds, studentIds] = await Promise.all([
    staffClassIds(context),
    studentClassIds(context),
  ]);
  const tiedTo = async (classIds: string[]) =>
    classIds.length > 0 &&
    (await sudo.query.VizJournal.count({
      where: {
        AND: [
          { id: { equals: String(collectionId) } },
          journalClassWhere(classIds),
        ],
      },
    })) > 0;
  if (await tiedTo(staffIds)) return false;
  return tiedTo(studentIds);
}

/**
 * Ids of the classes the session user studies in whose teachers let students
 * share their journals (Class.settings.allowStudentJournalSharing).
 */
function journalSharingClassIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "journalSharingClasses", async () => {
    const studentIds = await studentClassIds(context);
    if (!studentIds.length) return [];
    const classes = await context.sudo().query.Class.findMany({
      where: { id: { in: studentIds } },
      query: "id settings",
    });
    return classes
      .filter((klass: any) => classAllowsStudentJournalSharing(klass.settings))
      .map((klass: any) => String(klass.id));
  });
}

/**
 * Whether the session user may make a journal in this collection shared with
 * the team (not private). Students of a class tied to the collection (those
 * whose journals start private, journalDefaultsPrivate) may only once a
 * teacher of one of those classes turns on student journal sharing; staff,
 * admins and researchers on their own studies always may.
 */
export async function canShareJournal(
  context: any,
  collectionId: string | null | undefined
): Promise<boolean> {
  if (!context?.session?.itemId) return false;
  if (!collectionId) return true;
  if (!(await journalDefaultsPrivate(context, String(collectionId)))) {
    return true;
  }
  const sharingIds = await journalSharingClassIds(context);
  if (!sharingIds.length) return false;
  return (
    (await context.sudo().query.VizJournal.count({
      where: {
        AND: [
          { id: { equals: String(collectionId) } },
          journalClassWhere(sharingIds),
        ],
      },
    })) > 0
  );
}

/**
 * Whether the session user may make a journal private or shared again: its
 * author, staff of a class tied to its collection, or an admin.
 */
export async function canChangeJournalPrivacy(
  context: any,
  item: { authorId?: string | null; vizJournalId?: string | null }
): Promise<boolean> {
  const session = context?.session;
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  if (item?.authorId && String(item.authorId) === String(session.itemId)) {
    return true;
  }
  if (!item?.vizJournalId) return false;
  const staffIds = await staffJournalIds(context);
  return staffIds.includes(String(item.vizJournalId));
}

/**
 * Ids of the classes the session user studies in whose teachers let students
 * choose their journals' collaborators
 * (Class.settings.studentsManageJournalCollaborators).
 */
function journalCollaboratorClassIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "journalCollaboratorClasses", async () => {
    const studentIds = await studentClassIds(context);
    if (!studentIds.length) return [];
    const classes = await context.sudo().query.Class.findMany({
      where: { id: { in: studentIds } },
      query: "id settings",
    });
    return classes
      .filter((klass: any) =>
        studentPermission(klass, STUDENT_PERMISSION_KEYS.journalCollaborators)
      )
      .map((klass: any) => String(klass.id));
  });
}

/**
 * Whether the session user may choose a journal's collaborators: staff of a
 * class tied to its collection, an admin, or the journal's author when one of
 * the classes tied to the collection lets its students
 * (studentsManageJournalCollaborators). The candidates stay within the
 * journal's scope (journalCollaboratorScope) either way.
 */
export async function canManageJournalCollaborators(
  context: any,
  item: { vizJournalId?: string | null; authorId?: string | null }
): Promise<boolean> {
  const session = context?.session;
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  if (!item?.vizJournalId) return false;
  const staffIds = await staffJournalIds(context);
  if (staffIds.includes(String(item.vizJournalId))) return true;
  if (!item?.authorId || String(item.authorId) !== String(session.itemId)) {
    return false;
  }
  const allowingIds = await journalCollaboratorClassIds(context);
  if (!allowingIds.length) return false;
  return (
    (await context.sudo().query.VizJournal.count({
      where: {
        AND: [
          { id: { equals: String(item.vizJournalId) } },
          journalClassWhere(allowingIds),
        ],
      },
    })) > 0
  );
}

const TEAM_QUERY = "author { id username } collaborators { id username }";

/**
 * The people who may be added as collaborators on a journal in this
 * collection (lib/journalAccess.js journalCollaboratorScope), with usernames,
 * leaving out the journal's author.
 */
export async function journalCollaboratorCandidates(
  context: any,
  collectionId: string | null | undefined,
  authorId: string | null = null
): Promise<{ id: string; username: string }[]> {
  if (!collectionId) return [];
  const collection = await context.sudo().query.VizJournal.findOne({
    where: { id: String(collectionId) },
    query: `study { ${TEAM_QUERY} proposal { ${TEAM_QUERY} } } project { ${TEAM_QUERY} }`,
  });
  if (!collection) return [];
  const names = new Map<string, string>();
  const collect = (owner: any) => {
    if (!owner) return;
    [owner.author, ...(owner.collaborators || [])].forEach((p: any) => {
      if (p?.id) names.set(String(p.id), p.username || "");
    });
  };
  collect(collection.study);
  collect(collection.project);
  (collection.study?.proposal || []).forEach(collect);
  return journalCollaboratorScope(collection, authorId).map((id: string) => ({
    id,
    username: names.get(id) || "",
  }));
}

type JournalList = "VizJournal" | "VizPart" | "VizChapter" | "VizSection";

/**
 * Read ("read") or change ("write") filter for one Data Journal list. Admins
 * see everything; users with the RESEARCHER permission read everything (the
 * Research dashboard counts journals), like they read all classes.
 */
function journalFilter(list: JournalList, mode: "read" | "write") {
  return async ({ session, context }: ListAccessArgs) => {
    if (!session?.itemId) return false;
    if (isAdmin({ session })) return true;
    if (mode === "read" && isResearcher({ session })) return true;
    return (await sessionJournalFilters(context))[list][mode];
  };
}

/**
 * Access for a Data Journal list: signed-in users only, reading their team's
 * journals plus admin-marked templates, changing their team's journals only.
 */
export function journalListAccess(list: JournalList) {
  return {
    operation: {
      query: isSignedIn,
      create: isSignedIn,
      update: isSignedIn,
      delete: isSignedIn,
    },
    filter: {
      query: journalFilter(list, "read"),
      update: journalFilter(list, "write"),
      delete: journalFilter(list, "write"),
    },
  };
}

/** Field access for flags that publish a journal to everyone: admins only. */
export const adminOnlyFieldAccess = {
  create: ({ session }: ListAccessArgs) => isAdmin({ session }),
  update: ({ session }: ListAccessArgs) => isAdmin({ session }),
};

/**
 * validateInput for the Data Journal lists: what a new or moved item hangs
 * from must be something the caller may change. A journal collection must
 * link to a study the caller researches or a board they work on; a journal,
 * workspace or component must connect to a parent their team owns. Nested
 * creates carry no connect and are covered by the parent's own check.
 */
export function journalParentGuard(list: JournalList) {
  return async ({
    operation,
    inputData,
    context,
    addValidationError,
  }: any) => {
    if (operation !== "create" && operation !== "update") return;
    const session = context.session;
    if (!session?.itemId || isAdmin({ session })) return;
    const me = String(session.itemId);
    const sudo = context.sudo();

    if (list === "VizJournal") {
      const studyId = inputData?.study?.connect?.id;
      const projectId = inputData?.project?.connect?.id;
      if (operation === "create" && !studyId && !projectId) {
        addValidationError(
          "A journal collection must belong to a study or project you work on."
        );
        return;
      }
      if (studyId) {
        const ok = await sudo.query.Study.count({
          where: {
            AND: [{ id: { equals: String(studyId) } }, studyUpdateWhere(me)],
          },
        });
        if (!ok) {
          addValidationError(
            "Only people working on this study can add a journal to it."
          );
        }
      }
      if (projectId) {
        const staffIds = await staffClassIds(context);
        const ok = await sudo.query.ProposalBoard.count({
          where: {
            AND: [
              { id: { equals: String(projectId) } },
              {
                OR: [
                  ...authorOrCollaboratorWhere(me).OR,
                  { usedInClass: { id: { in: staffIds } } },
                  { templateForClasses: { some: { id: { in: staffIds } } } },
                ],
              },
            ],
          },
        });
        if (!ok) {
          addValidationError(
            "Only people working on this project can add a journal to it."
          );
        }
      }
      return;
    }

    const parent = JOURNAL_PARENT[list];
    const parentId = inputData?.[parent.field]?.connect?.id;
    if (!parentId) return;
    const writable = (await sessionJournalFilters(context))[
      parent.list as JournalList
    ].write;
    const ok = await sudo.query[parent.list].count({
      where: { AND: [{ id: { equals: String(parentId) } }, writable] },
    });
    if (!ok) {
      addValidationError(
        "You can only add to journals of a study or project you work on."
      );
    }
  };
}

/**
 * How many of the given journal parts (VizPart) the session user may change:
 * their team's journals, the same rule as VizPart updates.
 */
export async function countWritableVizParts(
  context: any,
  vizPartIds: string[]
): Promise<number> {
  const ids = [...new Set(vizPartIds.filter(Boolean).map(String))];
  if (!ids.length) return 0;
  const filters = await sessionJournalFilters(context);
  return context.sudo().query.VizPart.count({
    where: {
      AND: [{ id: { in: ids } }, filters.VizPart.write],
    },
  });
}

/**
 * Whether the session user works on a project board: its author or a
 * collaborator, or staff of the class it is used in or a template for. The
 * same rule as adding a journal collection to a board.
 */
export async function worksOnBoard(
  context: any,
  projectId: string
): Promise<boolean> {
  const me = context.session?.itemId ? String(context.session.itemId) : null;
  if (!me || !projectId) return false;
  const staffIds = await staffClassIds(context);
  const n = await context.sudo().query.ProposalBoard.count({
    where: {
      AND: [
        { id: { equals: String(projectId) } },
        {
          OR: [
            ...authorOrCollaboratorWhere(me).OR,
            { usedInClass: { id: { in: staffIds } } },
            { templateForClasses: { some: { id: { in: staffIds } } } },
          ],
        },
      ],
    },
  });
  return n > 0;
}

/**
 * Ids of class networks the session user is connected to: creator, admin,
 * member profile, public networks, and networks of their classes.
 */
function connectedNetworkIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "connectedNetworks", async () => {
    const memberIds = await memberClassIds(context);
    const meId = String(me);
    return findIds(context, "ClassNetwork", {
      OR: [
        { creator: { id: { equals: meId } } },
        { admins: { some: { id: { equals: meId } } } },
        { memberProfiles: { some: { id: { equals: meId } } } },
        // Members of an organization that belongs to the network.
        {
          memberOrganizations: {
            some: {
              OR: [
                { members: { some: { id: { equals: meId } } } },
                { admins: { some: { id: { equals: meId } } } },
                { createdBy: { id: { equals: meId } } },
              ],
            },
          },
        },
        { isPublic: { equals: true } },
        ...(memberIds.length
          ? [{ classes: { some: { id: { in: memberIds } } } }]
          : []),
      ],
    });
  });
}

/**
 * Boards whose cards (and linked assignments) the session user may use:
 * their own, collaborations, class boards and class templates of a class
 * they belong to, platform templates and default boards.
 *
 * Matched by the user's class ids rather than by a list of board ids: a
 * teacher's usable boards include every student board in every class they
 * ever taught (thousands of ids), while their class list stays short.
 */
async function usableBoardWhere(context: any) {
  const me = String(context?.session?.itemId);
  const memberIds = await memberClassIds(context);
  const inMemberClass = { some: { id: { in: memberIds } } };
  return {
    OR: [
      { author: { id: { equals: me } } },
      { collaborators: { some: { id: { equals: me } } } },
      ...(memberIds.length
        ? [
            { usedInClass: { id: { in: memberIds } } },
            { templatesForClass: inMemberClass },
            { templateForClasses: inMemberClass },
          ]
        : []),
      { isTemplate: { equals: true } },
      { isDefault: { equals: true } },
    ],
  };
}

/**
 * Ids of assignments linked to a card on a board the session user may use
 * (usableBoardWhere).
 *
 * Computed in two plain steps — the usable board ids, then one indexed join
 * section → card → assignment link — rather than as a Prisma relation filter
 * on Assignment (proposalCards → section → board). Postgres ran that nested
 * filter by re-joining every card with every section for each card row: 5–10 s
 * per card open in production, and minutes on larger data.
 */
function boardAssignmentIds(context: any): Promise<string[]> {
  return cachedIds(context, "boardAssignments", async () =>
    assignmentIdsOnBoards(context, await usableBoardWhere(context))
  );
}

/**
 * Ids of assignments linked to a card on a board the session user owns or
 * collaborates on, or a class template board of a class they staff — the
 * boards whose linked assignments they may edit (assignmentUpdateFilter).
 */
function ownedBoardAssignmentIds(context: any): Promise<string[]> {
  return cachedIds(context, "ownedBoardAssignments", async () => {
    const me = String(context?.session?.itemId);
    const staffIds = await staffClassIds(context);
    return assignmentIdsOnBoards(context, {
      OR: [
        { author: { id: { equals: me } } },
        { collaborators: { some: { id: { equals: me } } } },
        ...(staffIds.length
          ? [
              { templatesForClass: { some: { id: { in: staffIds } } } },
              // Legacy class templates linked only through Class.templateProposal.
              { templateForClasses: { some: { id: { in: staffIds } } } },
            ]
          : []),
      ],
    });
  });
}

/** Ids of assignments linked to a card on any board matching `boardWhere`. */
async function assignmentIdsOnBoards(
  context: any,
  boardWhere: any
): Promise<string[]> {
  const boardIds = await findIds(context, "ProposalBoard", boardWhere);
  const ids = new Set<string>();
  // Chunked to stay well under database bind-parameter limits.
  for (let i = 0; i < boardIds.length; i += 5000) {
    const chunk = boardIds.slice(i, i + 5000);
    const rows: { id: string }[] = await context.prisma.$queryRaw(Prisma.sql`
      SELECT DISTINCT l."A" AS "id"
      FROM "ProposalSection" s
      JOIN "ProposalCard" c ON c."section" = s."id"
      JOIN "_Assignment_proposalCards" l ON l."B" = c."id"
      WHERE s."board" IN (${Prisma.join(chunk)})
    `);
    rows.forEach((row) => ids.add(String(row.id)));
  }
  return [...ids];
}

/**
 * Profiles that are students or mentors in a class the session user staffs,
 * or null when the user staffs no class (the clause can never match).
 */
async function profileInStaffClassWhere(context: any) {
  const profileIds = await staffClassMemberIds(context);
  if (profileIds.length === 0) return null;
  return { id: { in: profileIds } };
}

/**
 * Ids of profiles that are students or mentors in a class the session user
 * staffs. A plain id list lets Postgres use the author/creator indexes; the
 * equivalent relation filter (author → studentIn/mentorIn → class) made it
 * scan every homework, journal or post row.
 */
function staffClassMemberIds(context: any): Promise<string[]> {
  return cachedIds(context, "staffClassMembers", async () => {
    const classIds = await staffClassIds(context);
    if (classIds.length === 0) return [];
    const staffClass = { some: { id: { in: classIds } } };
    return findIds(context, "Profile", {
      OR: [{ studentIn: staffClass }, { mentorIn: staffClass }],
    });
  });
}

/** Ids of assignments of classes the session user staffs. */
function staffClassAssignmentIds(context: any): Promise<string[]> {
  return cachedIds(context, "staffClassAssignments", async () => {
    const classIds = await staffClassIds(context);
    if (classIds.length === 0) return [];
    return findIds(context, "Assignment", {
      classes: { some: { id: { in: classIds } } },
    });
  });
}

/**
 * Class reads: members, plus people connected through the class's networks
 * (network creators/admins/members, classes in the same network, public
 * networks). Roster emails are protected separately by Profile field rules.
 */
export async function classQueryFilter({ session, context }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session }) || isResearcher({ session })) return true;
  const [memberIds, networkIds] = await Promise.all([
    memberClassIds(context),
    connectedNetworkIds(context),
  ]);
  return {
    OR: [
      { id: { in: memberIds } },
      ...(networkIds.length
        ? [{ networks: { some: { id: { in: networkIds } } } }]
        : []),
    ],
  };
}

/** Journal reads: the owner and staff of the owner's classes. */
export async function journalQueryFilter({
  session,
  context,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const me = String(session.itemId);
  const inStaffClass = await profileInStaffClassWhere(context);
  return {
    OR: [
      { creator: { id: { equals: me } } },
      ...(inStaffClass ? [{ creator: inStaffClass }] : []),
    ],
  };
}

/** Journal writes: the owner. */
export function journalOwnerFilter({ session }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  return { creator: { id: { equals: String(session.itemId) } } };
}

/** Post reads: the author or journal owner, and staff of their classes. */
export async function postQueryFilter({ session, context }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const me = String(session.itemId);
  const inStaffClass = await profileInStaffClassWhere(context);
  return {
    OR: [
      { author: { id: { equals: me } } },
      { journal: { creator: { id: { equals: me } } } },
      ...(inStaffClass
        ? [
            { author: inStaffClass },
            { journal: { creator: inStaffClass } },
          ]
        : []),
    ],
  };
}

/**
 * Post creation: only into the caller's own journal (admins: any). Journals
 * are read-only for class staff — they may read a student's journal but not
 * post in it.
 */
export async function postCreateRule({
  session,
  context,
  inputData,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const journalId = inputData?.journal?.connect?.id;
  if (!journalId) return true;
  // Sudo: only feeds this ownership check.
  const owned = await context.sudo().db.Journal.count({
    where: {
      id: { equals: String(journalId) },
      creator: { id: { equals: String(session.itemId) } },
    },
  });
  return owned > 0;
}

/** Post writes: the author or the journal owner. */
export function postOwnerFilter({ session }: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const me = String(session.itemId);
  return {
    OR: [
      { author: { id: { equals: me } } },
      { journal: { creator: { id: { equals: me } } } },
    ],
  };
}

/** Homework clauses for class staff (grading); empty for non-staff. */
async function homeworkStaffWhere(context: any) {
  const [memberIds, assignmentIds] = await Promise.all([
    staffClassMemberIds(context),
    staffClassAssignmentIds(context),
  ]);
  return [
    ...(memberIds.length ? [{ author: { id: { in: memberIds } } }] : []),
    ...(assignmentIds.length
      ? [{ assignment: { id: { in: assignmentIds } } }]
      : []),
  ];
}

/**
 * Ids of homework on a card of a study's main project board (peer reviewers
 * may read these). One indexed join per request: as a relation filter on
 * Homework (proposalCard → section → board → studyMain), Prisma's SQL made
 * Postgres scan every homework row through that chain — and again for its
 * "relation is set" checks — on every homework query.
 */
const PEER_HOMEWORK_LIST_LIMIT = 20000;

function peerReviewHomeworkIds(context: any): Promise<string[]> {
  return cachedIds(context, "peerReviewHomework", async () => {
    const rows: { id: string }[] = await context.prisma.$queryRaw(Prisma.sql`
      SELECT h."id" AS "id"
      FROM "ProposalBoard" b
      JOIN "ProposalSection" s ON s."board" = b."id"
      JOIN "ProposalCard" c ON c."section" = s."id"
      JOIN "Homework" h ON h."proposalCard" = c."id"
      WHERE b."studyMain" IS NOT NULL
    `);
    return rows.map((row) => String(row.id));
  });
}

/**
 * Ids of homework a project-board team works on together: homework for an
 * assignment linked to a card on a board the session user authors or
 * collaborates on, written by that board's author or a collaborator. Lets
 * teammates and board mentors (collaborators who are not class staff) see
 * the team's card homework. Homework created from a card links only its
 * assignment, so the board is reached through the assignment's cards.
 */
function boardTeamHomeworkIds(context: any): Promise<string[]> {
  const me = context?.session?.itemId;
  if (!me) return Promise.resolve([]);
  return cachedIds(context, "boardTeamHomework", async () => {
    const meId = String(me);
    const rows: { id: string }[] = await context.prisma.$queryRaw(Prisma.sql`
      SELECT DISTINCT h."id" AS "id"
      FROM "ProposalBoard" b
      JOIN "ProposalSection" s ON s."board" = b."id"
      JOIN "ProposalCard" c ON c."section" = s."id"
      JOIN "_Assignment_proposalCards" l ON l."B" = c."id"
      JOIN "Homework" h ON h."assignment" = l."A"
      WHERE (
        b."author" = ${meId}
        OR EXISTS (
          SELECT 1 FROM "_Profile_collaboratorInProposal" me_c
          WHERE me_c."B" = b."id" AND me_c."A" = ${meId}
        )
      ) AND (
        h."author" = b."author"
        OR EXISTS (
          SELECT 1 FROM "_Profile_collaboratorInProposal" team
          WHERE team."B" = b."id" AND team."A" = h."author"
        )
      )
    `);
    return rows.map((row) => String(row.id));
  });
}

/** Holders of the TEACHER or MENTOR permission (grading roles). */
function hasGradingRole({ session }: ListAccessArgs) {
  return !!session?.data?.permissions?.some((role) =>
    ["TEACHER", "MENTOR"].includes(role?.name)
  );
}

/**
 * Homework reads: the author, class staff, the project-board team
 * (boardTeamHomeworkIds), and (peer review) any signed-in user when the
 * homework sits on a card of a study's main project board.
 */
export async function homeworkQueryFilter({
  session,
  context,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const me = String(session.itemId);
  const [staffWhere, peerIds, teamIds] = await Promise.all([
    homeworkStaffWhere(context),
    peerReviewHomeworkIds(context),
    boardTeamHomeworkIds(context),
  ]);
  // Past the limit an id list risks database parameter limits, so fall back
  // to the (slow but equivalent) relation filter.
  const peerWhere =
    peerIds.length > PEER_HOMEWORK_LIST_LIMIT
      ? [{ proposalCard: { section: { board: { NOT: [{ studyMain: null }] } } } }]
      : peerIds.length
        ? [{ id: { in: peerIds } }]
        : [];
  return {
    OR: [
      { author: { id: { equals: me } } },
      ...staffWhere,
      ...peerWhere,
      ...(teamIds.length ? [{ id: { in: teamIds } }] : []),
    ],
  };
}

/**
 * Homework updates: the author, class staff (grading), and board
 * collaborators with a grading role (TEACHER/MENTOR) for their board team's
 * homework — e.g. a mentor giving feedback on a student board. Student
 * teammates cannot edit each other's homework.
 */
export async function homeworkUpdateFilter({
  session,
  context,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const me = String(session.itemId);
  const [staffWhere, teamIds] = await Promise.all([
    homeworkStaffWhere(context),
    hasGradingRole({ session }) ? boardTeamHomeworkIds(context) : [],
  ]);
  return {
    OR: [
      { author: { id: { equals: me } } },
      ...staffWhere,
      ...(teamIds.length ? [{ id: { in: teamIds } }] : []),
    ],
  };
}

/**
 * Assignment reads: the author, class staff, students of the class once the
 * assignment is published, platform templates, and assignments linked to
 * cards on boards the user can use (copyProposalBoard reads and connects
 * these as the caller).
 */
export async function assignmentQueryFilter({
  session,
  context,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session }) || isResearcher({ session })) return true;
  const me = String(session.itemId);
  const [staffIds, studentIds, boardAssignments] = await Promise.all([
    staffClassIds(context),
    studentClassIds(context),
    boardAssignmentIds(context),
  ]);
  return {
    OR: [
      { author: { id: { equals: me } } },
      ...(staffIds.length
        ? [{ classes: { some: { id: { in: staffIds } } } }]
        : []),
      ...(studentIds.length
        ? [
            {
              classes: { some: { id: { in: studentIds } } },
              public: { equals: true },
            },
          ]
        : []),
      { isTemplate: { equals: true } },
      ...(boardAssignments.length
        ? [{ id: { in: boardAssignments } }]
        : []),
    ],
  };
}

/**
 * Assignment updates: the author, staff of its classes, and owners of a
 * board it is linked to (template boards re-point linked assignments).
 */
export async function assignmentUpdateFilter({
  session,
  context,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (isAdmin({ session })) return true;
  const me = String(session.itemId);
  const [staffIds, boardAssignments] = await Promise.all([
    staffClassIds(context),
    ownedBoardAssignmentIds(context),
  ]);
  return {
    OR: [
      { author: { id: { equals: me } } },
      ...(staffIds.length
        ? [{ classes: { some: { id: { in: staffIds } } } }]
        : []),
      ...(boardAssignments.length
        ? [{ id: { in: boardAssignments } }]
        : []),
    ],
  };
}

// Per-request memo for async access checks. Field access runs once per item
// and field, so a profile list with several private fields would otherwise
// repeat the same lookup many times in one GraphQL response.
const requestMemo = new WeakMap<object, Map<string, Promise<boolean>>>();

function memoPerRequest(
  context: any,
  key: string,
  compute: () => Promise<boolean>
): Promise<boolean> {
  const scope = context?.req ?? context;
  if (!scope) return compute();
  let memo = requestMemo.get(scope);
  if (!memo) {
    memo = new Map();
    requestMemo.set(scope, memo);
  }
  const cached = memo.get(key);
  if (cached) return cached;
  const result = compute();
  memo.set(key, result);
  return result;
}

/**
 * Private profile data (email, study/consent info, personal work) is visible
 * to the profile owner, admins, and staff of a class the profile belongs to
 * (as student, mentor, co-teacher or creator).
 */
export function canViewPrivateProfile(
  context: any,
  profileId: string | null | undefined
): Promise<boolean> {
  const session = context?.session;
  const me = session?.itemId;
  if (!me || !profileId) return Promise.resolve(false);
  if (String(profileId) === String(me)) return Promise.resolve(true);
  if (isAdmin({ session })) return Promise.resolve(true);
  return memoPerRequest(context, `privateProfile:${profileId}`, async () => {
    const classIds = await staffClassIds(context);
    if (classIds.length === 0) return false;
    const inStaffClass = { some: { id: { in: classIds } } };
    const matches = await context.sudo().db.Profile.count({
      where: {
        id: { equals: String(profileId) },
        OR: [
          { studentIn: inStaffClass },
          { mentorIn: inStaffClass },
          { teachingTeamIn: inStaffClass },
          { teacherIn: inStaffClass },
        ],
      },
    });
    return matches > 0;
  });
}

/**
 * Contact email: everyone who may see private profile data, plus people who
 * run something the profile takes part in and need to reach them —
 * network creators/admins (their network's members and admins),
 * organization creators/admins (their organization's members and admins),
 * opportunity sponsors/mentors (students matched to their opportunity), and
 * staff of a matching round or of a class in an opportunity's network
 * (the opportunity's sponsors and mentors, e.g. for the CSV export).
 * Only the email field uses this; demographics stay with
 * canViewParticipantData.
 */
export function canViewContactEmail(
  context: any,
  profileId: string | null | undefined
): Promise<boolean> {
  const me = context?.session?.itemId;
  if (!me || !profileId) return Promise.resolve(false);
  return memoPerRequest(context, `contactEmail:${profileId}`, async () => {
    if (await canViewPrivateProfile(context, profileId)) return true;
    const meId = String(me);
    const isMe = { some: { id: { equals: meId } } };
    const myNetwork = {
      some: { OR: [{ creator: { id: { equals: meId } } }, { admins: isMe }] },
    };
    const myOrganization = {
      some: { OR: [{ createdBy: { id: { equals: meId } } }, { admins: isMe }] },
    };
    const myOpportunity = {
      OR: [
        { sponsors: isMe },
        { mentors: isMe },
        { mentor: { id: { equals: meId } } },
      ],
    };
    const runByMe = {
      some: {
        OR: [
          { rounds: { some: { OR: connectRoundStaffRoundClauses(meId) } } },
          { classNetworks: { some: { classes: { some: classStaffSome(meId) } } } },
        ],
      },
    };
    const matches = await context.sudo().db.Profile.count({
      where: {
        id: { equals: String(profileId) },
        OR: [
          { memberOfClassNetworks: myNetwork },
          { adminOfClassNetworks: myNetwork },
          { classNetworksCreated: myNetwork },
          { organizations: myOrganization },
          { adminOfOrganizations: myOrganization },
          { connectMatches: { some: { opportunity: myOpportunity } } },
          { opportunitiesSponsored: runByMe },
          { opportunitiesMentoring: runByMe },
          { opportunitiesCreated: runByMe },
        ],
      },
    });
    return matches > 0;
  });
}

/**
 * Participant data (info, generalInfo, studiesInfo: demographics and consent
 * answers) is also visible to the researchers of a study the profile took
 * part in, for Test & Collect: whoever may edit the study (studyUpdateWhere) —
 * the same people lib/runtime/resultAccess.js lets see the study's datasets.
 */
export function canViewParticipantData(
  context: any,
  profileId: string | null | undefined
): Promise<boolean> {
  const me = context?.session?.itemId;
  if (!me || !profileId) return Promise.resolve(false);
  return memoPerRequest(context, `participantData:${profileId}`, async () => {
    if (await canViewPrivateProfile(context, profileId)) return true;
    const studyIds = await researcherStudyIds(context);
    if (studyIds.length === 0) return false;
    const matches = await context.sudo().db.Profile.count({
      where: {
        id: { equals: String(profileId) },
        participantIn: { some: { id: { in: studyIds } } },
      },
    });
    return matches > 0;
  });
}

/**
 * Guest records (age, zip code, answers, and the code that identifies a guest)
 * are visible to admins and the people who see the guest's results, the same
 * ones as lib/runtime/resultAccess.js: whoever may edit a study the guest took
 * part in (studyUpdateWhere) and the authors of the tasks the guest ran. Guests have no session; their
 * run pages read their own record with guestForRun (mutations/participantRun).
 *
 * The visible guests are looked up once per request, starting from the
 * viewer's studies and authored results (indexed columns), not from the Guest
 * table. The same rule written as a Guest where clause (participantIn /
 * datasets / summaryResults / dataSourceRecords `some`) made Postgres check
 * every guest against those tables: 30 s to 5 min per request in production
 * (Nov 2026), long enough to exhaust the connection pool for everyone.
 */
export async function canViewGuestData(
  context: any,
  guestId: string | null | undefined
): Promise<boolean> {
  const session = context?.session;
  const me = session?.itemId;
  if (!me || !guestId) return false;
  if (isAdmin({ session })) return true;
  const ids = await asIdSet(visibleGuestIds(context, String(me)));
  return ids.has(String(guestId));
}

// Set views of cachedIds lookups, so callers that check many ids against one
// lookup don't scan the list each time. Keyed by the lookup's promise, which
// cachedIds replaces when a write clears the request's cache.
const idSets = new WeakMap<Promise<string[]>, Promise<Set<string>>>();

function asIdSet(lookup: Promise<string[]>): Promise<Set<string>> {
  let set = idSets.get(lookup);
  if (!set) {
    set = lookup.then((ids) => new Set(ids));
    idSets.set(lookup, set);
  }
  return set;
}

/** Ids of the guests whose data `me` may read (see canViewGuestData). */
function visibleGuestIds(context: any, me: string): Promise<string[]> {
  return cachedIds(context, "visibleGuests", async () => {
    const studyIds = await researcherStudyIds(context);
    const ids = new Set<string>();
    const add = (rows: { id: string | null }[]) =>
      rows.forEach((row) => row.id && ids.add(String(row.id)));
    add(
      await context.prisma.$queryRaw(Prisma.sql`
        SELECT "guest" AS "id" FROM "Dataset"
        WHERE "guest" IS NOT NULL AND ("taskAuthor" = ${me} OR "assetAuthor" = ${me})
        UNION
        SELECT "guest" FROM "SummaryResult"
        WHERE "guest" IS NOT NULL AND ("taskAuthor" = ${me} OR "assetAuthor" = ${me})
      `)
    );
    // Chunked to stay well under database bind-parameter limits.
    for (let i = 0; i < studyIds.length; i += 5000) {
      const inChunk = Prisma.join(studyIds.slice(i, i + 5000));
      add(
        await context.prisma.$queryRaw(Prisma.sql`
          SELECT "A" AS "id" FROM "_Guest_participantIn" WHERE "B" IN (${inChunk})
          UNION
          SELECT "guest" FROM "Dataset" WHERE "study" IN (${inChunk})
          UNION
          SELECT "guest" FROM "SummaryResult" WHERE "study" IN (${inChunk})
          UNION
          SELECT "guest" FROM "StudyDataSourceRecord" WHERE "study" IN (${inChunk})
        `)
      );
    }
    return [...ids];
  });
}

/**
 * Field access for ConnectPreference.teachingTeamNote: platform admins or
 * teaching-team staff on the preference's round. Students (including the
 * submitter) never read or write this field.
 */
export async function canAccessTeachingTeamNote({
  session,
  context,
  item,
}: {
  session?: Session;
  context: any;
  item?: any;
}): Promise<boolean> {
  if (!isSignedIn({ session })) return false;
  if (permissions.canManageUsers({ session })) return true;
  const roundId = item?.roundId as string | null | undefined;
  if (!roundId || !session?.itemId) return false;
  const rounds = await context.sudo().query.ConnectRound.findMany({
    where: {
      id: { equals: roundId },
      OR: connectRoundStaffRoundClauses(session.itemId),
    },
    query: "id",
    take: 1,
  });
  return rounds.length > 0;
}

/** Opportunity sponsors, assigned mentors, or legacy mentor (Connect stakeholder access). */
function opportunityStakeholderClauses(me: string) {
  return [
    { opportunity: { sponsors: { some: { id: { equals: me } } } } },
    { opportunity: { mentors: { some: { id: { equals: me } } } } },
    { opportunity: { mentor: { id: { equals: me } } } },
  ];
}

// Rule based functions
// rules can return a boolean or a filter that limits which products they can CRUD
export const rules = {
  canEditAdminUI({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return "hidden";
    }
    if (permissions.canAccessAdminUI({ session })) {
      return "edit";
    }
    if (permissions.canManageUsers({ session })) {
      return "edit";
    }
    return "hidden";
  },
  canReadAdminUI({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return "hidden";
    }
    if (permissions.canAccessAdminUI({ session })) {
      return "read";
    }
    if (permissions.canManageUsers({ session })) {
      return "read";
    }
    return "hidden";
  },
  // Issue #8: removed the spoofable operationName bypass.
  // Follow/unfollow operations must go through dedicated custom mutations
  // that update only the relevant relationship fields on their own.
  canManageUsers({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    // 1. Do they have the admin permission
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    // 2. Otherwise, they may only update themselves
    if (item?.id === session?.itemId) {
      return true;
    }
    return false;
  },
  // Issue #9: added explicit `return false` on all non-matching branches.
  // Also replaced non-existent permission function calls (e.g. canManagePosts,
  // canManageCollections) with canManageUsers — the only admin flag that exists
  // in permissionsList and is actually evaluated.
  canManagePosts({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.authorId === session.itemId) {
      return true;
    }
    return false;
  },
  canManageCollections({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.ownerId === session.itemId) {
      return true;
    }
    return false;
  },
  canManageContracts({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (
      item.customerId === session.itemId ||
      item.supplierId === session.itemId
    ) {
      return true;
    }
    return false;
  },
  canManageProposals({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.fromId === session.itemId || item.toId === session.itemId) {
      return true;
    }
    return false;
  },
  canManagePriceBids({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.fromId === session.itemId || item.toId === session.itemId) {
      return true;
    }
    return false;
  },
  canManageTransactions({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.fromId === session.itemId || item.toId === session.itemId) {
      return true;
    }
    return false;
  },
  canManageUserImages({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.userId === session.itemId) {
      return true;
    }
    return false;
  },
  canManageRoles({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canAccessAdminUI({ session })) {
      return true;
    }
    return false;
  },
  canManageTemplates({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.author === session.itemId) {
      return true;
    }
    return false;
  },
  canManageTasks({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.author === session.itemId) {
      return true;
    }
    return false;
  },
  canManageProjects({ session, item }: ListAccessArgs) {
    if (!isSignedIn({ session })) {
      return false;
    }
    if (permissions.canManageUsers({ session })) {
      return true;
    }
    if (item.author === session.itemId) {
      return true;
    }
    return false;
  },
  // Log: opportunity preview visits are private to the student, class
  // creator/mentors, and admins. Non-visit logs stay openly readable.
  // Do NOT include opportunity sponsors — sponsors must not see browsing.
  logQuery({ session }: ListAccessArgs) {
    const visitEvent = { equals: "OPPORTUNITY_PREVIEW_VISIT" };
    if (!isSignedIn({ session })) {
      return { NOT: { event: visitEvent } };
    }
    if (permissions.canManageUsers({ session })) return true;
    const me = session!.itemId;
    return {
      OR: [
        { NOT: { event: visitEvent } },
        { user: { id: { equals: me } } },
        { class: { creator: { id: { equals: me } } } },
        { class: { teachingTeam: { some: { id: { equals: me } } } } },
        { class: { mentors: { some: { id: { equals: me } } } } },
      ],
    };
  },
  // Visit rows: admin-only update/delete. Other log events keep open mutate.
  logVisitMutate({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    return { NOT: { event: { equals: "OPPORTUNITY_PREVIEW_VISIT" } } };
  },
  // Connect: a profile's own preference / answers / team prefs are visible to:
  // - themselves
  // - the creator of the round (teacher)
  // - admins
  // Returns a filter, NOT a boolean — used as `access.filter.query`.
  connectOwnerOrRoundCreator({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { submitter: { id: { equals: me } } },
        ...connectRoundStaffRoundClauses(me).map((clause) => ({
          round: clause,
        })),
      ],
    };
  },
  // QuestionAnswer uses `respondent`, not `submitter`.
  connectAnswerVisible({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { respondent: { id: { equals: me } } },
        ...connectRoundStaffRoundClauses(me).map((clause) => ({
          round: clause,
        })),
      ],
    };
  },
  // ConnectMatch visible to: any matched student, opportunity sponsors/mentors,
  // the round creator, class-network creators/admins, or platform admins.
  connectMatchVisible({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { students: { some: { id: { equals: me } } } },
        ...opportunityStakeholderClauses(me),
        ...connectRoundStaffRoundClauses(me).map((clause) => ({
          round: clause,
        })),
        { classNetwork: { creator: { id: { equals: me } } } },
        { classNetwork: { admins: { some: { id: { equals: me } } } } },
        {
          classNetwork: {
            classes: { some: { creator: { id: { equals: me } } } },
          },
        },
        {
          classNetwork: {
            classes: { some: { teachingTeam: { some: { id: { equals: me } } } } },
          },
        },
        {
          classNetwork: {
            classes: { some: { mentors: { some: { id: { equals: me } } } } },
          },
        },
      ],
    };
  },
  // ConnectRating: rater, opportunity sponsors/mentors, round creator (via match.round),
  // or a public rating — visible to anyone signed in.
  connectRatingVisible({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { rater: { id: { equals: me } } },
        { isPublic: { equals: true } },
        ...opportunityStakeholderClauses(me),
        { match: { round: { createdBy: { id: { equals: me } } } } },
      ],
    };
  },
  // Organization: only members (and admins) can update or delete.
  // Read access stays open — anyone can browse organizations.
  connectOrganizationMutate({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session!.itemId;
    return {
      OR: [
        { admins: { some: { id: { equals: me } } } },
        { createdBy: { id: { equals: me } } },
        { members: { some: { id: { equals: me } } } },
      ],
    };
  },
  // ClassNetwork: creators and explicitly assigned network admins manage
  // network metadata/membership. Admin UI operators keep full override.
  classNetworkMutate({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (canAdminManageNetworks({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { creator: { id: { equals: me } } },
        { admins: { some: { id: { equals: me } } } },
      ],
    };
  },
  // NetworkInvite: visible to the target profile, the initiator, network
  // creator/admins, and Admin UI operators.
  networkInviteVisible({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (canAdminManageNetworks({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { profile: { id: { equals: me } } },
        { requestedBy: { id: { equals: me } } },
        { classNetwork: { creator: { id: { equals: me } } } },
        { classNetwork: { admins: { some: { id: { equals: me } } } } },
      ],
    };
  },
  // ConnectPreferenceItem inherits from its parent preference's submitter / round creator.
  connectPreferenceItemVisible({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { preference: { submitter: { id: { equals: me } } } },
        ...connectRoundStaffRoundClauses(me).map((clause) => ({
          preference: { round: clause },
        })),
      ],
    };
  },
  // OpportunityReviewNote query: visible to the author, any reviewer on
  // the same round, the round creator, class-network admins/class teachers,
  // opportunity sponsors/mentors, or admins.
  connectReviewNoteVisible({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session.itemId;
    return {
      OR: [
        { author: { id: { equals: me } } },
        { round: { createdBy: { id: { equals: me } } } },
        { round: { reviewers: { some: { id: { equals: me } } } } },
        { round: { classNetwork: { creator: { id: { equals: me } } } } },
        { round: { classNetwork: { admins: { some: { id: { equals: me } } } } } },
        {
          round: {
            classNetwork: {
              classes: { some: { creator: { id: { equals: me } } } },
            },
          },
        },
        {
          round: {
            classNetwork: {
              classes: {
                some: { teachingTeam: { some: { id: { equals: me } } } },
              },
            },
          },
        },
        {
          round: {
            classNetwork: {
              classes: { some: { mentors: { some: { id: { equals: me } } } } },
            },
          },
        },
        ...opportunityStakeholderClauses(me),
      ],
    };
  },
  // OpportunityReviewNote mutate: only the author or an admin can edit
  // or delete a note. Reviewers can leave their own notes (the create
  // operation is gated separately via the round-reviewer check at the
  // application layer; here we just stop users from editing other
  // reviewers' notes).
  connectReviewNoteMutate({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    const me = session.itemId;
    return {
      author: { id: { equals: me } },
    };
  },
  // Connect customizable forms — FormDefinition mutate.
  // Admins (canManageUsers) can manage any definition. Users with
  // canManageForms can manage scope=organization definitions for orgs
  // they are members of. Class creators, Class.mentors, and board
  // creator/author/collaborators can manage scope=project_board
  // definitions on class template boards and scope=class definitions
  // for their class (teacher form wizard).
  formDefinitionMutate({ session }: ListAccessArgs) {
    return formDefinitionMutateFilter(session);
  },
  // FormCard mutate inherits the same rule via the parent definition.
  formCardMutate({ session }: ListAccessArgs) {
    const filter = formDefinitionMutateFilter(session);
    if (filter === true || filter === false) return filter;
    return {
      OR: filter.OR.map((clause: Record<string, unknown>) => ({
        definition: clause,
      })),
    };
  },
  // FormField mutate inherits via card.definition.
  formFieldMutate({ session }: ListAccessArgs) {
    const filter = formDefinitionMutateFilter(session);
    if (filter === true || filter === false) return filter;
    return {
      OR: filter.OR.map((clause: Record<string, unknown>) => ({
        card: { definition: clause },
      })),
    };
  },
  async formCardCreate({ session, context, inputData }: ListAccessArgs) {
    return canCreateFormCard({ session, context, inputData });
  },
  async formFieldCreate({ session, context, inputData }: ListAccessArgs) {
    return canCreateFormField({ session, context, inputData });
  },
  // Template-scoped milestones: admins, canManageForms, or class staff /
  // board collaborators on a non-platform class template board.
  milestoneMutate({ session }: ListAccessArgs) {
    if (!isSignedIn({ session })) return false;
    if (permissions.canManageUsers({ session })) return true;
    if (permissions.canManageForms({ session })) return true;
    const me = session.itemId;
    return {
      scope: { equals: "template" },
      templateBoard: classTemplateBoardFilter(me),
    };
  },
  async milestoneCreate({ session, context, inputData }: ListAccessArgs) {
    return canCreateTemplateMilestone({ session, context, inputData });
  },
  async formDefinitionCreate({ session, context, inputData }: ListAccessArgs) {
    return canCreateScopedFormDefinition({ session, context, inputData });
  },
  // For mutate operations on the above lists: only the owner or admin.
  // The relevant owner-field name is passed via closure.
  connectOwnerMutate(ownerField: string) {
    return function ({ session, item }: ListAccessArgs) {
      if (!isSignedIn({ session })) return false;
      if (permissions.canManageUsers({ session })) return true;
      // item access fires per item; ownerField is e.g. "submitterId" / "respondentId" / "raterId" / "studentId"
      if (item && item[ownerField] === session.itemId) return true;
      return false;
    };
  },
};

export const CLASS_TEMPLATE_BOARD_ACCESS_QUERY = `
  id
  isTemplate
  creator { id }
  author { id }
  collaborators { id }
  templateForClasses { id creator { id } teachingTeam { id } mentors { id } }
  templatesForClass { id creator { id } teachingTeam { id } mentors { id } }
`;

const FORM_DEFINITION_ACCESS_QUERY = `
  id
  scope
  organization { members { id } }
  class { creator { id } teachingTeam { id } mentors { id } }
  proposalBoard {
    ${CLASS_TEMPLATE_BOARD_ACCESS_QUERY}
  }
`;

type ClassLink = {
  id?: string | null;
  creator?: { id?: string | null } | null;
  teachingTeam?: { id?: string | null }[] | null;
  mentors?: { id?: string | null }[] | null;
};

export type ClassTemplateBoardAccessShape = {
  id?: string | null;
  isTemplate?: boolean | null;
  creator?: { id?: string | null } | null;
  author?: { id?: string | null } | null;
  collaborators?: { id?: string | null }[] | null;
  templateForClasses?: ClassLink[] | null;
  templatesForClass?: ClassLink[] | null;
};

function getLinkedClasses(
  board: ClassTemplateBoardAccessShape | null | undefined
) {
  return [
    ...(board?.templateForClasses || []),
    ...(board?.templatesForClass || []),
  ];
}

/** True when the board is used as a class template (not a platform library board). */
export function isClassTemplateBoardAccess(
  board: ClassTemplateBoardAccessShape | null | undefined
) {
  if (!board || board.isTemplate) return false;
  return getLinkedClasses(board).length > 0;
}

/**
 * Class creator, Class.mentors, or board creator/author/collaborator may mutate
 * class-template milestones and project_board review forms. Platform isTemplate
 * boards are never allowed here.
 */
export function canMutateClassTemplateBoard(
  userId: string | null | undefined,
  board: ClassTemplateBoardAccessShape | null | undefined
) {
  if (!userId || !isClassTemplateBoardAccess(board)) return false;
  if (board!.creator?.id === userId) return true;
  if (board!.author?.id === userId) return true;
  if ((board!.collaborators || []).some((c) => c?.id === userId)) return true;
  return getLinkedClasses(board).some(
    (klass) =>
      klass?.creator?.id === userId ||
      (klass?.teachingTeam || []).some((m) => m?.id === userId) ||
      (klass?.mentors || []).some((m) => m?.id === userId)
  );
}

/**
 * Prisma/Keystone filter for ProposalBoard rows the user may treat as
 * class templates: not isTemplate, and either class creator/mentor or
 * board creator/author/collaborator.
 */
function classTemplateBoardFilter(me: string) {
  const classStaffSomeFilter = classStaffSome(me);
  return {
    AND: [
      { isTemplate: { equals: false } },
      {
        OR: [
          { creator: { id: { equals: me } } },
          { author: { id: { equals: me } } },
          { collaborators: { some: { id: { equals: me } } } },
          { templateForClasses: { some: classStaffSomeFilter } },
          { templatesForClass: { some: classStaffSomeFilter } },
        ],
      },
      {
        OR: [
          { templateForClasses: { some: {} } },
          { templatesForClass: { some: {} } },
        ],
      },
    ],
  };
}

function projectBoardFormScopeFilter(me: string) {
  return {
    scope: { equals: "project_board" },
    proposalBoard: classTemplateBoardFilter(me),
  };
}

function classFormScopeFilter(me: string) {
  return {
    scope: { equals: "class" },
    class: classStaffSome(me),
  };
}

function organizationFormScopeFilter(me: string) {
  return {
    scope: { equals: "organization" },
    organization: { members: { some: { id: { equals: me } } } },
  };
}

function formDefinitionMutateFilter(session?: ListAccessArgs["session"]) {
  if (!isSignedIn({ session })) return false;
  if (permissions.canManageUsers({ session })) return true;
  const me = session!.itemId;
  const orFilters: Record<string, unknown>[] = [
    projectBoardFormScopeFilter(me),
    classFormScopeFilter(me),
  ];
  if (permissions.canManageForms({ session })) {
    orFilters.unshift(organizationFormScopeFilter(me));
  }
  return { OR: orFilters };
}

export function canMutateFormDefinition(
  session: ListAccessArgs["session"],
  definition: {
    scope?: string | null;
    organization?: { members?: { id?: string | null }[] | null } | null;
    class?: {
      creator?: { id?: string | null } | null;
      mentors?: { id?: string | null }[] | null;
    } | null;
    proposalBoard?: ClassTemplateBoardAccessShape | null;
  } | null
) {
  if (!session?.itemId || !definition) return false;
  if (permissions.canManageUsers({ session })) return true;
  const me = session.itemId;
  if (
    definition.scope === "organization" &&
    permissions.canManageForms({ session })
  ) {
    return (definition.organization?.members || []).some(
      (member) => member?.id === me
    );
  }
  if (definition.scope === "class") {
    if (definition.class?.creator?.id === me) return true;
    return (definition.class?.mentors || []).some(
      (mentor) => mentor?.id === me
    );
  }
  if (definition.scope === "project_board") {
    return canMutateClassTemplateBoard(me, definition.proposalBoard);
  }
  return false;
}

async function loadClassTemplateBoard(
  context: any,
  boardId: string | null | undefined
) {
  if (!boardId || !context) return null;
  // Sudo: the class links only feed the permission decision. Read as the
  // caller, a board collaborator outside the linked class would not see them
  // and the board would look like it is no class template.
  return context.sudo().query.ProposalBoard.findOne({
    where: { id: boardId },
    query: CLASS_TEMPLATE_BOARD_ACCESS_QUERY,
  });
}

async function canCreateTemplateMilestone({
  session,
  context,
  inputData,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (permissions.canManageUsers({ session })) return true;
  if (permissions.canManageForms({ session })) return true;

  const scope = inputData?.scope ?? "global";
  if (scope !== "template") return false;

  const boardId = inputData?.templateBoard?.connect?.id;
  const board = await loadClassTemplateBoard(context, boardId);
  return canMutateClassTemplateBoard(session.itemId, board);
}

async function canCreateScopedFormDefinition({
  session,
  context,
  inputData,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (permissions.canManageUsers({ session })) return true;

  const scope = inputData?.scope ?? "global";
  if (scope === "global") return false;

  if (scope === "organization") {
    if (!permissions.canManageForms({ session })) return false;
    const orgId = inputData?.organization?.connect?.id;
    if (!orgId || !context) return false;
    const org = await context.query.Organization.findOne({
      where: { id: orgId },
      query: "id members { id }",
    });
    return (org?.members || []).some(
      (member: { id?: string }) => member?.id === session.itemId
    );
  }

  if (scope === "class") {
    const classId = inputData?.class?.connect?.id;
    if (!classId || !context) return false;
    const klass = await context.query.Class.findOne({
      where: { id: classId },
      query: "id creator { id } teachingTeam { id } mentors { id }",
    });
    if (!klass) return false;
    if (klass.creator?.id === session.itemId) return true;
    if (
      (klass.teachingTeam || []).some(
        (m: { id?: string }) => m?.id === session.itemId
      )
    ) {
      return true;
    }
    return (klass.mentors || []).some(
      (m: { id?: string }) => m?.id === session.itemId
    );
  }

  if (scope === "project_board") {
    const boardId = inputData?.proposalBoard?.connect?.id;
    const board = await loadClassTemplateBoard(context, boardId);
    return canMutateClassTemplateBoard(session.itemId, board);
  }

  return false;
}

async function canCreateFormCard({
  session,
  context,
  inputData,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (permissions.canManageUsers({ session })) return true;
  const definitionId = inputData?.definition?.connect?.id;
  if (!definitionId || !context) {
    return !!permissions.canManageForms({ session });
  }
  // Sudo: only feeds canMutateFormDefinition (see loadClassTemplateBoard).
  const definition = await context.sudo().query.FormDefinition.findOne({
    where: { id: definitionId },
    query: FORM_DEFINITION_ACCESS_QUERY,
  });
  return canMutateFormDefinition(session, definition);
}

async function canCreateFormField({
  session,
  context,
  inputData,
}: ListAccessArgs) {
  if (!session?.itemId) return false;
  if (permissions.canManageUsers({ session })) return true;
  const cardId = inputData?.card?.connect?.id;
  if (!cardId || !context) {
    return !!permissions.canManageForms({ session });
  }
  // Sudo: only feeds canMutateFormDefinition (see loadClassTemplateBoard).
  const card = await context.sudo().query.FormCard.findOne({
    where: { id: cardId },
    query: `definition { ${FORM_DEFINITION_ACCESS_QUERY} }`,
  });
  return canMutateFormDefinition(session, card?.definition);
}
