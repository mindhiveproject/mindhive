import { list } from "@keystone-6/core";
import {
  text,
  json,
  integer,
  checkbox,
  image,
  relationship,
  timestamp,
} from "@keystone-6/core/fields";
import { permissions } from "../access";

const isAdmin = ({ session }: any) =>
  !!session && permissions.canAccessAdminUI({ session });

// A reusable, browsable data source: a stored yq-data processing graph, which
// names the devices it reads and what it outputs. This is the catalog
// entry ("Muse Band Power", "Face Tracking" in the builder); a study or a
// visual instantiates it through a join list (StudyDataSource / VisualDataSource)
// that holds the per-use configuration.
//
// MindHive already has an unrelated `Datasource` list for Data-Tool tabular
// sources — this is a separate concept and a separate name.
export const DataSourceBlock = list({
  access: {
    operation: {
      query: () => true,
      create: ({ session }) => !!session?.itemId,
      update: ({ session }) => !!session?.itemId,
      delete: ({ session }) => !!session?.itemId,
    },
    item: {
      // Author, any listed collaborator, or an admin may edit the block.
      update: async ({ session, item, context }) => {
        if (!session?.itemId) return false;
        if (isAdmin({ session })) return true;
        if (item.authorId === session.itemId) return true;
        const block = await context.query.DataSourceBlock.findOne({
          where: { id: String(item.id) },
          query: "collaborators { id }",
        });
        return (block?.collaborators || []).some(
          (c: { id: string }) => c.id === session.itemId
        );
      },
      // Deleting stays with the author or an admin. An admin can delete a
      // built-in block (authorId null) too — only a non-admin needs to be
      // the author.
      delete: ({ session, item }) => {
        if (!session?.itemId) return false;
        if (isAdmin({ session })) return true;
        return item.authorId != null && item.authorId === session.itemId;
      },
    },
  },
  fields: {
    title: text({ validation: { isRequired: true } }),
    slug: text({ isIndexed: "unique", isFilterable: true }),
    description: text(),
    // The "Requires the Muse Device" line shown on the block card.
    requirementLabel: text(),
    cover: image({ storage: "cover_images" }),

    // null author = a built-in block shipped by MindHive.
    author: relationship({ ref: "Profile.authoredDataSourceBlocks" }),
    collaborators: relationship({
      ref: "Profile.collaboratorInDataSourceBlock",
      many: true,
    }),
    favoritedBy: relationship({
      ref: "Profile.favoriteDataSourceBlocks",
      many: true,
    }),
    isOfficial: checkbox({ defaultValue: false, isFilterable: true }),
    published: checkbox({ defaultValue: false, isFilterable: true }),

    // Superseded by `graph.receivers` and `Pipeline.describe()`; read only for
    // a block stored before its receivers moved into the graph (see
    // `blockInputs` in frontend/lib/yqOutputs.js). Empty on blocks written now,
    // and safe to drop once no stored block still uses them.
    inputs: json({ defaultValue: [] }),
    outputs: json({ defaultValue: [] }),

    // A yq-data PipelineGraph, stored verbatim and rehydrated with
    // `new Pipeline(graph)`. The block is this graph and nothing else:
    //   { nodes: [{ id, method, parameters, receiver, stream, label, expects? }],
    //     edges: [{ from: [nodeId], to: [nodeId, port] }],
    //     receivers: { [inputId]: { device, label, required, options } },
    //     outputs?: [{ node, stream? }] }
    // `receivers` are the device slots the catalog UI turns into Connect rows,
    // keyed by the id source nodes name in `receiver`. `device` is a yq-data
    // receiver type ("muse", "face_landmark", "lsl", … — `registeredReceivers()`)
    // and `options` what it is built with; a study or visual lays its own
    // `inputBindings[id].options` over them (see
    // Studies/Run/DataSources/receivers.js).
    // `outputs` is what leaves the graph — what a visual maps, and the only
    // thing whose aggregates reach the server — and defaults to its terminal
    // nodes. What each output carries (its channels) is not stored: it comes
    // from `Pipeline.describe()`, before a device connects and as one
    // announces more (see frontend/lib/yqOutputs.js).
    graph: json({ defaultValue: { nodes: [], edges: [] } }),

    // Deprecated, nothing reads it any more. Kept only because the frontend on
    // main still selects it: dropping the field before that frontend is
    // replaced makes every data source query fail validation. Remove it (and
    // the column) in the release after this one ships.
    settingsSchema: json({ defaultValue: [] }),

    version: integer({ defaultValue: 1 }),

    studyInstances: relationship({
      ref: "StudyDataSource.block",
      many: true,
    }),
    visualInstances: relationship({
      ref: "VisualDataSource.block",
      many: true,
    }),

    createdAt: timestamp({ defaultValue: { kind: "now" } }),
    updatedAt: timestamp({
      hooks: {
        resolveInput({ operation }) {
          if (operation === "update") return new Date().toISOString();
          return undefined;
        },
      },
    }),
  },
});
