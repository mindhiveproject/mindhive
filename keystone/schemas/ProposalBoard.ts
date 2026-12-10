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
} from "@keystone-6/core/fields";
import slugify from "slugify";

import { signedInWrites, isAdmin } from "../access";
const { loadCollaboratorCheck } = require("../lib/studentCollaborators");
const { loadBoardLimitCheck } = require("../lib/boardPerTemplateLimit");

const {
  changedStudyMilestoneStatuses,
  isTrustedSession,
} = require("../lib/studyDataCollection");
const {
  resolveClassChange,
  checkClassChange,
  checkSetMain,
  swapOtherMains,
} = require("../lib/mainProject");
import {
  keepHiddenLinksOnSet,
  keepHiddenLinkOnDisconnect,
} from "../lib/keepHiddenLinks";

export const ProposalBoard = list({
  access: {
    // Anyone may read; changes need a signed-in user.
    operation: signedInWrites,
  },
  hooks: {
    // Main project and class link rules (lib/mainProject.js). These three
    // hooks only do work when an update touches isMain or usedInClass.
    async resolveInput({ operation, resolvedData, item, context }) {
      if (operation !== "update" || !resolvedData.usedInClass || !item?.isMain) {
        return resolvedData;
      }
      // A board that changes class does not stay a main project: main is per
      // class. (Students cannot move a main board at all; see validateInput.)
      const change = await resolveClassChange(
        context.prisma,
        resolvedData.usedInClass,
        item
      );
      if (change === undefined || resolvedData.isMain === true) {
        return resolvedData;
      }
      return { ...resolvedData, isMain: false };
    },
    async validateInput({
      operation,
      resolvedData,
      item,
      context,
      addValidationError,
    }) {
      // One board per class template per student unless the class allows
      // more (lib/boardPerTemplateLimit.js); covers copyProposalBoard and a
      // raw create. Only a signed-in caller is checked.
      if (operation === "create") {
        const classId = resolvedData.usedInClass?.connect?.id;
        const templateId = resolvedData.clonedFrom?.connect?.id;
        if (!classId || !templateId || !context.session?.itemId) return;
        const error = await loadBoardLimitCheck({
          context,
          classId,
          templateId,
          authorId: resolvedData.author?.connect?.id,
          isAdmin: isAdmin({ session: context.session }),
        });
        if (error) addValidationError(error);
        return;
      }
      if (operation !== "update" || !item?.id) return;

      // A study milestone's status (data collection) moves with the study,
      // on every linked board at once: only setStudyDataCollection writes it
      // (lib/studyDataCollection.js). Other milestones' entries are free.
      if (
        resolvedData.milestoneStatus !== undefined &&
        context.session?.itemId &&
        !isTrustedSession(context.session) &&
        !isAdmin({ session: context.session }) &&
        changedStudyMilestoneStatuses(
          item.milestoneStatus,
          resolvedData.milestoneStatus
        ).length
      ) {
        addValidationError(
          "A study's data collection is submitted, finished or reopened from its data-collection card or by a teacher."
        );
        return;
      }

      const setsMain = resolvedData.isMain === true;
      if (!resolvedData.usedInClass && !setsMain) return;

      const change = await resolveClassChange(
        context.prisma,
        resolvedData.usedInClass,
        item
      );
      // Only a signed-in caller is checked: internal writes have no session.
      if (change !== undefined && context.session?.itemId) {
        const error = await checkClassChange({
          prisma: context.prisma,
          boardId: String(item.id),
          nextClassId: change,
          callerId: context.session.itemId,
          callerIsAdmin: isAdmin({ session: context.session }),
        });
        if (error) {
          addValidationError(error);
          return;
        }
      }
      if (setsMain && (!item.isMain || change !== undefined)) {
        const { error } = await checkSetMain({
          prisma: context.prisma,
          boardId: String(item.id),
          classId: change !== undefined ? change : (item.usedInClassId as string | null),
        });
        if (error) addValidationError(error);
      }
    },
    async afterOperation({ operation, item, originalItem, context }) {
      if ((operation !== "create" && operation !== "update") || !item?.id) {
        return;
      }

      // The board just became a main project: the students' other main
      // projects in the class stop being main.
      if (operation === "update" && item.isMain && !originalItem?.isMain) {
        await swapOtherMains({
          prisma: context.prisma,
          boardId: String(item.id),
          classId: item.usedInClassId as string | null,
        });
      }

      // Bookkeeping after an edit that already passed access control: make
      // the board's resources visible in its class. Runs as sudo — as the
      // editor, a board collaborator outside the class could not read the
      // class link (the hook returned early) or connect to it.
      const sudo = context.sudo();
      const board = await sudo.query.ProposalBoard.findOne({
        where: { id: item.id },
        query:
          "id usedInClass { id } sections { cards { resources { id } } }",
      });

      if (!board?.usedInClass?.id) {
        return;
      }

      const classId = board.usedInClass.id;
      const resourceIdsSet = new Set<string>();

      for (const section of board.sections || []) {
        for (const card of section.cards || []) {
          for (const resource of card.resources || []) {
            if (resource?.id) {
              resourceIdsSet.add(resource.id);
            }
          }
        }
      }

      if (!resourceIdsSet.size) {
        return;
      }

      const resourceIds = Array.from(resourceIdsSet);

      await Promise.all(
        resourceIds.map((resourceId) =>
          sudo.db.Resource.updateOne({
            where: { id: resourceId },
            data: {
              classes: { connect: { id: classId } },
            },
          })
        )
      );
    },
  },
  fields: {
    title: text({ validation: { isRequired: true } }),
    publicId: text(),
    slug: text({
      validation: { isRequired: true },
      isIndexed: "unique",
      isFilterable: true,
      hooks: {
        async resolveInput({ context, operation, inputData }) {
          if (operation === "create") {
            // in case if slug is given use that slug (e.g., for cloning templates)
            if (inputData.slug) {
              return inputData.slug;
            }
            const { title } = inputData;
            if (title) {
              let baseSlug = slugify(title, {
                remove: /[*+~.()'"!:@]/g, // remove characters that match regex
                lower: true, // convert to lower case
                strict: true, // strip special characters except replacement
              });
              if (!baseSlug) {
                baseSlug = `proposal-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
              }
              const items = await context.query.ProposalBoard.findMany({
                where: { slug: { startsWith: baseSlug } },
                query: "slug",
              });
              if (!items.length) {
                return baseSlug;
              }
              const exactMatch = items.find((item) => item.slug === baseSlug);
              if (!exactMatch) {
                return baseSlug;
              }
              let maxSuffix = 0;
              const suffixRegex = new RegExp(`^${baseSlug}-(\\d+)$`);
              items.forEach((item) => {
                const match = item.slug.match(suffixRegex);
                if (match) {
                  const suffix = parseInt(match[1], 10);
                  if (!Number.isNaN(suffix) && suffix > maxSuffix) {
                    maxSuffix = suffix;
                  }
                }
              });
              return `${baseSlug}-${maxSuffix + 1}`;
            }
          } else {
            return inputData.slug;
          }
        },
      },
    }),
    description: text(),
    isDefault: checkbox({ isFilterable: true }),
    isTemplate: checkbox({ isFilterable: true }), // Reserved for platform-wide templates (admin-only). For class templates, use templateForClasses; do not rely on isTemplate for class-template logic.
    isSubmitted: checkbox({ isFilterable: true }),
    isMain: checkbox({ isFilterable: true }),
    isHidden: checkbox({ isFilterable: true }),
    milestoneStatus: json(),
    checklist: json(),
    settings: json(),
    creator: relationship({
      ref: "Profile.creatorOfProposal",
    }),
    author: relationship({
      ref: "Profile.authorOfProposal",
    }),
    collaborators: relationship({
      ref: "Profile.collaboratorInProposal",
      many: true,
      hooks: {
        // Students change a class board's team only when the class lets them
        // (Class.settings.studentsManageBoardCollaborators, falling back to
        // studentsManageCollaborators;
        // lib/studentCollaborators.js). Covers copyProposalBoard too.
        async validateInput({ operation, inputData, item, context, addValidationError }) {
          const error = await loadCollaboratorCheck({
            list: "ProposalBoard",
            operation,
            inputData,
            item,
            context,
            isAdmin: isAdmin({ session: context.session } as any),
          });
          if (error) addValidationError(error);
        },
      },
    }),
    study: relationship({
      ref: "Study.proposal",
    }),
    studyMain: relationship({
      ref: "Study.proposalMain",
    }),
    sections: relationship({
      ref: "ProposalSection.board",
      many: true,
    }),
    templateMilestones: relationship({
      ref: "Milestone.templateBoard",
      many: true,
    }),
    reviews: relationship({
      ref: "Review.proposal",
      many: true,
    }),
    aiThreads: relationship({
      ref: "AiThread.proposal",
      many: true,
    }),
    templateForClasses: relationship({
      ref: "Class.templateProposal",
      many: true,
    }),
    templatesForClass: relationship({
      ref: "Class.classTemplateBoards",
      many: true,
      // Saving with `set` keeps links the editor cannot see (lib/keepHiddenLinks).
      hooks: { resolveInput: keepHiddenLinksOnSet("Class") },
    }),
    usedInClass: relationship({
      ref: "Class.studentProposals",
      // A disconnect of a class the editor cannot see is ignored
      // (lib/keepHiddenLinks).
      hooks: { resolveInput: keepHiddenLinkOnDisconnect("Class") },
    }),
    clonedFrom: relationship({ ref: "ProposalBoard.prototypeFor" }),
    prototypeFor: relationship({ ref: "ProposalBoard.clonedFrom", many: true }),
    mediaAssetsUsed: relationship({
      ref: "MediaAsset.usedInBoards",
      many: true,
    }),
    resources: relationship({
      ref: "Resource.proposalBoard",
      many: true,
    }),
    logs: relationship({
      ref: "Log.proposal",
      many: true,
    }),
    tickets: relationship({
      ref: "Ticket.proposal",
      many: true,
    }),
    vizJournals: relationship({
      ref: "VizJournal.project",
      many: true,
    }),
    datasources: relationship({
      ref: "Datasource.project",
      many: true,
    }),
    createdAt: timestamp({
      defaultValue: { kind: "now" },
    }),
    updatedAt: timestamp(),
    submitProposalStatus: select({
      label: "Submit proposal status (legacy)",
      options: [
        { label: "Not started", value: "NOT_STARTED" },
        { label: "In progress", value: "IN_PROGRESS" },
        { label: "Submitted", value: "SUBMITTED" },
        { label: "Review is finished", value: "FINISHED" },
      ],
      defaultValue: "NOT_STARTED",
    }),
    submitProposalOpenForComments: checkbox({
      label: "Submit proposal open for comments (legacy)",
      isFilterable: true,
    }),
    peerFeedbackStatus: select({
      label: "Peer feedback status (legacy)",
      options: [
        { label: "Not started", value: "NOT_STARTED" },
        { label: "In progress", value: "IN_PROGRESS" },
        { label: "Submitted", value: "SUBMITTED" },
        { label: "Review is finished", value: "FINISHED" },
      ],
      defaultValue: "NOT_STARTED",
    }),
    peerFeedbackOpenForComments: checkbox({
      label: "Peer feedback open for comments (legacy)",
      isFilterable: true,
    }),
    projectReportStatus: select({
      label: "Project report status (legacy)",
      options: [
        { label: "Not started", value: "NOT_STARTED" },
        { label: "In progress", value: "IN_PROGRESS" },
        { label: "Submitted", value: "SUBMITTED" },
        { label: "Report is finished", value: "FINISHED" },
      ],
      defaultValue: "NOT_STARTED",
    }),
    projectReportOpenForComments: checkbox({
      label: "Project report open for comments (legacy)",
      isFilterable: true,
    }),
    templateForClasses: relationship({
      label: "Template For Classes (legacy, still writing, but not used)",
      ref: "Class.templateProposal",
      many: true,
      // Saving with `set` keeps links the editor cannot see (lib/keepHiddenLinks).
      hooks: { resolveInput: keepHiddenLinksOnSet("Class") },
    }),
  },
});
