import { mergeSchemas } from "@graphql-tools/schema";

import sendEmail from "./sendEmail";
import copyProposalBoard from "./copyProposalBoard";
import copyVisual from "./copyVisual";
import deleteProposal from "./deleteProposal";
import archiveStudy from "./archiveStudy";
import googleSignup from "./googleSignup";
import googleLogin from "./googleLogin";
import signupWithTurnstile from "./signupWithTurnstile";
import linkAssignmentToTemplateCard from "./linkAssignmentToTemplateCard";
import unlinkAssignmentFromTemplateCards from "./unlinkAssignmentFromTemplateCards";
import setAssignmentTemplateCards from "./setAssignmentTemplateCards";
import setResourceTemplateCards from "./setResourceTemplateCards";
import applyTemplateBoardChanges from "./applyTemplateBoardChanges";
import backfillMediaAssetOrigins from "./backfillMediaAssetOrigins";
import backfillOpportunityProposalData from "./backfillOpportunityProposalData";
import backfillOpportunityMultiselectFields from "./backfillOpportunityMultiselectFields";
import backfillClassNetworkAdmins from "./backfillClassNetworkAdmins";
import backfillTemplateAssignmentClasses from "./backfillTemplateAssignmentClasses";
import repairClassTemplateAssignments from "./repairClassTemplateAssignments";
import backfillTemplateResourcePublishing from "./backfillTemplateResourcePublishing";
import backfillClassNetworkPublicIds from "./backfillClassNetworkPublicIds";
import {
  addClassNetworkAdmin,
  addClassNetworkMemberProfile,
  associateClassWithPublicNetwork,
  removeClassFromNetwork,
  removeClassNetworkAdmin,
  removeClassNetworkMemberOrganization,
  removeClassNetworkMemberProfile,
} from "./classNetworkAdmins";
import {
  acceptNetworkInvite,
  approveNetworkInvite,
  cancelNetworkInvite,
  declineNetworkInvite,
  inviteProfileToClassNetwork,
  joinOpenClassNetwork,
  leaveClassNetwork,
  networkInviteContext,
  rejectNetworkInvite,
  requestClassNetworkMembership,
} from "./networkInvites";
import { opportunityMultiselectResolvers } from "../lib/opportunityMultiselectResolvers";
import followUser from "./followUser";
import unfollowUser from "./unfollowUser";
import generateAiFeedbackHelp from "./generateAiFeedbackHelp";
import joinClass from "./joinClass";
import toggleReviewUpvote from "./toggleReviewUpvote";
import classJoinPreview from "./classJoinPreview";
import doeDataSummary from "./doeDataSummary";
import studyCollectData from "./studyCollectData";
import {
  classDataCollection,
  setClassDataCollection,
  setStudyDataCollection,
  studyDataCollection,
} from "./studyDataCollection";
import studyResults from "./studyResults";
import cardAssignmentHomeworks from "./cardAssignmentHomeworks";
import classDashboardProjects from "./classDashboardProjects";
import classDashboardStudies from "./classDashboardStudies";
import studiesParticipation from "./studiesParticipation";
import dashboardOverview, { setDashboardClass } from "./dashboardOverview";
import classDeidentificationNotices from "./classDeidentificationNotices";
import {
  canReadDatasourceFile,
  canWriteDatasourceFile,
  readableDatasetTokens,
} from "./dataFileAccess";
import {
  backfillPublicDatasources,
  setDatasourceClassSharing,
} from "./datasourceClassSharing";
import { datasourceCollaboratorCandidates } from "../lib/datasourceTeam";
import { backfillComponentDatasources } from "./componentDatasourceBackfill";
const { loadDatasourceStudyRows } = require("../lib/datasourceStudyRows");
import {
  deleteDoeData,
  doeExportPerson,
  doeExportSchool,
} from "./doeDataAdmin";
import {
  recordStudyConditions,
  updateGuestStudiesInfo,
  guestForRun,
} from "./participantRun";
import markOpportunityReviewNotesRead from "./markOpportunityReviewNotesRead";
import { reviewConsent, submitConsentForReview } from "./consentReview";
import { copyConsentForClass } from "./consentCopy";
import recordOpportunityPreviewVisit from "./recordOpportunityPreviewVisit";
import toggleFavoriteOpportunity from "./toggleFavoriteOpportunity";
import resolveFormDefinition from "./resolveFormDefinition";
import seedOpportunityForm from "./seedOpportunityForm";
import seedProfileForms from "./seedProfileForms";
import seedReviewForms from "./seedReviewForms";
import seedMissingForms from "./seedMissingForms";
import duplicateFormDefinition from "./duplicateFormDefinition";
import copyTaskForStudy from "./copyTaskForStudy";
import {
  forkTaskTemplate,
  respondToTaskShare,
  shareTask,
  switchTaskTemplate,
  taskShareTargets,
  templateUsage,
  withdrawTaskShare,
} from "./taskShare";
import publishFormDefinition from "./publishFormDefinition";
import saveClassFormDefinition from "./saveClassFormDefinition";
import saveBoardReviewFormDefinition from "./saveBoardReviewFormDefinition";
import forkReviewFormForBoard from "./forkReviewFormForBoard";
import cloneFormDefinitionForClass from "./cloneFormDefinitionForClass";
import seedMilestones from "./seedMilestones";
import seedMissingMilestones from "./seedMissingMilestones";
import backfillMilestoneStatus from "./backfillMilestoneStatus";
import resolveMilestonesForBoard from "./resolveMilestonesForBoard";
import createTemplateMilestone from "./createTemplateMilestone";
import updateTemplateMilestone from "./updateTemplateMilestone";
import deleteTemplateMilestone from "./deleteTemplateMilestone";
import backfillLinkActionCardsToMilestones from "./backfillLinkActionCardsToMilestones";
import backfillLowercaseKeys from "./backfillLowercaseKeys";
import backfillTicketPermissions from "./backfillTicketPermissions";
import pruneTicketScreenshots from "./pruneTicketScreenshots";
import runDeidentification from "./runDeidentification";
import { retentionSettings, setAutoDeidentify } from "./retentionSettings";
import closeTicketsFromCommit from "./closeTicketsFromCommit";
import ticketForAgent from "./ticketForAgent";
import supportTicketPreviews from "./supportTicketPreviews";
import backfillTicketScreenshotsToNotion from "./backfillTicketScreenshotsToNotion";
import backfillSupportTicketsToNotion from "./backfillSupportTicketsToNotion";
import backfillProjectBoardFormScope from "./backfillProjectBoardFormScope";
import backfillProposalBoardPublicIds from "./backfillProposalBoardPublicIds";
import backfillDetachClassTemplateClones from "./backfillDetachClassTemplateClones";
import backfillNormalizeReviewSteps from "./backfillNormalizeReviewSteps";
import syncClassTemplateBoards from "./syncClassTemplateBoards";
import {
  searchConnectUsers,
  searchConnectUsersCount,
} from "./searchConnectUsers";
import { GraphQLSchema } from "graphql";
import {
  ingestRunMessage,
  runtimeAssetPreviewToken,
  runtimeRunContext,
  runtimeVisualConfig,
  runtimeVisualSource,
  startRun,
  updateRunDataPolicy,
} from "./runtimeRuns";
import {
  runtimeVersionStatus,
  updateTaskRuntimeVersion,
} from "./runtimeVersions";
import { saveStudyDataSourceRecord } from "./dataSourceRecords";

// make a fake gql tagged template literal
const graphql = String.raw;

export const extendGraphqlSchema = (schema: GraphQLSchema) =>
  mergeSchemas({
    schemas: [schema],
    typeDefs: graphql`
      type RepairClassTemplateAssignmentsResult {
        boardsScanned: Int!
        assignmentsSplit: Int!
        cardsRepointed: Int!
        homeworkMoved: Int!
      }
      type ApplyTemplateBoardChangesResult {
        id: ID!
        updatedCloneCount: Int!
        errors: [String!]!
      }
      input AiFeedbackHelpInput {
        proposalId: ID!
        questionNumber: String!
        questionName: String
        currentTextContent: String
      }
      type AiFeedbackHelpButton {
        text: String!
        action: String
      }
      type AiFeedbackHelpResult {
        textDisplay: String!
        buttonsArray: [AiFeedbackHelpButton!]!
      }
      type AiFeedbackHelpPayload {
        threadId: String!
        status: String!
        result: AiFeedbackHelpResult
      }
      input TicketCommitInput {
        sha: String
        message: String
      }
      type CloseTicketsFromCommitResult {
        closed: [String!]!
        skipped: [String!]!
      }
      type BackfillTicketScreenshotsResult {
        dryRun: Boolean!
        results: [String!]!
      }
      type BackfillSupportTicketsResult {
        dryRun: Boolean!
        results: [String!]!
      }
      type PruneTicketScreenshotsResult {
        dryRun: Boolean!
        retentionDays: Int!
        cutoff: String!
        prunedCount: Int!
        pruned: [String!]!
        orphanCount: Int!
        orphans: [String!]!
      }
      type BackfillTicketPermissionsResult {
        dryRun: Boolean!
        changes: [String!]!
        holders: [String!]!
      }
      type ToggleFavoriteOpportunityResult {
        isFavorite: Boolean!
        requiresConfirmation: Boolean!
        draftPreferenceItemIds: [ID!]!
        draftPreferenceId: ID
      }
      # A study's data-collection lifecycle, shared by every board linked
      # to it. See keystone/lib/studyDataCollection.js.
      type StudyDataCollectionPersonBoard {
        id: ID!
        title: String
        isMain: Boolean!
      }
      type StudyDataCollectionPerson {
        id: ID!
        username: String
        boards: [String!]!
        # Their boards, with whether each is set as their main project.
        boardDetails: [StudyDataCollectionPersonBoard!]!
      }
      type StudyDataCollectionBoard {
        id: ID!
        title: String
        classId: ID
        classTitle: String
        milestoneKey: String
        supervising: Boolean!
      }
      type StudyDataCollectionState {
        studyId: ID!
        supervised: Boolean!
        locked: Boolean!
        stage: String!
        open: Boolean!
        canEdit: Boolean!
        canManage: Boolean!
        # Every supervising class lets its students move the study back to
        # Designing (Class.settings.studentsCanReopenStudies).
        studentsCanReopen: Boolean!
        # The caller may move it back to Designing now.
        canReopen: Boolean!
        boards: [StudyDataCollectionBoard!]!
        # The study's classes; supervising: the class follows data
        # collection itself (no board needed).
        classes: [StudyDataCollectionClass!]!
        people: [StudyDataCollectionPerson!]!
        submittedBy: String
        submittedAt: String
        # Newest first: who submitted, finished, reopened, resumed or
        # opened/closed participation, and when (from the study's logs).
        history: [StudyDataCollectionEvent!]!
      }
      type StudyDataCollectionClass {
        id: ID!
        title: String
        supervising: Boolean!
      }
      type StudyDataCollectionEvent {
        action: String!
        by: String
        at: String
        open: Boolean
        stage: String
        confirmed: Boolean!
        sharedWith: [String!]!
        # Logged when a teacher turned on the class milestone and the
        # study's own label was carried over.
        carriedOver: Boolean!
      }
      # Whether a class supervises its studies' data collection itself
      # (Class.settings.dataCollectionMilestone), and its template boards
      # that already carry a data-collection milestone.
      type ClassDataCollectionBoard {
        id: ID!
        title: String
      }
      type ClassDataCollectionState {
        classId: ID!
        enabled: Boolean!
        canManage: Boolean!
        templateBoards: [ClassDataCollectionBoard!]!
        # Studies labelled collecting / finished by their students, which
        # turning it on submits (and finishes) under the teacher's name.
        carryOverCollecting: Int!
        carryOverFinished: Int!
        # Turning it off: studies another source still supervises, submitted
        # ones left locked with nothing supervising them, and the rest
        # (back to self-managed).
        turnOffKeep: Int!
        turnOffStaysLocked: Int!
        turnOffSelfManaged: Int!
      }
      type Mutation {
        # The class a student works in now, for their dashboard Home overview.
        # Must be one of the caller's classes. See lib/dashboardOverview.js.
        setDashboardClass(classId: ID!): JSON!
        # The only way to submit, finish, reopen or resume a study's data
        # collection, open or close its participation, or set the label of a
        # self-managed study. Updates the study and every linked board's
        # data-collection milestone together. action: SUBMIT | FINISH |
        # REOPEN | RESUME | SET_PARTICIPATION | SET_LABEL.
        setStudyDataCollection(
          studyId: ID!
          action: String!
          open: Boolean
          stage: String
          acknowledgedProfileIds: [ID!]
          # Required (true) to SUBMIT or FINISH: the caller ticked the
          # confirmation. Recorded in the log with their name and the time.
          confirmed: Boolean
        ): StudyDataCollectionState!
        # Turns the class's own data-collection milestone on or off (class
        # teachers). On: carries over the studies' labels.
        setClassDataCollection(classId: ID!, enabled: Boolean!): ClassDataCollectionState!
        startRun(
          taskId: ID!
          studyId: ID!
          requestedTestVersion: String
          guestPublicId: String
        ): RuntimeRunContext!
        ingestRunMessage(
          runToken: String!
          sequence: Int!
          messageType: RuntimeMessageType!
          data: JSON
          aggregated: JSON
          error: String
        ): RuntimeAcknowledgement!
        updateRunDataPolicy(runToken: String!, dataPolicy: String!): Boolean!
        # Moves a jsPsych block to its experiment's latest version (W35).
        updateTaskRuntimeVersion(taskId: ID!): RuntimeVersionStatus!
        # Upserts the calling participant's StudyDataSourceRecord for a study
        # with the AggregateRecorder's current running snapshot. Called on
        # every step close and once more on finish/leave.
        saveStudyDataSourceRecord(
          studyId: ID!
          guestPublicId: String
          steps: JSON
          session: JSON
        ): ID
        sendEmail(
          receiverId: ID!
          title: String
          message: String
          link: String
        ): Report
        copyProposalBoard(
          id: ID!
          study: ID
          title: String
          classIdTemplate: ID
          classIdUsed: ID
          collaborators: [ID]
          isTemplate: Boolean
        ): ProposalBoard
        # "Copy & Edit": a private copy of a visual the caller can read.
        copyVisual(id: ID!): Visual
        deleteProposal(id: ID!): ProposalBoard
        archiveStudy(study: ID!, isArchived: Boolean!): Profile
        # invitationCode: the class's mentor invitation code (mentors only).
        googleSignup(
          token: String!
          role: String
          classCode: String
          invitationCode: String
        ): Profile
        googleLogin(token: String!): Profile
        # Public signup. Gated by Cloudflare Turnstile + bot heuristics;
        # Profile.create is closed to anonymous callers so this is the only
        # way in from the signup form.
        signupWithTurnstile(
          username: String!
          email: String!
          password: String!
          role: String
          classCode: String
          invitationCode: String
          info: JSON
          turnstileToken: String
        ): Profile
        linkAssignmentToTemplateCard(
          assignmentId: ID!
          templateCardId: ID!
          classId: ID!
          templateBoardId: ID
        ): Assignment
        unlinkAssignmentFromTemplateCards(
          assignmentId: ID!
          classId: ID!
          templateBoardId: ID
        ): Assignment
        setAssignmentTemplateCards(
          assignmentId: ID!
          templateCardIds: [ID!]!
          classId: ID!
          templateBoardId: ID
        ): Assignment
        setResourceTemplateCards(
          resourceId: ID!
          templateCardIds: [ID!]!
          classId: ID!
          templateBoardId: ID
        ): Resource
        applyTemplateBoardChanges(
          templateBoardId: ID!
          cardIdsWithContentUpdate: [ID!]
        ): ApplyTemplateBoardChangesResult
        syncClassTemplateBoards(classId: ID!): Class
        backfillMediaAssetOrigins(limit: Int): Int!
        backfillOpportunityProposalData(limit: Int, dryRun: Boolean): Int!
        backfillOpportunityMultiselectFields(limit: Int, dryRun: Boolean): Int!
        backfillClassNetworkAdmins(limit: Int, dryRun: Boolean): Int!
        backfillTemplateAssignmentClasses(dryRun: Boolean): Int!
        repairClassTemplateAssignments(
          boardId: ID
          dryRun: Boolean
        ): RepairClassTemplateAssignmentsResult!
        backfillTemplateResourcePublishing(dryRun: Boolean): Int!
        addClassNetworkAdmin(
          networkId: ID!
          profileId: ID
          email: String
        ): ClassNetwork
        addClassNetworkMemberProfile(
          networkId: ID!
          profileId: ID
          email: String
        ): ClassNetwork
        removeClassNetworkAdmin(
          networkId: ID!
          profileId: ID!
        ): ClassNetwork
        removeClassNetworkMemberProfile(
          networkId: ID!
          profileId: ID!
        ): ClassNetwork
        removeClassNetworkMemberOrganization(
          networkId: ID!
          organizationId: ID!
        ): ClassNetwork
        associateClassWithPublicNetwork(
          classId: ID!
          networkId: ID!
        ): Class
        removeClassFromNetwork(
          classId: ID!
          networkId: ID!
        ): Class
        requestClassNetworkMembership(networkId: ID!): NetworkInvite
        joinOpenClassNetwork(networkId: ID!): ClassNetwork
        leaveClassNetwork(networkId: ID!): ClassNetwork
        inviteProfileToClassNetwork(
          networkId: ID!
          profileId: ID
          email: String
        ): NetworkInvite
        approveNetworkInvite(inviteId: ID!): NetworkInvite
        rejectNetworkInvite(inviteId: ID!): NetworkInvite
        acceptNetworkInvite(inviteId: ID, token: String): NetworkInvite
        declineNetworkInvite(inviteId: ID, token: String): NetworkInvite
        cancelNetworkInvite(inviteId: ID!): NetworkInvite
        followUser(userId: ID!): Friendship
        unfollowUser(userId: ID!): Boolean
        generateAiFeedbackHelp(
          input: AiFeedbackHelpInput!
        ): AiFeedbackHelpPayload!
        # Upvote (true) or un-upvote (false) a review as the session user.
        toggleReviewUpvote(reviewId: ID!, upvote: Boolean!): Review
        # Participant run writes (guests and signed-in participants).
        # Increments Study.components condition counters. The values are
        # condition names (labels from clients older than the name counting).
        recordStudyConditions(studyId: ID!, conditionLabels: [String!]!): Boolean
        # Saves a guest's studiesInfo, identified by the guest publicId.
        updateGuestStudiesInfo(publicId: String!, studiesInfo: JSON!): Guest
        # Join a class by code as "student" or "mentor"; grants the matching role.
        # Mentors must also pass the class's mentor invitation code.
        joinClass(
          classCode: String!
          role: String!
          invitationCode: String
        ): Profile
        # Connect the session user to OpportunityReviewNote.readBy for
        # notes they can see. Needed because list update is author-only.
        markOpportunityReviewNotesRead(noteIds: [ID!]!): [OpportunityReviewNote!]!
        # Consent protocol teacher review (see consentReview.ts).
        submitConsentForReview(consentId: ID!, info: JSON): Consent
        reviewConsent(consentId: ID!, decision: String!, note: String): Consent
        # A student's copy of a protocol shared with their class (see consentCopy.ts).
        copyConsentForClass(consentId: ID!, classId: ID!): Consent
        # Student class Opportunities preview session (dwell >= 1s).
        # Creates a Log with event OPPORTUNITY_PREVIEW_VISIT.
        recordOpportunityPreviewVisit(
          opportunityId: ID!
          classId: ID!
          roundId: ID!
          openAt: DateTime!
          closeAt: DateTime!
        ): Log
        toggleFavoriteOpportunity(
          opportunityId: ID!
          confirmRemoveFromDraftRanking: Boolean
        ): ToggleFavoriteOpportunityResult!
        # One-off seeder for the global Opportunity FormDefinition.
        # Idempotent unless force=true (which deletes and recreates).
        seedOpportunityForm(force: Boolean): FormDefinition
        # One-off seeder for global Profile FormDefinitions (individual
        # variant in Phase 5; organization variant in Phase 5b).
        seedProfileForms(force: Boolean): [FormDefinition!]!
        # One-off seeder for global Review FormDefinitions (3 stages × 3
        # curricula). Idempotent unless force=true (which deletes and
        # recreates).
        seedReviewForms(force: Boolean): [FormDefinition!]!
        # Self-service seeder for the admin UI. Inserts only baseline
        # definitions that don't already exist — never clobbers
        # admin-edited definitions. Returns the list of inserted rows
        # (empty if nothing was missing).
        seedMissingForms: [FormDefinition!]!
        # Clone a FormDefinition + its cards + fields as a new draft.
        duplicateFormDefinition(id: ID!): FormDefinition
        # The signed-in user's own copy of a task for a study block.
        copyTaskForStudy(id: ID!): Task
        # Offer people in a class their own copy of a task (TaskShareInvite).
        # Staff may pass wholeClass; otherwise recipientIds.
        shareTask(
          taskId: ID!
          classId: ID!
          wholeClass: Boolean
          recipientIds: [ID!]
          message: String
        ): TaskShareInvite
        # Accept (make your own copy) or decline a task shared with you.
        respondToTaskShare(inviteId: ID!, accept: Boolean!): TaskShareInvite
        # The sender stops a share; copies already made stay.
        withdrawTaskShare(inviteId: ID!): TaskShareInvite
        # Give a task its own copy of its template (then copy the files and
        # call switchTaskTemplate), so template edits stop reaching others.
        forkTaskTemplate(taskId: ID!): TaskTemplateFork
        switchTaskTemplate(taskId: ID!, templateId: ID!): Task
        # Teacher wizard: create/update a class-scoped opportunity form
        # with baked-in defaults. Optionally publish in the same call.
        saveClassFormDefinition(input: SaveClassFormDefinitionInput!): FormDefinition
        # Teacher wizard: create/update a project_board-scoped review form
        # (feedback surface, json_bucket fields). Optionally publish.
        saveBoardReviewFormDefinition(input: SaveBoardReviewFormDefinitionInput!): FormDefinition
        # Copy a milestone's review form onto this template board so the
        # teacher can edit it without mutating the global definition.
        forkReviewFormForBoard(
          templateBoardId: ID!
          milestoneId: ID!
          sourceFormDefinitionKey: String
          forceNew: Boolean
        ): FormDefinition
        # Teacher wizard: clone a published global opportunity form into
        # a class-scoped draft owned by the class creator.
        cloneFormDefinitionForClass(sourceId: ID!, classId: ID!): FormDefinition
        # Atomic publish — promotes this row to status=published and
        # archives any other published row sharing the same (key, scope,
        # organization, classNetwork) tuple. Optionally records a
        # changelog entry on the published row.
        publishFormDefinition(id: ID!, changelog: String): FormDefinition
        # One-off seeder for baseline Milestone inventory.
        # Idempotent unless force=true (which deletes and recreates).
        seedMilestones(force: Boolean): [Milestone!]!
        # Self-service seeder for the admin UI. Inserts only baseline
        # milestones that don't already exist — never clobbers edits.
        seedMissingMilestones: [Milestone!]!
        # Backfill ProposalBoard.milestoneStatus from legacy columns.
        backfillMilestoneStatus(limit: Int, dryRun: Boolean): Int!
        # Share Data Journal datasets with a class, or stop sharing them.
        # Class staff (or admins) only; only datasets the caller can read.
        # Returns how many datasets changed.
        setDatasourceClassSharing(
          datasourceIds: [ID!]!
          classId: ID!
          shared: Boolean!
        ): Int!
        # Admins: flag datasets of public template journals as isPublic.
        # Dry run by default; returns the affected dataset ids.
        backfillPublicDatasources(dryRun: Boolean): [ID!]!
        # Admins: write into every Data Journal component the dataset it
        # shows today, so none falls back to another. Dry run by default;
        # returns counts and a sample of changes.
        backfillComponentDatasources(dryRun: Boolean): JSON!
        backfillLinkActionCardsToMilestones(limit: Int, dryRun: Boolean): Int!
        # One-shot: lowercase Milestone.key/reviewStage and any
        # FormDefinition.key that starts with review_*. Dry-run by
        # default; pass dryRun:false to apply. Returns a list of change
        # descriptions for the log.
        backfillLowercaseKeys(dryRun: Boolean): [String!]!
        backfillTicketPermissions(
          dryRun: Boolean
        ): BackfillTicketPermissionsResult!
        # DOE de-identification job, run twice a year: warns DOE accounts silent for
        # 23 months (and emails their class teachers, counts only),
        # de-identifies those silent for two years and warned 30 days ago. canRunRetention, or the RETENTION_SECRET for the
        # scheduled workflow, which only previews unless autoDeidentify is
        # on. Dry run unless dryRun:false; an admin's real run acts only on
        # the profileIds they approved from a dry run's preview.
        runDeidentification(
          dryRun: Boolean
          secret: String
          limit: Int
          profileIds: [ID!]
        ): JSON
        # Turns the scheduled run's acting on or off. canRunRetention only.
        setAutoDeidentify(enabled: Boolean!): JSON
        # Deletes DOE data for one person (DOE request), one school, or all
        # of it (termination). canDeleteDoeData only. Dry run unless
        # dryRun:false; a real run must repeat the confirmation phrase.
        deleteDoeData(
          email: String
          profileId: ID
          school: String
          termination: Boolean
          dryRun: Boolean
          confirm: String
        ): JSON
        # secret stands in for a session so a scheduled job can run this;
        # omit it and a canManageTickets session is required instead.
        pruneTicketScreenshots(
          dryRun: Boolean
          secret: String
        ): PruneTicketScreenshotsResult!
        # One-off catch-up: upload screenshots to Notion for tickets mirrored
        # before screenshots were. Idempotent; dry-run by default.
        backfillTicketScreenshotsToNotion(
          dryRun: Boolean
          secret: String
        ): BackfillTicketScreenshotsResult!
        # Catch-up after scripts/setup-notion-support-relation.js: link the
        # support tickets saved before the relation existed. Adds only;
        # dry-run by default.
        backfillSupportTicketsToNotion(
          dryRun: Boolean
          secret: String
        ): BackfillSupportTicketsResult!
        # Called by CI, authenticated by a shared secret rather than a
        # session. See mutations/closeTicketsFromCommit.ts.
        closeTicketsFromCommit(
          secret: String!
          commits: [TicketCommitInput!]!
        ): CloseTicketsFromCommitResult!
        # One-shot: relocate auto-provisioned FormDefinitions (created
        # by createTemplateMilestone before project_board scope existed)
        # from scope=global to scope=project_board with proposalBoard
        # set from the owning template milestone.
        backfillProjectBoardFormScope(dryRun: Boolean): [String!]!
        # One-shot: stamp publicId on ProposalSection and ProposalCard so
        # the propagation matcher can pair template↔clone rows by identity
        # instead of by position. Safe to run BEFORE the new propagation
        # code deploys — it aligns clones to templates at the current
        # positional snapshot, before any post-fix reorder is possible.
        # Dry-run by default. Returns a list of change descriptions.
        backfillProposalBoardPublicIds(limit: Int, dryRun: Boolean): [String!]!
        # One-shot: stamp publicId on ClassNetwork rows missing one so
        # share/deep-link URLs can use the public identifier. Dry-run by
        # default. Returns a list of change descriptions.
        backfillClassNetworkPublicIds(limit: Int, dryRun: Boolean): [String!]!
        # One-shot: remove clonedFrom from boards that are class templates so
        # admin template edits stop propagating onto teachers' boards. Dry-run
        # by default. Returns a list of change descriptions.
        backfillDetachClassTemplateClones(limit: Int, dryRun: Boolean): [String!]!
        # One-shot: rewrite ProposalCard.settings.includeInReviewSteps to
        # milestone keys (legacy ACTION_* values, ids, uppercase keys). Pages
        # over boards (pass the returned nextSkip as skip); boardId targets one
        # board. Dry-run by default. Returns a list of change descriptions.
        backfillNormalizeReviewSteps(boardId: ID, limit: Int, skip: Int, dryRun: Boolean): [String!]!
        createTemplateMilestone(input: CreateTemplateMilestoneInput!): Milestone
        updateTemplateMilestone(input: UpdateTemplateMilestoneInput!): Milestone
        deleteTemplateMilestone(id: ID!): Milestone
      }
      enum RuntimeMessageType {
        BATCH
        FINAL
        COMPLETE
        FAILURE
      }
      type RuntimeRunContext {
        runToken: String!
        datasetToken: String!
        date: String
        runtimeType: String!
        testVersion: String
        studyVersion: String
        assetId: ID!
        assetVersion: String!
        participantType: String!
        participantPublicId: String
        studyId: ID!
        taskId: ID!
        templateId: ID
        # Only on startRun, and only for jsPsych and p5 runs.
        assetToken: String
      }
      type RuntimeParameterChanges {
        added: [String!]!
        removed: [String!]!
        reset: [String!]!
      }
      type RuntimeVersionStatus {
        currentVersionId: ID!
        currentVersion: String
        latestVersionId: ID!
        latestVersion: String
        latestTitle: String
        isLatest: Boolean!
        locked: Boolean!
        lockingStudies: [String!]!
        canUpdate: Boolean!
        changes: RuntimeParameterChanges!
      }
      type RuntimeVisualFile {
        name: String!
        role: String!
        language: String!
        content: String!
      }
      type RuntimeAcknowledgement {
        accepted: Boolean!
        duplicate: Boolean!
        sequence: Int!
        datasetToken: String!
        completed: Boolean!
      }
      input CreateTemplateMilestoneInput {
        templateBoardId: ID!
        title: String!
        description: String
        formDefinitionId: ID
        sourceFormDefinitionKey: String
        clonedFromMilestoneId: ID
        canReviewPermissionIds: [ID!]
        canReviewPermissionNames: [String!]
        showInFeedbackCenter: Boolean
        statusTarget: String
        sectionId: ID
        # Link this existing action card instead of creating a new one.
        attachToCardId: ID
      }
      input UpdateTemplateMilestoneInput {
        id: ID!
        title: String
        description: String
        formDefinitionId: ID
        canReviewPermissionIds: [ID!]
        showInFeedbackCenter: Boolean
        statusTarget: String
        isActive: Boolean
        position: Int
      }
      # A study's Collect page. See lib/studyCollect.js.
      type StudyCollectStudyRef {
        id: ID!
      }
      type StudyCollectDataset {
        id: ID!
        token: String
        isCompleted: Boolean
        isIncluded: Boolean
        # Contributed summary data (lib/runInclusion.js): counts once ticked.
        hasSummary: Boolean
        studyStatus: String
        studyVersion: String
        study: StudyCollectStudyRef
      }
      type StudyCollectParticipant {
        id: ID!
        publicId: String
        publicReadableId: String
        type: String
        info: JSON
        generalInfo: JSON
        studiesInfo: JSON
        datasets: [StudyCollectDataset!]!
      }
      type StudyCollectData {
        participants: [StudyCollectParticipant!]!
        guests: [StudyCollectParticipant!]!
      }
      # Public preview of a class for the join-by-code page.
      type ClassJoinPreview {
        id: ID!
        code: String
        title: String
        creatorUsername: String
      }
      type NetworkInviteContextNetwork {
        id: ID!
        publicId: String
        title: String
        description: String
        isPublic: Boolean
        settings: JSON
      }
      type NetworkInviteContext {
        id: ID!
        status: String!
        email: String
        classNetwork: NetworkInviteContextNetwork
      }
      # state: ok | not-support | not-visible | invalid | unchecked.
      # See previewSupportTickets in lib/notionMirror.ts.
      type SupportTicketPreview {
        url: String!
        pageId: String
        title: String
        state: String!
      }
      type AgentTicket {
        id: ID!
        title: String!
        surface: String!
        kind: String
        status: String
        priority: String
        description: String
        evidence: JSON
        figmaDesignUrl: String
        figmaNodeId: String
        reporter: String
        createdAt: String
        resolvedAt: String
        """
        Whether a capture exists. The image itself is never returned to a
        tool — see mutations/ticketForAgent.ts.
        """
        hasScreenshot: Boolean!
      }

      extend type Query {
        # A study's data-collection state, who shares it and what the caller
        # may change.
        studyDataCollection(studyId: ID!): StudyDataCollectionState!
        classDataCollection(classId: ID!): ClassDataCollectionState!
        runtimeRunContext(runToken: String!): RuntimeRunContext!
        # Lets a jsPsych or p5 task be previewed without starting a run.
        runtimeAssetPreviewToken(taskId: ID!): String!
        # Whether a jsPsych block's experiment has a newer version, and what
        # updating would change.
        runtimeVersionStatus(taskId: ID!): RuntimeVersionStatus!
        # A p5 task's code, for the frontend task route; needs a p5 asset token.
        runtimeVisualSource(assetToken: String!): [RuntimeVisualFile!]!
        # A p5 task's parameter bindings and data sources; same token.
        runtimeVisualConfig(assetToken: String!): JSON!
        """
        One ticket, for a CLI or agent with no session. Shared-secret
        authenticated, read-only, single-id. See mutations/ticketForAgent.ts.
        """
        ticketForAgent(secret: String!, id: ID!): AgentTicket
        # What pasted support-ticket links point at. canManageTickets only.
        supportTicketPreviews(urls: [String!]!): [SupportTicketPreview!]!
        resolveMilestonesForBoard(boardId: ID!): [Milestone!]!
        # Resolve the most-specific published FormDefinition for the
        # current viewer's scope. Pass any subset of the scope IDs the
        # caller knows about; the resolver picks the winner as
        # project_board > class > class_network > organization > global.
        # Returns null when nothing is published at any scope.
        resolveFormDefinition(
          key: String!
          organizationId: ID
          classNetworkId: ID
          proposalBoardId: ID
          classId: ID
        ): FormDefinition
        # Public-safe invite context for login/signup. Returns only
        # non-sensitive display fields for a tokenized NetworkInvite.
        networkInviteContext(token: String!): NetworkInviteContext
        # Title and teacher of a class, by join code. Public; no roster.
        classJoinPreview(code: String!): ClassJoinPreview
        # Classes the caller can share this task in, with who they can pick.
        taskShareTargets(taskId: ID!): [TaskShareTargetClass!]!
        # Other people's tasks that run this template (its authors only).
        templateUsage(templateId: ID!): TemplateUsage
        # For the frontend's raw-data routes, run as the caller: which of
        # these dataset tokens they may read, and whether they may read a
        # Data Journal file of a datasource.
        readableDatasetTokens(tokens: [String!]!): [String!]!
        # A study's participants, guests and results for its Collect page,
        # checked once: the caller must be able to edit the study.
        studyCollectData(studyId: ID!): StudyCollectData!
        # A study's results (runs, summary results, data source records) for
        # its Collect page and downloads, in the shape GET_STUDY_RESULTS read
        # under study { ... }. Checked once: the caller must be able to edit
        # the study. See lib/studyResults.js.
        studyResults(studyId: ID!): JSON!
        # Homework of these authors on these assignments, as [{ id settings
        # assignment { id } author { id } }], for a project card's assignment
        # status chips. Read under Homework's read filter, without resolving
        # each row's assignment and author. See lib/cardAssignmentHomeworks.js.
        cardAssignmentHomeworks(assignmentIds: [ID!]!, authorIds: [ID!]!): JSON!
        # A class's project boards for its teacher dashboard, in the shape of
        # proposalBoards { ... } in CLASS_DASHBOARD_PROJECTS_QUERY. The caller
        # must be able to read the class. See lib/classDashboard.js.
        classDashboardProjects(classId: ID!): JSON!
        # A class's studies for its teacher dashboard, in the shape of
        # studies { ... } in CLASS_DASHBOARD_STUDIES_QUERY; each study's
        # classes are limited to those the caller may read. Participation
        # test and inclusion numbers go only to the class's staff and admins.
        classDashboardStudies(classId: ID!): JSON!
        # Participant totals ({ real, realGuests, test, testGuests, included,
        # includedReal, includedTest })
        # per study id, for the studies the caller may read, as
        # { studies: { [id]: totals }, skipped, limit }. At most 1000 studies
        # are counted; skipped is how many beyond that got no totals.
        # Test and inclusion numbers are sent only for studies
        # linked to a class the caller teaches, co-teaches or mentors, or to
        # admins; others get { real, realGuests }.
        # Counted the way the teacher dashboard counts them.
        # See lib/classDashboard.js.
        studiesParticipation(studyIds: [ID!]!): JSON!
        # The signed-in caller's dashboard Home overview: what needs them,
        # what they wait on, where their projects, studies and opportunities
        # are, and recent activity, as codes and counts the page puts into
        # words. Only the caller's own things (admins also get platform
        # totals). See lib/dashboardOverview.js.
        dashboardOverview: JSON!
        # Students of a class warned that their identity will be removed, as
        # [{ id, date }]. The class's teacher and co-teachers, or admins.
        classDeidentificationNotices(classId: ID!): JSON!
        # The DOE retention switches. canRunRetention only.
        doeRetentionSettings: JSON
        canReadDatasourceFile(datasourceId: ID!, token: String!): Boolean!
        # Whether the caller may replace that file: they edit the dataset in
        # place (author, or collaborator while collaboratorsCanEdit is on).
        canWriteDatasourceFile(datasourceId: ID!, token: String!): Boolean!
        # The people who may be added as collaborators on a dataset: its
        # study's and board's team, without its author, as [{ id, username }].
        # The dataset's author only (lib/datasourceTeam.ts).
        datasourceCollaboratorCandidates(datasourceId: ID!): JSON!
        # The included participant rows of a study dataset, for whoever may
        # read the dataset (lib/datasourceStudyRows.js). Null when the caller
        # cannot read it or it does not read a study.
        datasourceStudyRows(datasourceId: ID!): JSON
        guestForRun(publicId: String!): JSON
        # Counts of DOE data in a scope: all DOE classes, one school (DBN)
        # or one person. canManageUsers only; no names or ids.
        doeDataSummary(school: String, profileId: ID): JSON
        # One account's data (DOE access requests) and one school's accounts
        # (handover to DOE before deletion). canDeleteDoeData only.
        doeExportPerson(email: String, profileId: ID): JSON
        doeExportSchool(school: String!, includeRawFiles: Boolean): JSON
        # Connect Bank people search. Case-insensitive on Postgres via
        # Prisma mode; plain contains on local SQLite (ASCII CI).
        searchConnectUsers(
          skip: Int
          take: Int
          search: String
        ): [Profile!]!
        searchConnectUsersCount(search: String): Int!
      }
      input ClassFormFieldInput {
        name: String
        fieldType: String!
        label: String!
        helperText: String
        placeholder: String
        isRequired: Boolean
        options: JSON
        order: Int
      }
      input SaveClassFormDefinitionInput {
        classId: ID!
        definitionId: ID
        title: String!
        description: String
        fields: [ClassFormFieldInput!]!
        publish: Boolean
        surface: String
      }
      type TaskShareMember {
        id: ID!
        name: String!
        role: String!
      }
      type TaskShareTargetClass {
        id: ID!
        title: String
        code: String
        role: String
        canShare: Boolean!
        canShareWithClass: Boolean!
        studentCount: Int!
        members: [TaskShareMember!]!
      }
      type TemplateUsage {
        otherTasks: Int!
        otherPeople: Int!
      }
      type TaskTemplateFork {
        templateId: ID!
        slug: String!
        sourceSlug: String
      }
      input SaveBoardReviewFormDefinitionInput {
        proposalBoardId: ID!
        definitionId: ID
        title: String!
        description: String
        fields: [ClassFormFieldInput!]!
        publish: Boolean
        milestoneKey: String
      }
    `,
    resolvers: {
      Opportunity: opportunityMultiselectResolvers,
      Query: {
        studyDataCollection,
        classDataCollection,
        runtimeRunContext,
        runtimeAssetPreviewToken,
        runtimeVisualSource,
        runtimeVisualConfig,
        runtimeVersionStatus,
        ticketForAgent,
        supportTicketPreviews,
        resolveFormDefinition,
        resolveMilestonesForBoard,
        networkInviteContext,
        classJoinPreview,
        taskShareTargets,
        templateUsage,
        readableDatasetTokens,
        studyCollectData,
        studyResults,
        cardAssignmentHomeworks,
        classDashboardProjects,
        classDashboardStudies,
        studiesParticipation,
        dashboardOverview,
        classDeidentificationNotices,
        doeRetentionSettings: retentionSettings,
        canReadDatasourceFile,
        canWriteDatasourceFile,
        datasourceCollaboratorCandidates,
        datasourceStudyRows: (_root: unknown, { datasourceId }: any, context: any) =>
          loadDatasourceStudyRows(context, datasourceId),
        guestForRun,
        doeDataSummary,
        doeExportPerson,
        doeExportSchool,
        searchConnectUsers,
        searchConnectUsersCount,
      },
      Mutation: {
        setDashboardClass,
        setStudyDataCollection,
        setClassDataCollection,
        startRun,
        ingestRunMessage,
        updateRunDataPolicy,
        updateTaskRuntimeVersion,
        saveStudyDataSourceRecord,
        sendEmail,
        copyProposalBoard,
        copyVisual,
        deleteProposal,
        archiveStudy,
        googleSignup,
        googleLogin,
        signupWithTurnstile,
        linkAssignmentToTemplateCard,
        unlinkAssignmentFromTemplateCards,
        setAssignmentTemplateCards,
        setResourceTemplateCards,
        applyTemplateBoardChanges,
        syncClassTemplateBoards,
        backfillMediaAssetOrigins,
        backfillOpportunityProposalData,
        backfillOpportunityMultiselectFields,
        backfillClassNetworkAdmins,
        backfillTemplateAssignmentClasses,
        repairClassTemplateAssignments,
        backfillTemplateResourcePublishing,
        addClassNetworkAdmin,
        addClassNetworkMemberProfile,
        associateClassWithPublicNetwork,
        removeClassFromNetwork,
        removeClassNetworkAdmin,
        removeClassNetworkMemberProfile,
        removeClassNetworkMemberOrganization,
        requestClassNetworkMembership,
        joinOpenClassNetwork,
        leaveClassNetwork,
        inviteProfileToClassNetwork,
        approveNetworkInvite,
        rejectNetworkInvite,
        acceptNetworkInvite,
        declineNetworkInvite,
        cancelNetworkInvite,
        followUser,
        unfollowUser,
        generateAiFeedbackHelp,
        joinClass,
        recordStudyConditions,
        updateGuestStudiesInfo,
        toggleReviewUpvote,
        markOpportunityReviewNotesRead,
        submitConsentForReview,
        reviewConsent,
        copyConsentForClass,
        recordOpportunityPreviewVisit,
        toggleFavoriteOpportunity,
        seedOpportunityForm,
        seedProfileForms,
        seedReviewForms,
        seedMissingForms,
        duplicateFormDefinition,
        copyTaskForStudy,
        shareTask,
        respondToTaskShare,
        withdrawTaskShare,
        forkTaskTemplate,
        switchTaskTemplate,
        saveClassFormDefinition,
        saveBoardReviewFormDefinition,
        forkReviewFormForBoard,
        cloneFormDefinitionForClass,
        publishFormDefinition,
        seedMilestones,
        seedMissingMilestones,
        backfillMilestoneStatus,
        setDatasourceClassSharing,
        backfillPublicDatasources,
        backfillComponentDatasources,
        backfillLinkActionCardsToMilestones,
        backfillLowercaseKeys,
        backfillTicketPermissions,
        pruneTicketScreenshots,
        runDeidentification,
        setAutoDeidentify,
        deleteDoeData,
        closeTicketsFromCommit,
        backfillTicketScreenshotsToNotion,
        backfillSupportTicketsToNotion,
        backfillProjectBoardFormScope,
        backfillProposalBoardPublicIds,
        backfillClassNetworkPublicIds,
        backfillDetachClassTemplateClones,
        backfillNormalizeReviewSteps,
        createTemplateMilestone,
        updateTemplateMilestone,
        deleteTemplateMilestone,
      },
    },
  });
