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
  virtual,
} from "@keystone-6/core/fields";
import slugify from "slugify";
import uniqid from "uniqid";

import { signedInWrites, authorOrCollaboratorFilter, authorFilter } from "../access";
import { isTrustedConsentWrite, trustedConsentContext } from "../lib/trustedConsentWrite";

const {
  decodeJson,
  copyStateOf,
  sameJson,
} = require("../lib/consentProtocols");

// Written only by the review and copy mutations (lib/trustedConsentWrite)
const PROTECTED_SETTINGS = ["review", "copy"];

// Write `value` back in the form the field arrived in (a string on SQLite)
function encodeLike(original: unknown, value: unknown) {
  return typeof original === "string" ? JSON.stringify(value) : value;
}

export const Consent = list({
  access: {
    // Anyone may read (participants need studies/tasks); changes need a
    // signed-in owner.
    operation: signedInWrites,
    filter: {
      update: authorOrCollaboratorFilter,
      delete: authorFilter,
    },
  },
  fields: {
    code: text({
      isIndexed: "unique",
      isFilterable: true,
      access: {
        read: () => true,
        create: () => true,
        update: () => true,
      },
      hooks: {
        async resolveInput({ operation }) {
          if (operation === "create") {
            return uniqid();
          }
        },
      },
    }),
    title: text({ validation: { isRequired: true } }),
    public: checkbox(),
    description: text(),
    organization: text(),
    info: json(),
    settings: json(),
    author: relationship({
      ref: "Profile.consentCreatorIn",
      hooks: {
        async resolveInput({ context, operation, inputData }) {
          if (operation === "create") {
            return { connect: { id: context.session.itemId } };
          } else {
            return inputData.author;
          }
        },
      },
    }),
    collaborators: relationship({
      ref: "Profile.collaboratorInConsent",
      many: true,
      hooks: {
        async resolveInput({ context, operation, inputData }) {
          if (operation === "create") {
            // keep the collaborators picked at creation, plus the creator
            const selfId = context.session.itemId;
            const picked = [inputData.collaborators?.connect || []]
              .flat()
              .filter((c: { id?: string }) => c?.id && c.id !== selfId);
            return { connect: [...picked, { id: selfId }] };
          } else {
            return inputData.collaborators;
          }
        },
      },
    }),
    // class whose teaching team reviews the protocol (student protocols)
    class: relationship({ ref: "Class" }),
    studies: relationship({
      ref: "Study.consent",
      many: true,
    }),
    tasks: relationship({
      ref: "Task.consent",
      many: true,
    }),
    // A student's copy of a protocol shared with their class (or of a public
    // one), made by copyConsentForClass. Until the student edits it, the copy
    // follows the original (see afterOperation).
    copiedFrom: relationship({
      ref: "Consent.copies",
      access: { create: () => false, update: () => false },
    }),
    copies: relationship({
      ref: "Consent.copiedFrom",
      many: true,
      access: { create: () => false, update: () => false },
    }),
    // "same" | "edited" | "edited-source-changed", or null when not a copy
    copyState: virtual({
      field: graphql.field({
        type: graphql.String,
        async resolve(item: any, _args, context) {
          const copiedFromId = item.copiedFromId ? String(item.copiedFromId) : null;
          let sourceUpdatedAt = null;
          const settings = decodeJson(item.settings);
          if (copiedFromId && settings?.copy?.editedAt) {
            const source = await context.sudo().query.Consent.findOne({
              where: { id: copiedFromId },
              query: "updatedAt",
            });
            sourceUpdatedAt = source?.updatedAt || null;
          }
          return copyStateOf({ settings, copiedFromId, sourceUpdatedAt });
        },
      }),
    }),
    createdAt: timestamp({
      defaultValue: { kind: "now" },
    }),
    updatedAt: timestamp(),
  },
  hooks: {
    async resolveInput({ operation, resolvedData, item, context }) {
      if (isTrustedConsentWrite(context)) return resolvedData;
      const data: any = { ...resolvedData };
      const previous = operation === "update" ? decodeJson(item?.settings) || {} : {};

      // review and copy state keep their stored values
      if (data.settings !== undefined) {
        const next = { ...(decodeJson(data.settings) || {}) };
        for (const key of PROTECTED_SETTINGS) {
          if (previous[key] !== undefined) next[key] = previous[key];
          else delete next[key];
        }
        data.settings = encodeLike(data.settings, next);
      }

      if (operation === "update") {
        const contentChanged =
          (data.info !== undefined && !sameJson(data.info, item?.info)) ||
          (data.title !== undefined && data.title !== item?.title) ||
          (data.description !== undefined && data.description !== item?.description);
        if (contentChanged) data.updatedAt = new Date();

        // a student's first edit to a copy makes it a snapshot of its own
        const infoChanged = data.info !== undefined && !sameJson(data.info, item?.info);
        if (infoChanged && item?.copiedFromId && !previous.copy?.editedAt) {
          const base = data.settings !== undefined ? decodeJson(data.settings) || {} : previous;
          const next = {
            ...base,
            copy: { ...(previous.copy || {}), editedAt: new Date().toISOString() },
          };
          data.settings = encodeLike(data.settings ?? item?.settings, next);
        }
      }
      return data;
    },
    // A protocol approved by its class teaching team is locked: only that
    // team may change it (reviewConsent reopens it for more work).
    async validateInput({ operation, item, context, addValidationError }) {
      if (operation !== "update") return;
      if (isTrustedConsentWrite(context)) return;
      if (decodeJson(item?.settings)?.review?.status !== "approved") return;
      const sessionId = context.session?.itemId;
      const cl = item?.classId
        ? await context.sudo().query.Class.findOne({
            where: { id: String(item.classId) },
            query: "creator { id } teachingTeam { id }",
          })
        : null;
      const teamIds = [
        cl?.creator?.id,
        ...(cl?.teachingTeam || []).map((p: { id: string }) => p.id),
      ];
      if (!sessionId || !teamIds.includes(sessionId)) {
        addValidationError(
          "This protocol was approved and is locked. Ask your teacher to reopen it to make changes."
        );
      }
    },
    // Copies a student has not edited follow the original's forms, so the
    // teaching team can still fix a protocol it shared.
    async afterOperation({ operation, item, originalItem, context }) {
      if (operation !== "update" || !item) return;
      if (sameJson((item as any).info, (originalItem as any)?.info)) return;
      const copies = await context.sudo().query.Consent.findMany({
        where: { copiedFrom: { id: { equals: String(item.id) } } },
        query: "id settings",
      });
      const unedited = copies.filter((copy: any) => !copy.settings?.copy?.editedAt);
      if (unedited.length === 0) return;
      const trusted = trustedConsentContext(context);
      const info = decodeJson((item as any).info);
      for (const copy of unedited) {
        try {
          await trusted.db.Consent.updateOne({
            where: { id: copy.id },
            data: { info },
          });
        } catch (e) {
          // eslint-disable-next-line no-console
          console.error(`Failed to sync consent copy ${copy.id}:`, e);
        }
      }
    },
  },
});
