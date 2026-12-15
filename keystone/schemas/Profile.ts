import { list } from "@keystone-6/core";
import {
  text,
  relationship,
  password,
  timestamp,
  select,
  integer,
  checkbox,
  json,
  calendarDay,
  multiselect,
  file,
} from "@keystone-6/core/fields";
import {
  permissions,
  rules,
  canViewParticipantData,
  canViewContactEmail,
} from "../access";
import {
  ensureTeacherPermission,
  relationshipAssignedIds,
  syncClassStaffAsRoundReviewers,
} from "../lib/classStaff";

import { newPublicId, newPublicReadableId } from "../lib/publicIds";

// Read rules for private profile fields. Denied reads resolve to null.
// Contact details for other users belong in publicMail, which any signed-in
// user can read.
// Email: private-profile readers plus the contacts that run the profile's
// networks, organizations, opportunities and matching rounds (see access.ts).
const contactEmailRead = {
  read: ({ context, item }: any) => canViewContactEmail(context, item?.id),
};
const participantDataRead = {
  read: ({ context, item }: any) => canViewParticipantData(context, item?.id),
};
const ownerOnlyRead = {
  read: ({ session, item }: any) =>
    !!session?.itemId &&
    (String(item?.id) === String(session.itemId) ||
      !!permissions.canManageUsers({ session })),
};

// Personal details and the public codes need an account, to read and to search
// on. No signed-out page shows them; those pages show at most a username.
const signedIn = ({ session }: any) => !!session?.itemId;
const signedInRead = { access: { read: signedIn } };
const signedInOnly = {
  ...signedInRead,
  isFilterable: signedIn,
  isOrderable: signedIn,
};

export const Profile = list({
  ui: {
    listView: {
      defaultFieldMode: ({ session }) => rules.canReadAdminUI({ session }),
    },
    itemView: {
      defaultFieldMode: ({ session }) => rules.canEditAdminUI({ session }),
    },
    createView: {
      defaultFieldMode: ({ session }) => rules.canEditAdminUI({ session }),
    },
  },
  access: {
    operation: {
      query: () => true,
    },
    item: {
      // Closed to anonymous callers. Public signup goes through the
      // signupWithTurnstile / googleSignup mutations, which verify the caller
      // is human and then create with sudo. Leaving this open let bots POST
      // straight to /api/graphql and skip the signup UI entirely.
      create: ({ session }) => permissions.canManageUsers({ session }),
      // Only the profile owner or a user admin. Changes to other people's
      // class/project memberships go through the Class / ProposalBoard side
      // or sudo custom mutations (e.g. joinClass).
      update: rules.canManageUsers,
      delete: rules.canManageUsers,
    },
  },
  fields: {
    username: text({ validation: { isRequired: true } }),
    publicId: text({
      isIndexed: "unique",
      isFilterable: signedIn,
      isOrderable: signedIn,
      access: {
        read: signedIn,
        create: () => true,
        update: () => true,
      },
      hooks: {
        async resolveInput({ operation }) {
          if (operation === "create") {
            return newPublicId();
          }
        },
      },
    }),
    publicReadableId: text({
      isIndexed: "unique",
      isFilterable: signedIn,
      isOrderable: signedIn,
      access: {
        read: signedIn,
        create: () => true,
        update: () => true,
      },
      hooks: {
        async resolveInput({ operation }) {
          if (operation === "create") {
            return newPublicReadableId();
          }
        },
      },
    }),
    type: select({
      options: [{ label: "User", value: "USER" }],
      defaultValue: "USER",
    }),
    email: text({
      validation: { isRequired: false },
      isIndexed: "unique",
      isFilterable: true,
      access: {
        ...contactEmailRead,
        create: () => true,
        update: rules.canManageUsers,
      },
      hooks: {
        resolveInput: ({ resolvedData }) => {
          // Always lowercase email addresses on create and update
          if (resolvedData.email && typeof resolvedData.email === "string") {
            return resolvedData.email.toLowerCase().trim();
          }
          return resolvedData.email;
        },
      },
    }),
    permissions: relationship({
      ref: "Permission.assignedTo",
      many: true,
      // Role grants are admin-only. Signup, joinClass and teaching-team hooks
      // assign roles through sudo.
      access: {
        create: ({ session }) => permissions.canManageUsers({ session }),
        update: ({ session }) => permissions.canManageUsers({ session }),
      },
    }),
    info: json({ access: participantDataRead }),
    generalInfo: json({ access: participantDataRead }),
    studiesInfo: json({ access: participantDataRead }),
    consentsInfo: json({ access: ownerOnlyRead }),
    tasksInfo: json({ access: ownerOnlyRead }),
    // The person's choices on the dashboard Home overview, e.g.
    // { studentClassId } for the class a student works in now. Written only
    // through setDashboardClass (mutations/dashboardOverview.ts).
    dashboardSettings: json({
      access: { ...ownerOnlyRead, create: () => false, update: () => false },
      ui: { createView: { fieldMode: "hidden" }, itemView: { fieldMode: "read" } },
    }),
    isPublic: checkbox({ isFilterable: true }),
    password: password({
      validation: { isRequired: true },
      access: {
        read: () => true,
        create: () => true,
        update: rules.canManageUsers,
      },
    }),
    facebook: text(signedInOnly),
    twitter: text(signedInOnly),
    instagram: text(signedInOnly),
    publicMail: text(signedInOnly),
    website: text(signedInOnly),
    dateCreated: timestamp({
      defaultValue: { kind: "now" },
    }),
    // Retention: an account with no sign-in for two years is de-identified
    // (DOE data agreement). lastSignInAt is written by the session strategy
    // in auth.ts and deidentifiedAt by the de-identification job, both through
    // Prisma, so neither can be set through the API.
    lastSignInAt: timestamp({
      isIndexed: true,
      access: { ...ownerOnlyRead, create: () => false, update: () => false },
    }),
    deidentifiedAt: timestamp({
      isIndexed: true,
      access: { ...ownerOnlyRead, create: () => false, update: () => false },
    }),
    // When the 30-day warning before de-identification was emailed; cleared
    // by the next sign-in (auth.ts), so a later silence warns again.
    deidentificationWarnedAt: timestamp({
      access: { ...ownerOnlyRead, create: () => false, update: () => false },
    }),
    // When the teachers of this account's classes were emailed about that
    // warning (runDeidentification); cleared by the next sign-in, like it.
    deidentificationTeachersNotifiedAt: timestamp({
      access: { ...ownerOnlyRead, create: () => false, update: () => false },
    }),
    language: select({
      options: [
        { label: "English (American)", value: "EN-US" },
        { label: "Español (ES)", value: "ES-ES" },
        { label: "Español (LA)", value: "ES-LA" },
        { label: "中文", value: "ZH-CN" },
        { label: "Français", value: "FR-FR" },
        { label: "العربية", value: "AR-AE" },
        { label: "हिन्दी", value: "HI-IN" },
        { label: "हिंदी मराठी", value: "HI-MA" },
        { label: "Русский", value: "RU-RU" },
        { label: "Nederlands", value: "NL-NL" },
        { label: "Português", value: "PT-BR" },
      ],
      defaultValue: "EN-US",
    }),
    participantIn: relationship({
      ref: "Study.participants",
      many: true,
    }),
    teacherIn: relationship({ ref: "Class.creator", many: true }),
    // Joining a teaching team grants the TEACHER role (see afterOperation), so
    // it is not self-service here; class staff add co-teachers via Class.
    teachingTeamIn: relationship({
      ref: "Class.teachingTeam",
      many: true,
      access: {
        create: ({ session }) => permissions.canManageUsers({ session }),
        update: ({ session }) => permissions.canManageUsers({ session }),
      },
    }),
    // Class membership decides who counts as class staff (mentors) and whose
    // private data staff can see, so it is not self-service. Joining goes
    // through joinClass / signup (sudo); staff manage rosters via Class.
    mentorIn: relationship({
      ref: "Class.mentors",
      many: true,
      access: {
        create: ({ session }) => permissions.canManageUsers({ session }),
        update: ({ session }) => permissions.canManageUsers({ session }),
      },
    }),
    studentIn: relationship({
      ref: "Class.students",
      many: true,
      access: {
        create: ({ session }) => permissions.canManageUsers({ session }),
        update: ({ session }) => permissions.canManageUsers({ session }),
      },
    }),
    classNetworksCreated: relationship({
      ref: "ClassNetwork.creator",
      many: true,
    }),
    adminOfClassNetworks: relationship({
      ref: "ClassNetwork.admins",
      many: true,
    }),
    memberOfClassNetworks: relationship({
      ref: "ClassNetwork.memberProfiles",
      many: true,
      // Block generated GraphQL updates; membership changes go through sudo
      // custom mutations (network invites / open join / global admin override).
      access: {
        read: () => true,
        create: () => false,
        update: () => false,
      },
    }),
    networkInvites: relationship({
      ref: "NetworkInvite.profile",
      many: true,
    }),
    networkInvitesRequested: relationship({
      ref: "NetworkInvite.requestedBy",
      many: true,
    }),
    networkInvitesReviewed: relationship({
      ref: "NetworkInvite.reviewedBy",
      many: true,
    }),
    journals: relationship({
      ref: "Journal.creator",
      many: true,
    }),
    posts: relationship({
      ref: "Post.author",
      many: true,
    }),
    authorOfTalk: relationship({
      ref: "Talk.author",
      many: true,
    }),
    memberOfTalk: relationship({
      ref: "Talk.members",
      many: true,
    }),
    authorOfWord: relationship({
      ref: "Word.author",
      many: true,
    }),
    templates: relationship({
      ref: "Template.author",
      many: true,
    }),
    collaboratorInTemplate: relationship({
      ref: "Template.collaborators",
      many: true,
    }),
    taskCreatorIn: relationship({
      ref: "Task.author",
      many: true,
    }),
    collaboratorInTask: relationship({
      ref: "Task.collaborators",
      many: true,
    }),
    taskShareInvitesSent: relationship({
      ref: "TaskShareInvite.sender",
      many: true,
    }),
    taskShareInvitesReceived: relationship({
      ref: "TaskShareInvite.recipients",
      many: true,
    }),
    taskShareInvitesAccepted: relationship({
      ref: "TaskShareInvite.acceptedBy",
      many: true,
    }),
    taskShareInvitesDeclined: relationship({
      ref: "TaskShareInvite.declinedBy",
      many: true,
    }),
    favoriteTasks: relationship({
      ref: "Task.favoriteBy",
      many: true,
    }),
    researcherIn: relationship({
      ref: "Study.author",
      many: true,
    }),
    collaboratorInStudy: relationship({
      ref: "Study.collaborators",
      many: true,
    }),
    studyVersions: relationship({
      ref: "StudyVersion.createdBy",
      many: true,
    }),
    consentCreatorIn: relationship({
      ref: "Consent.author",
      many: true,
    }),
    collaboratorInConsent: relationship({
      ref: "Consent.collaborators",
      many: true,
    }),
    creatorOfProposal: relationship({
      ref: "ProposalBoard.creator",
      many: true,
    }),
    authorOfProposal: relationship({
      ref: "ProposalBoard.author",
      many: true,
    }),
    collaboratorInProposal: relationship({
      ref: "ProposalBoard.collaborators",
      many: true,
    }),
    reviews: relationship({
      ref: "Review.author",
      many: true,
    }),
    reviewsUpvoted: relationship({
      ref: "Review.upvotedBy",
      many: true,
    }),
    assignedToProposalCard: relationship({
      ref: "ProposalCard.assignedTo",
      many: true,
    }),
    editsProposalCard: relationship({
      ref: "ProposalCard.isEditedBy",
      many: true,
    }),
    updates: relationship({
      ref: "Update.user",
      many: true,
    }),
    authorOfLesson: relationship({
      ref: "Lesson.author",
      many: true,
    }),
    authorOfResource: relationship({
      ref: "Resource.author",
      many: true,
    }),
    authoredMediaAssets: relationship({
      ref: "MediaAsset.author",
      many: true,
    }),
    favoritedMediaAssets: relationship({
      ref: "MediaAsset.favoriteBy",
      many: true,
    }),
    mediaAssetsUsed: relationship({
      ref: "MediaAsset.usedInProfiles",
      many: true,
    }),
    collaboratorInLesson: relationship({
      ref: "Lesson.collaborators",
      many: true,
    }),
    collaboratorInResource: relationship({
      ref: "Resource.collaborators",
      many: true,
    }),
    authorOfCurriculum: relationship({
      ref: "Curriculum.author",
      many: true,
    }),
    collaboratorInCurriculum: relationship({
      ref: "Curriculum.collaborators",
      many: true,
    }),
    authorOfAssignment: relationship({
      ref: "Assignment.author",
      many: true,
    }),
    authorOfHomework: relationship({
      ref: "Homework.author",
      many: true,
    }),
    datasets: relationship({
      ref: "Dataset.profile",
      many: true,
    }),
    dataSourceRecords: relationship({
      ref: "StudyDataSourceRecord.profile",
      many: true,
    }),
    summaryResults: relationship({
      ref: "SummaryResult.user",
      many: true,
    }),
    datasetsAsAssetAuthor: relationship({
      ref: "Dataset.assetAuthor",
      many: true,
    }),
    datasetsAsTaskAuthor: relationship({
      ref: "Dataset.taskAuthor",
      many: true,
    }),
    summaryResultsAsAssetAuthor: relationship({
      ref: "SummaryResult.assetAuthor",
      many: true,
    }),
    summaryResultsAsTaskAuthor: relationship({
      ref: "SummaryResult.taskAuthor",
      many: true,
    }),
    authoredSpecs: relationship({
      ref: "Spec.author",
      many: true,
    }),
    authoredDatasources: relationship({
      ref: "Datasource.author",
      many: true,
    }),
    collaboratorInDatasource: relationship({
      ref: "Datasource.collaborators",
      many: true,
    }),
    authoredVizParts: relationship({
      ref: "VizPart.author",
      many: true,
    }),
    collaboratorInVizParts: relationship({
      ref: "VizPart.collaborators",
      many: true,
    }),
    profileType: select({
      options: [
        { label: "Individual", value: "individual" },
        { label: "Organization", value: "organization" },
      ],
      defaultValue: "individual",
    }),
    // CUSP Capstone sponsor fields — only shown to organization profiles.
    department: text(signedInOnly),
    primaryDomain: select({
      options: [
        { label: "Academic Institution", value: "academic" },
        { label: "Government Agency", value: "government" },
        { label: "Industry (Private / Start-Up)", value: "industry" },
        { label: "Nonprofit", value: "nonprofit" },
        { label: "Other", value: "other" },
      ],
    }),
    timeCommitment: text(signedInOnly),
    opportunitiesCreated: relationship({
      ref: "Opportunity.mentor",
      many: true,
      ui: {
        description:
          "Legacy inverse (pre–sponsor/mentor split). Opportunities where this profile is the legacy mentor/creator.",
      },
    }),
    opportunitiesSponsored: relationship({
      ref: "Opportunity.sponsors",
      many: true,
      ui: {
        description: "Opportunities where this profile is a sponsor (new model).",
      },
    }),
    opportunitiesMentoring: relationship({
      ref: "Opportunity.mentors",
      many: true,
      ui: {
        description: "Opportunities where this profile is an assigned mentor.",
      },
    }),
    opportunitiesReviewed: relationship({
      ref: "Opportunity.reviewedBy",
      many: true,
    }),
    // Connect / Organization membership. Many-to-many: a Profile can belong
    // to several Organizations (rare in practice but supported).
    organizations: relationship({
      ref: "Organization.members",
      many: true,
    }),
    organizationsCreated: relationship({
      ref: "Organization.createdBy",
      many: true,
    }),
    adminOfOrganizations: relationship({
      ref: "Organization.admins",
      many: true,
    }),
    // Invites this profile has sent to other people.
    organizationInvitesSent: relationship({
      ref: "OrganizationInvite.invitedBy",
      many: true,
    }),
    // Connect customizable forms — audit relationships.
    formDefinitionsCreated: relationship({
      ref: "FormDefinition.createdBy",
      many: true,
    }),
    formDefinitionsPublished: relationship({
      ref: "FormDefinition.publishedBy",
      many: true,
    }),
    favoriteOpportunities: relationship({
      ref: "Opportunity.favoriteByProfiles",
      many: true,
    }),
    favoriteClasses: relationship({
      ref: "Class.favoriteBy",
      many: true,
    }),
    connectRoundsCreated: relationship({
      ref: "ConnectRound.createdBy",
      many: true,
    }),
    // Rounds this profile has been added to as a reviewer (R1 of the
    // Reviewer feature). Per-round assignment by the round creator.
    connectRoundsReviewing: relationship({
      ref: "ConnectRound.reviewers",
      many: true,
    }),
    opportunityReviewNotes: relationship({
      ref: "OpportunityReviewNote.author",
      many: true,
    }),
    // Notes this profile has marked as read (via markOpportunityReviewNotesRead).
    opportunityReviewNotesRead: relationship({
      ref: "OpportunityReviewNote.readBy",
      many: true,
    }),
    questionsProposed: relationship({
      ref: "ConnectQuestion.proposedBy",
      many: true,
    }),
    questionsApproved: relationship({
      ref: "ConnectQuestion.approvedBy",
      many: true,
    }),
    questionAnswers: relationship({
      ref: "QuestionAnswer.respondent",
      many: true,
    }),
    connectPreferences: relationship({
      ref: "ConnectPreference.submitter",
      many: true,
    }),
    teamPreferencesSubmitted: relationship({
      ref: "ConnectTeamPreference.submitter",
      many: true,
    }),
    teamPreferencesReceived: relationship({
      ref: "ConnectTeamPreference.preferredTeammate",
      many: true,
    }),
    connectMatches: relationship({
      ref: "ConnectMatch.students",
      many: true,
    }),
    connectMatchesCreated: relationship({
      ref: "ConnectMatch.createdBy",
      many: true,
    }),
    connectRatingsGiven: relationship({
      ref: "ConnectRating.rater",
      many: true,
    }),
    image: relationship({
      ...signedInRead,
      ref: "ProfileImage.profile",
      ui: {
        displayMode: "cards",
        cardFields: ["keystoneImage", "image", "altText"],
        inlineCreate: { fields: ["keystoneImage", "image", "altText"] },
        inlineEdit: { fields: ["keystoneImage", "image", "altText"] },
      },
    }),
    firstName: text(signedInOnly),
    lastName: text(signedInOnly),
    pronouns: select({
      ...signedInOnly,
      options: [
        { label: "she/her/hers", value: "she" },
        { label: "he/him/his", value: "he" },
        { label: "they/them/theirs", value: "they" },
        { label: "Prefer not to say", value: "preferNotToSay" },
      ],
    }),
    location: text(signedInOnly),
    organization: text(signedInOnly),
    tagline: text(signedInOnly),
    passion: text(signedInOnly),
    bio: text(signedInOnly),
    bioInformal: text(signedInOnly),
    occupation: text(signedInOnly),
    education: json(signedInRead), // a list of institutions and degrees
    languages: json(signedInRead), // a list of languages
    introVideo: json(signedInRead), // unused legacy field; superseded by introVideoFile (kept to avoid a migration)
    introVideoFile: file({ storage: "profile_videos", ...signedInRead }),
    involvement: json(signedInRead),
    mentorPreferGrade: select({
      ...signedInOnly,
      options: [
        { label: "Middle School", value: "middle" },
        { label: "9 - 10 Grade", value: "nine" },
        { label: "11 - 12 Grade", value: "eleven" },
        { label: "No Preference", value: "no" },
      ],
    }),
    mentorPreferGroup: select({
      ...signedInOnly,
      options: [
        { label: "Individual", value: "individual" },
        { label: "Group", value: "group" },
        { label: "No Preference", value: "no" },
      ],
    }),
    mentorPreferClass: select({
      ...signedInOnly,
      options: [
        { label: "Accelerated", value: "accelerated" },
        { label: "Non Accelerated", value: "nonAccelerated" },
        { label: "ELL", value: "ell" },
        { label: "No Preference", value: "no" },
      ],
    }),
    interests: relationship({
      ref: "Tag.profiles",
      many: true,
    }),
    availableStartDate: calendarDay(signedInOnly),
    availableEndDate: calendarDay(signedInOnly),
    availableStartTime: text(signedInOnly),
    availableEndTime: text(signedInOnly),
    availableDays: multiselect({
      ...signedInRead,
      options: [
        { label: "Monday", value: "mon" },
        { label: "Tuesday", value: "tue" },
        { label: "Wednesday", value: "wed" },
        { label: "Thursday", value: "thu" },
        { label: "Friday", value: "fri" },
      ],
    }),
    favoriteBy: relationship({
      ref: "Profile.favoritePeople",
      many: true,
    }),
    favoritePeople: relationship({
      ref: "Profile.favoriteBy",
      many: true,
    }),
    logs: relationship({
      ref: "Log.user",
      many: true,
    }),
    tickets: relationship({
      ref: "Ticket.reporter",
      many: true,
    }),
    ticketAnnotations: relationship({
      ref: "TicketAnnotation.author",
      many: true,
    }),
    assignedTickets: relationship({
      ref: "Ticket.assignee",
      many: true,
    }),
    // YQ-related properties
    visuals: relationship({ ref: "Visual.author", many: true }),
    jsPsychExperiments: relationship({
      ref: "JsPsychExperiment.author",
      many: true,
    }),
    collaboratorInJsPsychExperiment: relationship({
      ref: "JsPsychExperiment.collaborators",
      many: true,
    }),
    collaboratorInVisual: relationship({ ref: "Visual.collaborators", many: true }),
    viewerInVisual: relationship({ ref: "Visual.viewers", many: true }),
    liked: relationship({ ref: "Visual.likes", many: true }),
    authoredDataSourceBlocks: relationship({
      ref: "DataSourceBlock.author",
      many: true,
    }),
    collaboratorInDataSourceBlock: relationship({
      ref: "DataSourceBlock.collaborators",
      many: true,
    }),
    favoriteDataSourceBlocks: relationship({
      ref: "DataSourceBlock.favoritedBy",
      many: true,
    }),
    following: relationship({ ref: "Friendship.requester", many: true }),
    followers: relationship({ ref: "Friendship.recipient", many: true }),
    yqGenAI: relationship({ ref: "YQGenAI.author", many: true }),
    aiThreads: relationship({ ref: "AiThread.profile", many: true }),
    editsVisual: relationship({
      ref: "Visual.isEditedBy",
      many: true,
    }),
  },
  hooks: {
    async afterOperation({ operation, inputData, context, item }) {
      if (operation !== "create" && operation !== "update") return;
      const teachingTeamClasses = relationshipAssignedIds(
        inputData?.teachingTeamIn
      );
      if (teachingTeamClasses.length > 0) {
        const profileId = item?.id ? String(item.id) : "";
        await ensureTeacherPermission(context, profileId);
      }
      const classIds = [
        ...new Set([
          ...teachingTeamClasses,
          ...relationshipAssignedIds(inputData?.mentorIn),
        ]),
      ];
      for (const classId of classIds) {
        await syncClassStaffAsRoundReviewers(context, classId);
      }
    },
  },
});
