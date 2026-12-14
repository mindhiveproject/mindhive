// Who may change the collaborators of a project board or a study, when it
// belongs to a class. One class setting per kind, toggled in the
// collaborators grid of the teacher class page's Settings tab:
// Class.settings.studentsManageBoardCollaborators and
// studentsManageStudyCollaborators. Off unless set to true; a class that has
// neither falls back to the older shared studentsManageCollaborators. The same
// rule as canManagePeople in frontend/lib/studyBoardLinks.js, enforced here
// so the API cannot skip it.
//
// - Admins and the staff (creator, teaching team, mentors) of one of the
//   object's classes always may.
// - With no class, people on the object may (and a new object's maker).
// - In a class, people on the object may only when one of its classes turns
//   the setting on.
// - Anyone may add or remove themselves (joining, leaving a project), and an
//   unchanged list (a save that resends it) is no change.
// - `preApproved` people may be added regardless: e.g. a new study takes its
//   board's team, which the class already let onto the board.
//
// Kept free of Keystone so it can be tested alone; loadCollaboratorCheck
// below reads the data for the list hooks.

const {
  PERMISSION_KEYS,
  CLASS_FIELDS,
  idOf,
  idsOf,
  studentPermission,
  isClassStaff,
} = require("./studentPermissions");

const KIND_KEYS = {
  board: PERMISSION_KEYS.boardCollaborators,
  study: PERMISSION_KEYS.studyCollaborators,
  consent: PERMISSION_KEYS.consentCollaborators,
};

/** Does the class let its students manage collaborators on this kind? */
function studentsManageCollaborators(klass, kind) {
  return studentPermission(klass, KIND_KEYS[kind]);
}

/** Relationship input → one id list ({ connect } / { disconnect } / { set }). */
function inputIds(value) {
  if (!value) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((x) => (x?.id ? String(x.id) : "")).filter(Boolean);
}

/**
 * Who a collaborators input adds and removes, given the current list.
 * `input` is the GraphQL relationship input: { connect, disconnect, set }.
 */
function collaboratorChange(currentIds, input) {
  const current = new Set((currentIds || []).map(String));
  if (!input) return { added: [], removed: [] };
  if (input.set !== undefined) {
    const next = new Set(inputIds(input.set));
    return {
      added: [...next].filter((id) => !current.has(id)),
      removed: [...current].filter((id) => !next.has(id)),
    };
  }
  return {
    added: inputIds(input.connect).filter((id) => !current.has(id)),
    removed: inputIds(input.disconnect).filter((id) => current.has(id)),
  };
}

/**
 * May `me` make this change? `classes` are the object's classes with
 * { id, settings, creator, teachingTeam, mentors }. `onObject` says whether
 * `me` works on it (author, creator, collaborator; true for a new object).
 * `kind` is "board" or "study".
 */
function mayChangeCollaborators({
  kind,
  me,
  isAdmin = false,
  classes = [],
  onObject = false,
  added = [],
  removed = [],
  preApproved = [],
}) {
  const self = String(me || "");
  const approved = new Set([self, ...preApproved.map(String)]);
  const others = [
    ...added.filter((id) => !approved.has(String(id))),
    ...removed.filter((id) => String(id) !== self),
  ];
  if (!others.length) return true;
  if (isAdmin) return true;
  if (!self) return false;
  if (classes.some((klass) => isClassStaff(klass, self))) return true;
  if (!onObject) return false;
  if (!classes.length) return true;
  return classes.some((klass) => studentsManageCollaborators(klass, kind));
}

/**
 * The check for a ProposalBoard or Study `collaborators` field hook. Returns
 * an error message, or null when the change is allowed (or there is none).
 * `list` is "ProposalBoard" or "Study".
 */
async function loadCollaboratorCheck({
  list,
  operation,
  inputData,
  item,
  context,
  isAdmin,
}) {
  const input = inputData?.collaborators;
  if (!input) return null;
  const session = context.session;
  // Internal writes without a session (seeds, scripts) pass.
  if (!session?.itemId) return null;
  const me = String(session.itemId);
  const sudo = context.sudo();

  let current = null;
  if (operation === "update" && item?.id) {
    current = await sudo.query[list].findOne({
      where: { id: String(item.id) },
      query:
        list === "ProposalBoard"
          ? "author { id } creator { id } collaborators { id } usedInClass { id }"
          : list === "Consent"
          ? "author { id } collaborators { id } class { id }"
          : "author { id studentIn { id } } collaborators { id studentIn { id } } classes { id }",
    });
  }
  const { added, removed } = collaboratorChange(
    idsOf(current?.collaborators),
    input
  );
  if (!added.filter((id) => id !== me).length && !removed.filter((id) => id !== me).length) {
    return null;
  }

  const classIds = new Set();
  let onObject = operation === "create";
  let preApproved = [];
  if (list === "Consent") {
    // a protocol's class decides (its teaching team reviews it)
    const klass = inputData?.class?.connect?.id ?? current?.class?.id ?? null;
    if (klass) classIds.add(String(klass));
    if (current) {
      onObject = [idOf(current.author), ...idsOf(current.collaborators)].includes(me);
    }
  } else if (list === "ProposalBoard") {
    const used =
      inputData?.usedInClass?.connect?.id ?? current?.usedInClass?.id ?? null;
    if (used) classIds.add(String(used));
    if (current) {
      onObject = [
        idOf(current.author),
        idOf(current.creator),
        ...idsOf(current.collaborators),
      ].includes(me);
    }
  } else {
    // A study's classes for its teachers: the classes it is linked to and
    // the classes its author and collaborators are students in (as
    // studyClasses in frontend/lib/studyBoardLinks.js).
    for (const id of inputIds(inputData?.classes?.connect)) classIds.add(id);
    for (const id of inputIds(inputData?.classes?.set)) classIds.add(id);
    if (current) {
      for (const c of current.classes || []) classIds.add(idOf(c));
      for (const c of current.author?.studentIn || []) classIds.add(idOf(c));
      for (const p of current.collaborators || []) {
        for (const c of p.studentIn || []) classIds.add(idOf(c));
      }
      onObject = [idOf(current.author), ...idsOf(current.collaborators)].includes(
        me
      );
    } else {
      const maker = await sudo.query.Profile.findOne({
        where: { id: me },
        query: "studentIn { id }",
      });
      for (const c of maker?.studentIn || []) classIds.add(idOf(c));
      // A new study takes the team of the boards its maker works on (the
      // study connector copies the board's collaborators onto it).
      const boards = await sudo.query.ProposalBoard.findMany({
        where: {
          OR: [
            { author: { id: { equals: me } } },
            { creator: { id: { equals: me } } },
            { collaborators: { some: { id: { equals: me } } } },
          ],
        },
        query: "author { id } creator { id } collaborators { id }",
      });
      preApproved = boards.flatMap((b) => [
        idOf(b.author),
        idOf(b.creator),
        ...idsOf(b.collaborators),
      ]);
    }
  }
  classIds.delete("");

  const classes = classIds.size
    ? await sudo.query.Class.findMany({
        where: { id: { in: [...classIds] } },
        query: CLASS_FIELDS,
      })
    : [];

  const allowed = mayChangeCollaborators({
    kind: list === "ProposalBoard" ? "board" : list === "Consent" ? "consent" : "study",
    me,
    isAdmin,
    classes,
    onObject,
    added,
    removed,
    preApproved: preApproved.filter(Boolean),
  });
  return allowed
    ? null
    : "Your class does not let students change collaborators. Ask your teacher to add or remove people.";
}

module.exports = {
  studentsManageCollaborators,
  collaboratorChange,
  mayChangeCollaborators,
  loadCollaboratorCheck,
};
