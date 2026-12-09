// One project board per class template per student, unless the class allows
// more. Teachers toggle it in the collaborators grid of the class Settings tab
// (Class.settings.allowStudentMultipleBoardsPerTemplate, off unless set).
//
// - A student "has a board" for template T in class C when they are the
//   author of a ProposalBoard with usedInClass = C and clonedFrom = T. Boards
//   they only collaborate on do not count.
// - Only new boards are blocked: extra boards made before the rule stay.
// - Admins and the class's staff (creator, teaching team, mentors) are never
//   limited.
//
// Kept free of Keystone so it can be tested alone; loadBoardLimitCheck below
// reads the data for copyProposalBoard and the ProposalBoard create hook.

const {
  PERMISSION_KEYS,
  CLASS_FIELDS,
  studentPermission,
  isClassStaff,
} = require("./studentPermissions");

const BOARD_LIMIT_ERROR =
  "You already have a project board from this template in this class. Open that board instead, or ask your teacher to allow more than one.";

/**
 * May `me` make another board from a template in `klass`, given how many
 * boards from it they already authored there (`existingCount`)? Returns an
 * error message, or null when allowed.
 */
function boardLimitError({ me, isAdmin = false, klass, existingCount = 0 }) {
  if (isAdmin || !klass) return null;
  if (isClassStaff(klass, me)) return null;
  if (studentPermission(klass, PERMISSION_KEYS.multipleBoardsPerTemplate)) {
    return null;
  }
  return existingCount > 0 ? BOARD_LIMIT_ERROR : null;
}

/**
 * Reads the class and the author's existing boards, then applies
 * boardLimitError. `authorId` is who will author the new board (defaults to
 * the caller). Runs as sudo: a student may not read the class's settings.
 */
async function loadBoardLimitCheck({
  context,
  classId,
  templateId,
  authorId,
  isAdmin = false,
}) {
  const me = context.session?.itemId ? String(context.session.itemId) : "";
  if (!me || !classId || !templateId || isAdmin) return null;
  const sudo = context.sudo();
  const klass = await sudo.query.Class.findOne({
    where: { id: String(classId) },
    query: CLASS_FIELDS,
  });
  if (!klass) return null;
  // Staff and classes that allow more need no count.
  if (boardLimitError({ me, klass, existingCount: 1 }) === null) return null;
  const existingCount = await sudo.db.ProposalBoard.count({
    where: {
      author: { id: { equals: String(authorId || me) } },
      usedInClass: { id: { equals: String(classId) } },
      clonedFrom: { id: { equals: String(templateId) } },
    },
  });
  return boardLimitError({ me, klass, existingCount });
}

module.exports = { BOARD_LIMIT_ERROR, boardLimitError, loadBoardLimitCheck };
