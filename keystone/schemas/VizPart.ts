// Journal
import { list, graphql } from "@keystone-6/core";
import {
  text,
  relationship,
  password,
  timestamp,
  select,
  integer,
  checkbox,
  json,
  float,
  virtual,
} from "@keystone-6/core/fields";

import {
  adminOnlyFieldAccess,
  canChangeJournalPrivacy,
  canManageJournalCollaborators,
  canShareJournal,
  journalCollaboratorCandidates,
  isSignedIn,
  journalDefaultsPrivate,
  journalListAccess,
  journalParentGuard,
} from "../access";

export const VizPart = list({
  // Signed-in users only: the team of the journal's study or project, plus
  // admin-marked templates for reading. See lib/journalAccess.js.
  access: journalListAccess("VizPart"),
  fields: {
    title: text(),
    description: text(),
    dataOrigin: select({
      options: [
        { label: "study", value: "STUDY" },
        { label: "simulated", value: "SIMULATED" },
        { label: "uploaded", value: "UPLOADED" },
        { label: "template", value: "TEMPLATE" },
      ],
    }),
    isPublic: checkbox({ isFilterable: true, access: adminOnlyFieldAccess }),
    isTemplate: checkbox({ isFilterable: true, access: adminOnlyFieldAccess }),
    isFeatured: checkbox({ isFilterable: true, access: adminOnlyFieldAccess }),
    // Who made the journal: set from the session on create (admins may set it).
    // Journals made before this field existed have none and stay shared.
    author: relationship({
      ref: "Profile.authoredVizParts",
      access: adminOnlyFieldAccess,
    }),
    // A private journal is seen only by its author and the staff of a class
    // tied to its collection (lib/journalAccess.js). Students' new journals
    // start private; the author or that staff switch it.
    isPrivate: checkbox({
      defaultValue: false,
      isFilterable: true,
      access: {
        create: isSignedIn,
        update: ({ context, item }: any) =>
          canChangeJournalPrivacy(context, item),
      },
    }),
    // Whether the viewer may switch isPrivate (same rule as its update
    // access): the author, staff of a class tied to the collection, admins.
    // The journal menu shows the share/private toggle from it.
    canChangePrivacy: virtual({
      field: graphql.field({
        type: graphql.Boolean,
        resolve: (item: any, _args: any, context: any) =>
          canChangeJournalPrivacy(context, item),
      }),
    }),
    // People the class staff added from the journal's scope (study team,
    // board team, teams of boards linked to the study): they read and change
    // the journal even while it is private. Only that staff (and admins)
    // choose them; validateInput keeps the choice within the scope.
    collaborators: relationship({
      ref: "Profile.collaboratorInVizParts",
      many: true,
      access: {
        create: adminOnlyFieldAccess.create,
        update: ({ context, item }: any) =>
          canManageJournalCollaborators(context, item),
      },
    }),
    // Whether the viewer may choose collaborators (same rule as above).
    canManageCollaborators: virtual({
      field: graphql.field({
        type: graphql.Boolean,
        resolve: (item: any, _args: any, context: any) =>
          canManageJournalCollaborators(context, item),
      }),
    }),
    // Who may be added as a collaborator, for the staff's picker:
    // [{ id, username }]. Empty for everyone else.
    collaboratorCandidates: virtual({
      field: graphql.field({
        type: graphql.JSON,
        resolve: async (item: any, _args: any, context: any) => {
          if (!(await canManageJournalCollaborators(context, item))) return [];
          return journalCollaboratorCandidates(
            context,
            item?.vizJournalId,
            item?.authorId ?? null
          );
        },
      }),
    }),
    // Whether the viewer may make this journal shared with the team: students
    // need their class to allow it; the journal menu shows the share option
    // disabled otherwise.
    canShare: virtual({
      field: graphql.field({
        type: graphql.Boolean,
        resolve: (item: any, _args: any, context: any) =>
          canShareJournal(context, item?.vizJournalId),
      }),
    }),
    settings: json(),
    content: json(), // save uploaded data here
    vizJournal: relationship({
      ref: "VizJournal.vizParts",
    }),
    vizChapters: relationship({
      ref: "VizChapter.vizPart",
      many: true,
    }),
    createdAt: timestamp({
      defaultValue: { kind: "now" },
    }),
    updatedAt: timestamp(),
    position: float(),
    datasources: relationship({
      ref: "Datasource.journal",
      many: true,
    }),
  },
  hooks: {
    async validateInput(args: any) {
      await journalParentGuard("VizPart")(args);
      const { operation, resolvedData, item, addValidationError } = args;
      // Private needs someone to keep it: an authorless (older) journal
      // would be left to class staff alone.
      const hasAuthor =
        !!resolvedData?.author?.connect ||
        (!!item?.authorId && resolvedData?.author?.disconnect !== true);
      if (
        (operation === "create" || operation === "update") &&
        resolvedData?.isPrivate === true &&
        !hasAuthor
      ) {
        addValidationError(
          "Only journals with a recorded author can be made private."
        );
      }
      // Collaborators must come from the journal's scope.
      const collabs = resolvedData?.collaborators;
      const added = [
        ...(collabs?.connect || []),
        ...(collabs?.set || []),
      ].map((p: any) => String(p?.id));
      if (operation === "update" && added.length) {
        const allowed = new Set(
          (
            await journalCollaboratorCandidates(
              args.context,
              item?.vizJournalId,
              item?.authorId ?? null
            )
          ).map((p) => p.id)
        );
        if (added.some((id) => !allowed.has(id))) {
          addValidationError(
            "Collaborators must be on the team of the journal's study or project board."
          );
        }
      }
      // Sharing with the team: students need their teacher to allow it
      // (Class.settings.allowStudentJournalSharing); staff always may.
      const sharing =
        resolvedData?.isPrivate === false &&
        (operation === "create" || item?.isPrivate === true);
      if (sharing) {
        const collectionId =
          resolvedData?.vizJournal?.connect?.id ?? item?.vizJournalId ?? null;
        if (!(await canShareJournal(args.context, collectionId))) {
          addValidationError(
            "Your teacher has not turned on sharing journals with your team."
          );
        }
      }
    },
    async resolveInput({ operation, resolvedData, inputData, context }: any) {
      if (operation === "create" || operation === "update") {
        resolvedData.updatedAt = new Date().toISOString();
      }
      if (operation === "create") {
        const me = context.session?.itemId;
        if (me && !resolvedData.author) {
          resolvedData.author = { connect: { id: String(me) } };
        }
        // Students' journals start private. Journals created inside a new
        // collection have no collection yet: VizJournal sets theirs.
        const collectionId = inputData?.vizJournal?.connect?.id;
        if (inputData?.isPrivate === undefined && collectionId) {
          resolvedData.isPrivate = await journalDefaultsPrivate(
            context,
            String(collectionId)
          );
        }
      }
      return resolvedData;
    },
  },
});
