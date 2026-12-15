// What students may do in a class: one boolean per permission in
// Class.settings, set by teachers in the class Settings tab's sharing and
// collaborators grids (frontend/lib/classStudentPermissions.js mirrors these
// keys and defaults). Kept free of Keystone so it can be tested alone.

const PERMISSION_KEYS = {
  boardCollaborators: "studentsManageBoardCollaborators",
  studyCollaborators: "studentsManageStudyCollaborators",
  journalSharing: "allowStudentJournalSharing",
  journalCollaborators: "studentsManageJournalCollaborators",
  consentCollaborators: "studentsManageConsentCollaborators",
  datasetSharing: "allowStudentDatasetSharing",
  multipleBoardsPerTemplate: "allowStudentMultipleBoardsPerTemplate",
};

// Unset permissions are off, except dataset sharing: datasets were always
// shared with their study and board team, so a class keeps that until a
// teacher turns it off.
const DEFAULTS = {
  allowStudentDatasetSharing: true,
};

// Older classes have one key for board and study collaborators; a kind's own
// key wins once a teacher sets it.
const LEGACY_FALLBACK = {
  studentsManageBoardCollaborators: "studentsManageCollaborators",
  studentsManageStudyCollaborators: "studentsManageCollaborators",
};

const idOf = (item) => (item?.id ? String(item.id) : "");
const idsOf = (items) => (items || []).map(idOf).filter(Boolean);

// On SQLite (development) json fields can arrive as strings.
function decodeJson(value) {
  if (typeof value !== "string") return value || null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** Is the permission stored under `key` on for this class? */
function studentPermission(klass, key) {
  const settings = decodeJson(klass?.settings) || {};
  const value = settings[key];
  if (typeof value === "boolean") return value;
  const legacy = LEGACY_FALLBACK[key];
  if (legacy && typeof settings[legacy] === "boolean") return settings[legacy];
  return DEFAULTS[key] === true;
}

/** Creator, teaching team or mentor of the class. */
function isClassStaff(klass, me) {
  if (!me) return false;
  return [
    idOf(klass?.creator),
    ...idsOf(klass?.teachingTeam),
    ...idsOf(klass?.mentors),
  ].includes(String(me));
}

/**
 * May `me` act, under permission `key`, on something that belongs to
 * `classes`? Admins and staff of one of the classes always; with no class,
 * yes; otherwise when one of the classes has the permission on.
 */
function classesAllow({ me, isAdmin = false, classes = [], key }) {
  if (isAdmin) return true;
  if (!classes.length) return true;
  if (classes.some((klass) => isClassStaff(klass, me))) return true;
  return classes.some((klass) => studentPermission(klass, key));
}

const CLASS_FIELDS =
  "id settings creator { id } teachingTeam { id } mentors { id }";

module.exports = {
  PERMISSION_KEYS,
  CLASS_FIELDS,
  idOf,
  idsOf,
  studentPermission,
  isClassStaff,
  classesAllow,
};
