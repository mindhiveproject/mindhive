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
