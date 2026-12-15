// What students may do in a class, set by its teachers in the sharing and
// collaborators grids of the class Settings tab
// (ClassPage/StudentPermissionsGrid.js). Each cell is one boolean in
// Class.settings. The server reads the same keys and defaults
// (keystone/lib/studentPermissions.js).

export const STUDENT_PERMISSION_KEYS = {
  boardCollaborators: "studentsManageBoardCollaborators",
  studyCollaborators: "studentsManageStudyCollaborators",
  journalSharing: "allowStudentJournalSharing",
  journalCollaborators: "studentsManageJournalCollaborators",
  consentCollaborators: "studentsManageConsentCollaborators",
  datasetSharing: "allowStudentDatasetSharing",
  // Off: one project board per class template per student.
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

/** Class.settings as an object (it can arrive as a JSON string). */
export function classSettingsObject(settings) {
  if (typeof settings !== "string") return settings || {};
  try {
    return JSON.parse(settings) || {};
  } catch {
    return {};
  }
}

/** Is the student permission stored under `key` on for these settings? */
export function studentPermission(settings, key) {
  const object = classSettingsObject(settings);
  const value = object[key];
  if (typeof value === "boolean") return value;
  const legacy = LEGACY_FALLBACK[key];
  if (legacy && typeof object[legacy] === "boolean") return object[legacy];
  return DEFAULTS[key] === true;
}

/** The collaborators key for a "board" or a "study". */
export const collaboratorsKey = (kind) =>
  kind === "study"
    ? STUDENT_PERMISSION_KEYS.studyCollaborators
    : STUDENT_PERMISSION_KEYS.boardCollaborators;
