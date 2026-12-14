// Which consent protocols students can copy and attach to their studies.
// Mirrors keystone/lib/consentProtocols.js (the server enforces the same
// rules when a study is saved); keep the two in sync.
//
// A class picks a level (Class.settings.consentProtocolLevel). At the
// editable levels it may also let students write one protocol of their own
// (Class.settings.studentsWriteOwnConsent). A study in several classes
// follows the most conservative of them, rule by rule.

import { isStudentUser } from "./consentTypes";

export const CONSENT_LEVELS = [
  {
    value: "off",
    label: "Off",
    description: "Students can't attach consent protocols to their studies.",
  },
  {
    value: "team-locked",
    label: "Teaching team protocols, no edits",
    description:
      "Students copy protocols the teaching team shared with the class. Copies can't be edited and are approved at once.",
  },
  {
    value: "team-editable",
    label: "Teaching team protocols, edits allowed",
    description:
      "Students copy protocols the teaching team shared and may edit them. Edited copies need teacher approval.",
  },
  {
    value: "team-public-locked",
    label: "Teaching team and public protocols, no edits",
    description:
      "Students also copy public protocols. Copies can't be edited and are approved at once.",
  },
  {
    value: "team-public-editable",
    label: "Teaching team and public protocols, edits allowed",
    description:
      "Students also copy public protocols and may edit them. Edited copies need teacher approval.",
  },
];

const LEVEL_VALUES = CONSENT_LEVELS.map((level) => level.value);

const idOf = (item) => (item?.id ? String(item.id) : "");
const idsOf = (items) => (items || []).map(idOf).filter(Boolean);

export function classConsentLevel(klass) {
  const level = klass?.settings?.consentProtocolLevel;
  return LEVEL_VALUES.includes(level) ? level : "off";
}

export function levelRules(level) {
  return {
    enabled: level !== "off",
    allowsPublic:
      level === "team-public-locked" || level === "team-public-editable",
    allowsEdits: level === "team-editable" || level === "team-public-editable",
  };
}

// Whether the class lets students write their own protocol: only at the
// editable levels, since that protocol needs teacher review
export function classAllowsOwn(klass) {
  return (
    levelRules(classConsentLevel(klass)).allowsEdits &&
    klass?.settings?.studentsWriteOwnConsent === true
  );
}

// The level's rules plus `allowsOwn`
export function classConsentRules(klass) {
  return {
    ...levelRules(classConsentLevel(klass)),
    allowsOwn: classAllowsOwn(klass),
  };
}

const RULE_KEYS = ["enabled", "allowsPublic", "allowsEdits", "allowsOwn"];

// The rules a study follows, from its classes. `limitedBy` lists the classes
// that make a rule stricter than another class on the study would.
export function studyConsentRules(classes) {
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
  const perClass = list.map((klass) => ({
    klass,
    ...classConsentRules(klass),
  }));
  const rules = Object.fromEntries(
    RULE_KEYS.map((key) => [key, perClass.every((c) => c[key])])
  );
  const limitedBy = [];
  if (list.length > 1) {
    RULE_KEYS.forEach((key) => {
      if (rules[key] || !perClass.some((c) => c[key])) return;
      perClass
        .filter((c) => !c[key])
        .forEach((c) => {
          if (!limitedBy.includes(c.klass)) limitedBy.push(c.klass);
        });
    });
  }
  return { ...rules, limitedBy };
}

export function teachingTeamIds(klass) {
  return [idOf(klass?.creator), ...idsOf(klass?.teachingTeam)].filter(
    Boolean
  );
}

export function isTeachingTeamMember(klass, userId) {
  return !!userId && teachingTeamIds(klass).includes(String(userId));
}

// Shared with the class: linked to it and written by its teaching team
export function isSharedWithClass(consent, klass) {
  return (
    !!idOf(klass) &&
    idOf(consent?.class) === idOf(klass) &&
    teachingTeamIds(klass).includes(idOf(consent?.author))
  );
}

export function isOwnConsent(consent, userId) {
  const id = String(userId || "");
  return (
    !!id &&
    (idOf(consent?.author) === id || idsOf(consent?.collaborators).includes(id))
  );
}

export function isCopy(consent) {
  return !!consent?.copiedFrom?.id || !!consent?.settings?.copy;
}

// The protocol `userId` wrote themselves for `klass` (one per class), if any
export function ownProtocolFor(myConsents, klass, userId) {
  return (myConsents || []).find(
    (c) =>
      !!klass?.id &&
      c?.class?.id === klass.id &&
      c?.author?.id === userId &&
      !isCopy(c)
  );
}

// Whether a student may attach their `consent` to a study with `classes`
export function canStudentAttach(consent, classes, userId) {
  const rules = studyConsentRules(classes);
  if (!rules.enabled || !isOwnConsent(consent, userId)) return false;
  if (!idsOf(classes).includes(idOf(consent?.class))) return false;
  if (consent?.settings?.review?.status !== "approved") return false;
  // a protocol the student wrote: only where every class allows it
  if (!isCopy(consent)) return rules.allowsOwn;
  return !consent?.settings?.copy?.fromPublic || rules.allowsPublic;
}

// Why `user` may not change their protocol `consent` (forms or settings),
// or null when they may:
// - "approved": approved by its class teaching team, locked for everyone
//   else until they reopen it (the server refuses the write too)
// - "noEdits": a student's copy in a class whose level allows no edits
export function consentEditBlock(consent, user) {
  const klass = consent?.class;
  const approved = consent?.settings?.review?.status === "approved";
  if (approved && klass?.id && !isTeachingTeamMember(klass, user?.id)) {
    return "approved";
  }
  if (isStudentUser(user) && isCopy(consent) && klass?.id) {
    if (!levelRules(classConsentLevel(klass)).allowsEdits) return "noEdits";
  }
  return null;
}

// Students are gated by their classes' level; everyone else is not
export function isGatedUser(user) {
  return isStudentUser(user);
}

export const COPY_STATES = {
  same: "Same as the shared version",
  edited: "Edited",
  "edited-source-changed": "Edited, and the shared version changed since",
};

export const REVIEW_STATUSES = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  reopened: "Reopened",
};

export function reviewStatusOf(consent) {
  return consent?.settings?.review?.status || "draft";
}
