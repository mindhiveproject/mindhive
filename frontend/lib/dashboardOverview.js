// Words and links for the dashboard Home overview (components/Dashboard/Home/
// Overview). The server (keystone/lib/dashboardOverview.js) sends codes and
// counts; this file turns a code into an English sentence and a target into a
// URL. ENGLISH is the source for locales/en-us/home.json "overview" (a test
// keeps them equal) and the default every other locale falls back to until it
// is translated.
//
// Run the tests with: node --test lib/dashboardOverview.test.js

const ENGLISH = {
  title: "Overview",
  loading: "Loading your overview…",
  unavailable: "Part of your overview could not be loaded. Try again later.",
  failed: "Your overview could not be loaded. Try again later.",
  nextStep: "Your next step",
  mostUrgent: "Most urgent",
  allClear: "Nothing needs you right now",
  allClearBody:
    "When someone submits work, asks for feedback or a date gets close, it shows up here.",
  needsYou: "Needs you",
  waitingOnOthers: "Waiting on others",
  happening: "What’s happening",
  noActivity: "Nothing new in the last two weeks.",
  yourAreas: "Your areas",
  viewAs: "View as",
  role: {
    all: "All roles",
    student: "Student",
    teacher: "Teacher",
    mentor: "Mentor",
    scientist: "Scientist",
    sponsor: "Sponsor",
    admin: "Admin",
  },
  why: "Why you: {{reason}}",
  someone: "Someone",
  tag: {
    urgent: "Urgent",
    soon: "This week",
    anytime: "Anytime",
    closes: "Closes {{date}}",
    waiting: "Waiting since {{date}}",
  },
  milestone: {
    submitted_as_proposal: "proposal feedback",
    peer_review: "peer feedback",
    data_collection: "data collection",
    project_report: "project report",
  },
  // A project's steps are its own milestones; these name the platform ones.
  // A template's own milestone shows the title its teacher gave it.
  step: {
    submitted_as_proposal: "Proposal",
    peer_review: "Peer feedback",
    data_collection: "Data collection",
    project_report: "Report",
    done: "Done",
  },
  stage: {
    working: "Working",
    inReview: "In review",
    reviewed: "Reviewed",
    collecting: "Collecting",
    completed: "Completed",
    draft: "Draft",
    accepted: "Accepted",
    published: "Published",
    closed: "Closed",
  },
  pipeline: {
    youAreHere: "You are here",
    waitingForFeedback: "Waiting for {{milestone}}",
    attention_one: "1 needs attention",
    attention_other: "{{count}} need attention",
    myProject: {
      title: "Where your project is",
      caption: "{{title}} · {{className}}",
      none: "You have no project in {{className}} yet",
      noProjectNote: "Start or join one from your projects.",
      noMilestones: "This project has no milestones yet, so there are no steps to show.",
    },
    classProjects: {
      title: "Where your class projects are",
      caption_one: "{{template}} · {{place}} · 1 active project",
      caption_other: "{{template}} · {{place}} · {{count}} active projects",
      classes_one: "1 class",
      classes_other: "{{count}} classes",
      otherTemplate: "Other projects",
    },
    studies: {
      title: "Where your studies are",
      caption_one: "1 study",
      caption_other: "{{count}} studies",
    },
    opportunities: {
      title: "Where your opportunities are",
      caption_one: "1 opportunity",
      caption_other: "{{count}} opportunities",
    },
    platform: {
      title: "Across MindHive",
      caption_one: "1 class project created or changed this year",
      caption_other: "{{count}} class projects created or changed this year",
      other_one: "1 more is at a milestone its class added",
      other_other: "{{count}} more are at milestones their classes added",
    },
  },
  // A student's view follows one class and one project in it.
  studentClass: {
    label: "Your class: {{title}}",
    change: "Change class",
    cancel: "Cancel",
  },
  choice: {
    failed: "That did not work. Try again.",
    current: "Main project",
  },
  needs: {
    chooseClass: {
      title: "Which class are you working in now?",
      meta: "Your overview follows the class you choose. You can change it any time.",
      reason: "you are in several classes",
    },
    chooseProject: {
      titleNoMain: "Which project are you working on in {{title}}?",
      metaNoMain: "It becomes your main project for this class, so your teacher sees it too.",
      titleSeveralMain: "Choose one main project in {{title}}",
      metaSeveralMain:
        "Several of your projects are marked as main. The others stop being main projects, also for anyone you share them with.",
      reason: "you have several projects in this class",
    },
    peerFeedbackToGive: {
      title_one: "Give peer feedback on 1 project",
      title_other: "Give peer feedback on {{count}} projects",
      meta: "Feedback Center",
      reason: "peer feedback is open in your class",
      cta: "Review",
    },
    feedbackReceived: {
      title: "Read the new feedback on “{{title}}”",
      meta_one: "1 review in the last two weeks",
      meta_other: "{{count}} reviews in the last two weeks",
      reason: "it is your project",
      cta: "Open",
    },
    assignmentsOpen: {
      title_one: "Start the assignment “{{title}}”",
      title_other: "Start {{count}} assignments",
      meta_one: "Assignment",
      meta_other: "Latest: “{{title}}”",
      reason: "your class published it",
      cta: "Open",
    },
    connectRank: {
      title: "Rank the opportunities in “{{title}}”",
      meta: "Connect",
      reason: "your class is in this round",
      cta: "Rank",
    },
    boardsSubmitted: {
      title_one: "1 project submitted for {{milestone}}",
      title_other: "{{count}} projects submitted for {{milestone}}",
      metaClass: "{{title}}",
      metaClasses: "In {{count}} classes",
      reason: "you teach or mentor the class",
      cta: "Review",
    },
    inactiveProjects: {
      title_one: "1 project has not changed for {{days}} days",
      title_other: "{{count}} projects have not changed for {{days}} days",
      metaClass: "{{title}}",
      metaClasses: "In your classes",
      reason: "they are projects in your class",
      cta: "View",
    },
    consentToReview: {
      title: "Review the consent protocol “{{title}}”",
      meta: "Studies that use it cannot collect data until it is approved",
      reason: "you are on the class’s teaching team",
      cta: "Review",
    },
    taskShares: {
      title_one: "1 task was shared with you",
      title_other: "{{count}} tasks were shared with you",
      meta: "Accept to get your own copy",
      reason: "someone shared it with you",
      cta: "Open",
    },
    studyReviewed: {
      title: "Read the reviews of “{{title}}”",
      meta: "Then start data collection when you are ready",
      reason: "it is your study",
      cta: "Open",
    },
    studyTestLabel: {
      title: "“{{title}}” labels its data as testing",
      meta: "Change the label once real participants take part",
      reason: "it is your study",
      cta: "Check",
    },
    opportunityReturned: {
      title: "Revise “{{title}}”",
      meta_0: "Returned with review notes",
      meta_one: "1 unread review note",
      meta_other: "{{count}} unread review notes",
      reason: "you submitted it",
      cta: "Edit",
    },
    opportunityDraft: {
      title: "Finish and submit “{{title}}”",
      meta: "Draft",
      reason: "it is your draft",
      cta: "Edit",
    },
    opportunitiesToReview: {
      title_one: "1 opportunity is waiting for review",
      title_other: "{{count}} opportunities are waiting for review",
      meta: "Connect review queue",
      reason: "you review Connect opportunities",
      cta: "Review",
    },
    ticketsHigh: {
      title_one: "1 high-priority ticket is open",
      title_other: "{{count}} high-priority tickets are open",
      meta: "Tickets",
      reason: "you manage tickets",
      cta: "Triage",
    },
    ticketsNew: {
      title_one: "1 new ticket to triage",
      title_other: "{{count}} new tickets to triage",
      meta: "Tickets",
      reason: "you manage tickets",
      cta: "Triage",
    },
  },
  waiting: {
    boardSubmitted: "“{{title}}”: waiting for {{milestone}}",
    studyInReview: "“{{title}}”: waiting for reviews",
    opportunityInReview: "“{{title}}”: waiting for review by the MindHive team",
    since: "Since {{date}}",
  },
  activity: {
    submitted: "{{actor}} submitted “{{title}}” for {{milestone}}",
    feedback_one: "New feedback on “{{title}}”",
    feedback_other: "{{count}} new reviews of “{{title}}”",
    participants_one: "1 person took part in “{{title}}”",
    participants_other: "{{count}} people took part in “{{title}}”",
    newAccounts_one: "1 new account in the last {{days}} days",
    newAccounts_other: "{{count}} new accounts in the last {{days}} days",
    platformSubmissions_one: "1 milestone submitted across MindHive in the last {{days}} days",
    platformSubmissions_other:
      "{{count}} milestones submitted across MindHive in the last {{days}} days",
  },
  area: {
    open: "Open",
    studentClasses: { label: "My classes", detail: "Classes you study in" },
    myProjects: { label: "My projects", detail: "Projects you work on" },
    assignments: { label: "Assignments", detail: "Not started yet" },
    staffClasses: {
      label: "My classes",
      detail_one: "1 student",
      detail_other: "{{count}} students",
    },
    classProjects: { label: "Class projects", detail: "Created or changed this year" },
    toReview: { label: "To review", detail: "Submitted projects waiting for feedback" },
    studies: {
      label: "My studies",
      detail_one: "1 collecting data",
      detail_other: "{{count}} collecting data",
    },
    participants: { label: "Participants", detail: "In the last {{days}} days" },
    opportunities: {
      label: "My opportunities",
      detail_one: "1 published",
      detail_other: "{{count}} published",
    },
    matches: { label: "Matched teams", detail: "Active matches" },
    tickets: { label: "Open tickets", detail: "Open, accepted or in progress" },
    opportunitiesToReview: { label: "Opportunities", detail: "Waiting for review" },
    newAccounts: { label: "New accounts", detail: "In the last {{days}} days" },
    activeProjects: { label: "Class projects", detail: "Created or changed this year" },
    startClass: { label: "Start teaching", detail: "Create your first class", cta: "Create a class" },
    startStudy: { label: "Start researching", detail: "Build your first study", cta: "Open Develop" },
    startLearning: { label: "Join a class", detail: "Ask your teacher for the class code", cta: "My classes" },
  },
};

/** The English text at a dotted path, with the plural form for `count`. */
function englishText(path, query = {}) {
  const parts = path.split(".");
  const last = parts.pop();
  let node = ENGLISH;
  for (const part of parts) {
    node = node?.[part];
    if (!node) return undefined;
  }
  if (typeof query.count === "number") {
    // An exact count (`_0`) wins over the plural forms, as in next-translate.
    if (typeof node[`${last}_${query.count}`] === "string") return node[`${last}_${query.count}`];
    const form = node[`${last}_${query.count === 1 ? "one" : "other"}`];
    if (typeof form === "string") return form;
  }
  return typeof node[last] === "string" ? node[last] : undefined;
}

/**
 * The Feedback Center tab for a milestone key, as lib/feedbackCenterTabs.js
 * names them; custom milestones use their own key.
 */
function reviewTab(milestone) {
  return (
    {
      submitted_as_proposal: "proposals",
      peer_review: "inreview",
      project_report: "report",
    }[milestone] || milestone || "proposals"
  );
}

const enc = encodeURIComponent;

/** Where a target from the server opens. Unknown targets open nowhere (null). */
function overviewHref(target) {
  if (!target?.type) return null;
  const { type } = target;
  switch (type) {
    case "board":
      return target.id ? `/builder/projects?selector=${enc(target.id)}` : null;
    case "study":
      if (!target.id) return null;
      return `/builder/studies?selector=${enc(target.id)}${target.tab ? `&tab=${enc(target.tab)}` : ""}`;
    case "reviewList":
      return `/dashboard/review/${enc(reviewTab(target.milestone))}${
        target.classId ? `?class=${enc(target.classId)}` : ""
      }`;
    case "studentClasses":
      return "/dashboard/classes";
    case "studentClass":
      if (!target.code) return "/dashboard/classes";
      return `/dashboard/classes/${enc(target.code)}${target.page ? `?page=${enc(target.page)}` : ""}`;
    case "studentRound":
      if (!target.code) return "/dashboard/classes";
      return `/dashboard/classes/${enc(target.code)}?page=opportunities&round=${enc(target.roundId)}`;
    case "staffClasses":
      return "/dashboard/myclasses";
    case "staffClass": {
      if (!target.code) return "/dashboard/myclasses";
      const query = [`page=${enc(target.page || "dashboard")}`];
      if (target.steps) query.push(`steps=${enc(target.steps)}`);
      return `/dashboard/myclasses/${enc(target.code)}?${query.join("&")}`;
    }
    case "createClass":
      return "/dashboard/myclasses/add";
    case "consent":
      return target.code ? `/dashboard/irb/${enc(target.code)}` : "/dashboard/irb";
    case "develop":
      return `/dashboard/develop/${enc(target.page || "projects")}`;
    case "tasksShared":
      return "/dashboard/develop/tasks?filter=shared";
    case "sponsorOpportunity":
      return target.id
        ? `/dashboard/sponsor-connect/opportunities?op=${enc(target.id)}&tab=proposal`
        : "/dashboard/sponsor-connect/opportunities";
    case "sponsorOpportunities":
      return "/dashboard/sponsor-connect/opportunities";
    case "reviewQueue":
      return "/dashboard/connect/review-queue";
    case "tickets":
      return "/dashboard/tickets";
    case "management":
      return `/dashboard/management/${enc(target.page || "classes")}`;
    default:
      return null;
  }
}

/**
 * How pressing a need is: "urgent" (priority 0), "soon" (1) or "anytime".
 * A due date is shown in place of the label.
 */
/**
 * The steps of a strip. A project strip has the project's own milestones
 * (keys, with a title for a template's own milestone) and then "done"; the
 * other strips have a fixed list of stages.
 */
function pipelineSteps(pipeline) {
  if (Array.isArray(pipeline?.steps)) {
    return [
      ...pipeline.steps.map(({ key, title }) => ({ key, title: title || null, milestone: true })),
      { key: "done", title: null, milestone: true },
    ];
  }
  return (pipeline?.stages || []).map((key) => ({ key, title: null, milestone: false }));
}

function needTone(need) {
  if (need?.priority === 0) return "urgent";
  if (need?.priority === 1) return "soon";
  return "anytime";
}

/**
 * Cards for areas a person has a role in but nothing to show yet: a teacher
 * with no class, a scientist with no study, a student in no class.
 */
function startAreas(overview) {
  const names = overview?.permissions || [];
  const roles = overview?.roles || {};
  const kinds = new Set((overview?.pipelines || []).map((p) => p.kind));
  const cards = [];
  if (names.includes("TEACHER") && !roles.staff) {
    cards.push({ kind: "startClass", role: "staff", target: { type: "createClass" } });
  }
  if ((names.includes("SCIENTIST") || names.includes("RESEARCHER")) && !kinds.has("studies")) {
    cards.push({ kind: "startStudy", role: "scientist", target: { type: "develop", page: "studies" } });
  }
  if (names.includes("STUDENT") && !roles.student) {
    cards.push({ kind: "startLearning", role: "student", target: { type: "studentClasses" } });
  }
  return cards;
}

// The roles the server tags items with, in the order the switcher lists them.
// "staff" is whoever teaches or mentors a class; "everyone" items show in
// every role's view.
const ROLE_ORDER = ["student", "staff", "scientist", "sponsor", "admin"];
const MAX_ACTIVITY = 8;

/** The roles this person can view the overview as, in switcher order. */
function availableRoles(overview) {
  const tagged = new Set(
    [...(overview?.pipelines || []), ...(overview?.areas || []), ...startAreas(overview)]
      .map((item) => item.role)
  );
  return ROLE_ORDER.filter((role) => overview?.roles?.[role] || tagged.has(role));
}

/** The switcher's label key for a role: staff reads as teacher or mentor. */
function roleLabelKey(role, overview) {
  if (role === "staff") return overview?.staffKind === "mentor" ? "mentor" : "teacher";
  return role;
}

/**
 * The overview as one role sees it ("all" for everything): that role's
 * items plus those for everyone, start cards included.
 */
function overviewForRole(overview, role = "all") {
  const keep = (item) => role === "all" || item.role === role || item.role === "everyone";
  const pick = (key) => (overview?.[key] || []).filter(keep);
  return {
    pipelines: pick("pipelines"),
    needs: pick("needs"),
    waiting: pick("waiting"),
    activity: pick("activity").slice(0, MAX_ACTIVITY),
    areas: [...pick("areas"), ...startAreas(overview).filter(keep)],
  };
}

/**
 * Whether Home shows the overview while it is tried out in production. Off
 * by default: /dashboard?overview=new shows it, ?overview=old hides it, and
 * NEXT_PUBLIC_DASHBOARD_OVERVIEW=on turns it on for a whole deployment (then
 * ?overview=old is the way back for anyone who hits a problem).
 */
function isOverviewEnabled(query, setting = process.env.NEXT_PUBLIC_DASHBOARD_OVERVIEW) {
  const value = Array.isArray(query?.overview) ? query.overview[0] : query?.overview;
  if (value === "new") return true;
  if (value === "old") return false;
  return setting === "on";
}

module.exports = {
  pipelineSteps,
  ENGLISH,
  englishText,
  reviewTab,
  overviewHref,
  needTone,
  startAreas,
  isOverviewEnabled,
  ROLE_ORDER,
  availableRoles,
  roleLabelKey,
  overviewForRole,
};
