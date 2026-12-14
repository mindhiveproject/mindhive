/**
 * copyConsentForClass: a student copies a consent protocol into one of their
 * classes, so they can attach the copy to their studies.
 *
 * What may be copied, and whether the copy is locked, follows the class's
 * consent protocol level (lib/consentProtocols.js). A locked copy is approved
 * at once; an editable one goes through teacher review like any protocol.
 * A student keeps one copy per protocol and class: copying again returns it.
 * Writes use a trusted sudo context (lib/trustedConsentWrite) because the
 * copy's review and copy state are protected from ordinary writes.
 */

import { snapshotSections } from "./consentReview";
import { trustedConsentContext } from "../lib/trustedConsentWrite";

const { checkCopyRequest, copySettings } = require("../lib/consentProtocols");

export async function copyConsentForClass(
  _root: unknown,
  { consentId, classId }: { consentId: string; classId: string },
  context: any
) {
  const sessionId = context.session?.itemId;
  if (!sessionId) throw new Error("You must be signed in.");

  const sudo = context.sudo();
  const klass = await sudo.query.Class.findOne({
    where: { id: classId },
    query: `id settings creator { id } teachingTeam { id } networks { id }
      students(where: { id: { equals: "${String(sessionId).replace(/"/g, "")}" } }) { id }`,
  });
  if (!klass) throw new Error("This class could not be found.");

  const source = await sudo.query.Consent.findOne({
    where: { id: consentId },
    query: "id title description organization info settings public class { id } author { id }",
  });

  const check = checkCopyRequest({ source, klass, userId: sessionId });
  if (!check.ok) throw new Error(check.reason);

  const [existing] = await sudo.query.Consent.findMany({
    where: {
      author: { id: { equals: sessionId } },
      copiedFrom: { id: { equals: consentId } },
      class: { id: { equals: classId } },
    },
    query: "id",
    take: 1,
  });
  if (existing) return context.db.Consent.findOne({ where: { id: existing.id } });

  const locked = !check.rules.allowsEdits;
  const now = new Date().toISOString();
  const sections = locked
    ? await snapshotSections(context, { class: { id: klass.id, networks: klass.networks } })
    : undefined;

  const created = await trustedConsentContext(context).db.Consent.createOne({
    data: {
      title: source.title,
      description: source.description || "",
      organization: source.organization || "",
      info: source.info,
      // a copy is never public, whatever its source
      public: false,
      settings: copySettings({ source, locked, fromPublic: check.fromPublic, now, sections }),
      class: { connect: { id: classId } },
      copiedFrom: { connect: { id: consentId } },
    },
  });

  return context.db.Consent.findOne({ where: { id: created.id } });
}
