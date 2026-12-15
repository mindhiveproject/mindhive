// Rules for attaching consent protocols to a student's study. Kept free of
// Keystone so they can be tested alone; Consent.ts, Study.ts and
// mutations/consentCopy.ts load the data and call these.
// Keep in sync with frontend/components/Dashboard/Consent/consentProtocolLevel.js.
//
// - A class picks a level (Class.settings.consentProtocolLevel):
//     off                   students attach nothing
//     team-locked           copy teaching-team protocols, no edits
//     team-editable         copy teaching-team protocols, edits reviewed
//     team-public-locked    also copy public protocols, no edits
//     team-public-editable  also copy public protocols, edits reviewed
// - A study in several classes follows the most conservative of them, rule
//   by rule: off if any class is off, public only if every class allows it,
//   edits only if every class allows them.
// - Students never attach an original: they copy it, and attach their own
//   copy once it is approved for one of the study's classes. A locked copy
//   is approved when it is made.
// - At the editable levels a class may also let students write a protocol
//   of their own (Class.settings.studentsWriteOwnConsent): one per student
//   and class, linked to it for good, reviewed like an edited copy.
// - "Shared by the teaching team" = written by the class creator or a
//   teaching-team member and linked to the class.

const CONSENT_LEVELS = [
  "off",
  "team-locked",
  "team-editable",
  "team-public-locked",
  "team-public-editable",
];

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

function classConsentLevel(klass) {
  const level = decodeJson(klass?.settings)?.consentProtocolLevel;
  return CONSENT_LEVELS.includes(level) ? level : "off";
}

function levelRules(level) {
  return {
    enabled: level !== "off",
    allowsPublic: level === "team-public-locked" || level === "team-public-editable",
    allowsEdits: level === "team-editable" || level === "team-public-editable",
  };
}

// The level's rules plus `allowsOwn`: students may write one protocol of
// their own. Only at the editable levels, since it needs teacher review.
function classConsentRules(klass) {
  const rules = levelRules(classConsentLevel(klass));
  const settings = decodeJson(klass?.settings) || {};
  return {
    ...rules,
    allowsOwn: rules.allowsEdits && settings.studentsWriteOwnConsent === true,
  };
}

const RULE_KEYS = ["enabled", "allowsPublic", "allowsEdits", "allowsOwn"];

// The rules a study follows, from its classes. `limitedBy` names the classes
// that make a rule stricter than another class on the study would.
function studyConsentRules(classes) {
  const list = (classes || []).filter((klass) => idOf(klass));
  if (list.length === 0) {
    return {
      enabled: false,
      allowsPublic: false,
      allowsEdits: false,
      allowsOwn: false,
      limitedBy: [],
    };
  }
  const perClass = list.map((klass) => ({ klass, ...classConsentRules(klass) }));
  const rules = Object.fromEntries(
    RULE_KEYS.map((key) => [key, perClass.every((c) => c[key])])
  );
  const limitedBy = [];
  if (list.length > 1) {
    for (const key of RULE_KEYS) {
      if (rules[key] || !perClass.some((c) => c[key])) continue;
      perClass
        .filter((c) => !c[key])
        .forEach((c) => {
          if (!limitedBy.includes(c.klass)) limitedBy.push(c.klass);
        });
    }
  }
  return { ...rules, limitedBy };
}

function teachingTeamIds(klass) {
  return [idOf(klass?.creator), ...idsOf(klass?.teachingTeam)].filter(Boolean);
}

function isStudentPermissionList(names) {
  return (
    names.includes("STUDENT") &&
    !names.some((name) => ["ADMIN", "TEACHER", "MENTOR", "SCIENTIST"].includes(name))
  );
}

function isStudentSession(session) {
  const names = (session?.data?.permissions || []).map((p) => p?.name);
  return isStudentPermissionList(names);
}

// Shared with the class: linked to it and written by its teaching team
function isSharedWithClass(consent, klass) {
  return (
    !!idOf(klass) &&
    idOf(consent?.class) === idOf(klass) &&
    teachingTeamIds(klass).includes(idOf(consent?.author))
  );
}

// Whether a student may copy `source` into `klass`. Returns
// { ok, fromPublic, reason }.
function checkCopyRequest({ source, klass, userId }) {
  if (!source) return { ok: false, reason: "This consent protocol could not be found." };
  if (!idsOf(klass?.students).includes(String(userId))) {
    return { ok: false, reason: "Only students of this class can copy its protocols." };
  }
  const rules = levelRules(classConsentLevel(klass));
  if (!rules.enabled) {
    return { ok: false, reason: "Consent protocols are turned off for this class." };
  }
  if (isSharedWithClass(source, klass)) return { ok: true, fromPublic: false, rules };
  if (source.public && rules.allowsPublic) return { ok: true, fromPublic: true, rules };
  return { ok: false, reason: "This protocol isn't shared with your class." };
}

// Whether a student may write a protocol of their own linked to `klass`,
// which `existingOwn` of theirs already are. Returns { ok, reason }.
function checkOwnProtocol({ klass, userId, existingOwn }) {
  if (!klass) return { ok: false, reason: "Link your protocol to your class." };
  if (!idsOf(klass?.students).includes(String(userId))) {
    return { ok: false, reason: "You can only link a protocol to a class you're in." };
  }
  if (!classConsentRules(klass).allowsOwn) {
    return {
      ok: false,
      reason: "This class doesn't let students write their own protocol: copy one your teaching team shared.",
    };
  }
  if (existingOwn > 0) {
    return {
      ok: false,
      reason: "You already wrote a protocol for this class. Open it from your protocols to keep working on it.",
    };
  }
  return { ok: true };
}

// Settings of a new copy. `sections` is the section snapshot an approved
// protocol renders from (consentReview.ts).
function copySettings({ source, locked, fromPublic, now, sections }) {
  const sourceSettings = decodeJson(source?.settings) || {};
  const settings = {
    ...(sourceSettings.eligibility ? { eligibility: sourceSettings.eligibility } : {}),
    ...(sourceSettings.parentPermission
      ? { parentPermission: sourceSettings.parentPermission }
      : {}),
    copy: {
      copiedAt: now,
      fromPublic: !!fromPublic,
      locked: !!locked,
    },
  };
  if (locked) {
    settings.review = {
      status: "approved",
      autoApproved: true,
      reviewedAt: now,
      sections: sections || {},
    };
  }
  return settings;
}

function isOwner(consent, userId) {
  const id = String(userId || "");
  return (
    !!id &&
    (idOf(consent?.author) === id || idsOf(consent?.collaborators).includes(id))
  );
}

// Whether a student may attach `consent` to a study whose classes are
// `classes`. Returns { ok, reason }.
function checkStudentAttach({ consent, classes, userId }) {
  const title = consent?.title ? `"${consent.title}"` : "This protocol";
  const rules = studyConsentRules(classes);
  if (!rules.enabled) {
    return { ok: false, reason: "Consent protocols are turned off for one of this study's classes." };
  }
  if (!isOwner(consent, userId)) {
    return { ok: false, reason: `${title} isn't yours: copy it first, then attach your copy.` };
  }
  if (!idsOf(classes).includes(idOf(consent?.class))) {
    return { ok: false, reason: `${title} is linked to another class.` };
  }
  const settings = decodeJson(consent?.settings) || {};
  if (settings.review?.status !== "approved") {
    return { ok: false, reason: `${title} hasn't been approved by your teacher yet.` };
  }
  const isCopy = !!idOf(consent?.copiedFrom) || !!settings.copy;
  if (isCopy && settings.copy?.fromPublic && !rules.allowsPublic) {
    return { ok: false, reason: `${title} comes from a public protocol, which this study's classes don't allow.` };
  }
  // a protocol the student wrote: only where every class allows it
  if (!isCopy && !rules.allowsOwn) {
    return {
      ok: false,
      reason: `${title} isn't a copy of a protocol your teaching team shared, and this study's classes don't allow protocols written by students.`,
    };
  }
  return { ok: true };
}

// "same" | "edited" | "edited-source-changed" | null (not a copy)
function copyStateOf({ settings, copiedFromId, sourceUpdatedAt }) {
  const copy = decodeJson(settings)?.copy;
  if (!copy && !copiedFromId) return null;
  if (!copy?.editedAt) return copiedFromId ? "same" : "edited";
  if (sourceUpdatedAt && new Date(sourceUpdatedAt) > new Date(copy.editedAt)) {
    return "edited-source-changed";
  }
  return "edited";
}

function sameJson(a, b) {
  return JSON.stringify(decodeJson(a) ?? null) === JSON.stringify(decodeJson(b) ?? null);
}

// Ids a relationship input connects, from `connect` or `set`
function relationInputIds(input) {
  if (!input) return [];
  const pick = (value) => [value || []].flat().map((v) => v?.id).filter(Boolean).map(String);
  return [...pick(input.connect), ...pick(input.set)];
}

module.exports = {
  CONSENT_LEVELS,
  decodeJson,
  classConsentLevel,
  levelRules,
  classConsentRules,
  studyConsentRules,
  teachingTeamIds,
  isStudentSession,
  isSharedWithClass,
  checkCopyRequest,
  checkOwnProtocol,
  copySettings,
  checkStudentAttach,
  copyStateOf,
  sameJson,
  relationInputIds,
};
