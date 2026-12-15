import { useState } from "react";
import { useMutation } from "@apollo/client";
import { useRouter } from "next/router";
import Link from "next/link";
import useTranslation from "next-translate/useTranslation";

import { GET_MY_CONSENTS } from "../../Queries/Consent";
import { COPY_CONSENT_FOR_CLASS } from "../../Mutations/Consent";
import Button from "../../DesignSystem/Button";
import { classConsentLevel, levelRules } from "./consentProtocolLevel";

// The student's copy of `source` made for `klass`, if any
export function copyOfFor(myConsents, source, klass, userId) {
  return (myConsents || []).find(
    (c) =>
      c?.copiedFrom?.id === source?.id &&
      c?.class?.id === klass?.id &&
      c?.author?.id === userId
  );
}

export function copyHref(copy) {
  const approved = copy?.settings?.review?.status === "approved";
  return {
    pathname: `/dashboard/irb/${copy?.code}`,
    query: approved ? {} : { action: "edit" },
  };
}

// A student's one action on a protocol shared with their class or a public
// one: "Use this protocol" (no edits: the copy is ready at once), "Make my
// copy" (edits allowed: the copy opens in the editor), or "Open my copy"
// once they have one for this class.
export default function StudentCopyAction({ source, klass, myConsents, user }) {
  const { t } = useTranslation("dashboard");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [copyConsent] = useMutation(COPY_CONSENT_FOR_CLASS, {
    refetchQueries: [{ query: GET_MY_CONSENTS, variables: { userId: user?.id } }],
  });

  const existing = copyOfFor(myConsents, source, klass, user?.id);
  if (existing) {
    return (
      <Link href={copyHref(existing)} onClick={(e) => e.stopPropagation()}>
        <Button variant="text" type="button">
          {t("consentAdmin.openMyCopy", {}, { default: "Open my copy" })}
        </Button>
      </Link>
    );
  }

  const { allowsEdits } = levelRules(classConsentLevel(klass));

  async function handleCopy(e) {
    e.stopPropagation();
    setError(null);
    setBusy(true);
    try {
      const { data } = await copyConsent({
        variables: { consentId: source.id, classId: klass.id },
      });
      const copy = data?.copyConsentForClass;
      if (copy?.code) router.push(copyHref(copy));
    } catch (err) {
      setError(err?.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="consentCopyAction">
      <Button
        variant="outline"
        type="button"
        disabled={busy || !klass?.id}
        onClick={handleCopy}
      >
        {allowsEdits
          ? t("consentAdmin.makeMyCopy", {}, { default: "Make my copy" })
          : t("consentAdmin.useProtocol", {}, { default: "Use this protocol" })}
      </Button>
      {error && (
        <span className="consentListError" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
