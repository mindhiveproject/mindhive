// Which consent protocols students can copy and attach to their studies.
// Mirrors keystone/lib/consentProtocols.js (the server enforces the same
// rules when a study is saved); keep the two in sync.
//
// A class picks a level (Class.settings.consentProtocolLevel). A study in
// several classes follows the most conservative of them, rule by rule.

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

// The rules a study follows, from its classes. `limitedBy` lists the classes
// that make a rule stricter than another class on the study would.
export function studyConsentRules(classes) {
  const list = (classes || []).filter((klass) => idOf(klass));
  if (list.length === 0) {
    return {
      enabled: false,
      allowsPublic: false,
      allowsEdits: false,
      limitedBy: [],
    };
  }
  const perClass = list.map((klass) => ({
    klass,
    ...levelRules(classConsentLevel(klass)),
  }));
  const rules = {
    enabled: perClass.every((c) => c.enabled),
    allowsPublic: perClass.every((c) => c.allowsPublic),
    allowsEdits: perClass.every((c) => c.allowsEdits),
  };
  const limitedBy = [];
  if (list.length > 1) {
    ["enabled", "allowsPublic", "allowsEdits"].forEach((key) => {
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

// Whether a student may attach their `consent` to a study with `classes`
export function canStudentAttach(consent, classes, userId) {
  const rules = studyConsentRules(classes);
  if (!rules.enabled || !isOwnConsent(consent, userId)) return false;
  if (!idsOf(classes).includes(idOf(consent?.class))) return false;
  if (consent?.settings?.review?.status !== "approved") return false;
  if (isCopy(consent)) {
    return !consent?.settings?.copy?.fromPublic || rules.allowsPublic;
  }
  return rules.allowsEdits;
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
