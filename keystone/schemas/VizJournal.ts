// Journal wrapper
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

import {
  adminOnlyFieldAccess,
  canShareJournal,
  journalDefaultsPrivate,
  journalListAccess,
  journalParentGuard,
} from "../access";

export const VizJournal = list({
  // Signed-in users only: the team of the journal's study or project, plus
  // admin-marked templates for reading. See lib/journalAccess.js.
  access: journalListAccess("VizJournal"),
  fields: {
    title: text(),
    description: text(),
    isPublic: checkbox({ isFilterable: true, access: adminOnlyFieldAccess }),
    isTemplate: checkbox({ isFilterable: true, access: adminOnlyFieldAccess }),
    isFeatured: checkbox({ isFilterable: true, access: adminOnlyFieldAccess }),
    settings: json(),
    content: json(),
    study: relationship({
      ref: "Study.vizJournals",
    }),
    project: relationship({
      ref: "ProposalBoard.vizJournals",
    }),
    vizParts: relationship({
      ref: "VizPart.vizJournal",
      many: true,
    }),
    createdAt: timestamp({
      defaultValue: { kind: "now" },
    }),
    updatedAt: timestamp(),
  },
  hooks: {
    validateInput: journalParentGuard("VizJournal"),
    // Journals created along with a new collection: a student's start private,
    // as when added to an existing collection (VizPart resolveInput), unless
    // the input chose.
    async afterOperation({ operation, item, inputData, context }: any) {
      if (operation !== "create" || !item?.id) return;
      const created = inputData?.vizParts?.create;
      const nested = Array.isArray(created) ? created : created ? [created] : [];
      if (!nested.length) return;
      if (!(await journalDefaultsPrivate(context, String(item.id)))) return;
      // A student's choice to share stands only where the class allows it.
      if (
        nested.some((p: any) => p?.isPrivate !== undefined) &&
        (await canShareJournal(context, String(item.id)))
      ) {
        return;
      }
      const parts = await context.sudo().query.VizPart.findMany({
        where: { vizJournal: { id: { equals: String(item.id) } } },
        query: "id",
      });
      if (!parts.length) return;
      await context.sudo().query.VizPart.updateMany({
        data: parts.map((p: { id: string }) => ({
          where: { id: p.id },
          data: { isPrivate: true },
        })),
      });
    },
  },
});
