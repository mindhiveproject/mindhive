import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { useRouter } from "next/router";
import Link from "next/link";
import useTranslation from "next-translate/useTranslation";

import {
  GET_CLASS_CONSENTS,
  GET_MY_CONSENTS,
  GET_MY_CONSENT_CLASSES,
} from "../../Queries/Consent";
import { COPY_CONSENT_FOR_CLASS } from "../../Mutations/Consent";
import Button from "../../DesignSystem/Button";
import Chip from "../../DesignSystem/Chip";
import useRefetchOnFocus from "../../../lib/useRefetchOnFocus";
import { ReviewStatusChip } from "./ConsentChips";
import {
  classConsentLevel,
  isSharedWithClass,
  isTeachingTeamMember,
  levelRules,
  reviewStatusOf,
} from "./consentProtocolLevel";

function uniqueById(items) {
  const seen = new Map();
  (items || []).forEach((item) => {
    if (item?.id && !seen.has(item.id)) seen.set(item.id, item);
  });
  return [...seen.values()];
}

// Class protocols tab: protocols linked to my classes. Students see what the
// teaching team shared, with a Copy action; the teaching team sees every
// protocol linked to its classes, students' copies included.
export default function ClassConsentsList({ user }) {
  const { t } = useTranslation("dashboard");
  const router = useRouter();
  const [onlySubmitted, setOnlySubmitted] = useState(false);
  const [copyingId, setCopyingId] = useState(null);
  const [copyError, setCopyError] = useState(null);

  const classesQuery = useQuery(GET_MY_CONSENT_CLASSES, {
    fetchPolicy: "cache-and-network",
  });
  const me = classesQuery.data?.authenticatedItem;
  const studentClasses = uniqueById(me?.studentIn);
  const staffClasses = uniqueById([
    ...(me?.teacherIn || []),
    ...(me?.teachingTeamIn || []),
  ]);
  const classes = uniqueById([...staffClasses, ...studentClasses]);
  const classIds = classes.map((c) => c.id);

  const consentsQuery = useQuery(GET_CLASS_CONSENTS, {
    variables: { classIds },
    skip: classIds.length === 0,
    fetchPolicy: "cache-and-network",
  });
  useRefetchOnFocus(() => {
    classesQuery.refetch();
    if (classIds.length) consentsQuery.refetch();
  });

  const [copyConsent] = useMutation(COPY_CONSENT_FOR_CLASS, {
    refetchQueries: [{ query: GET_MY_CONSENTS, variables: { userId: user?.id } }],
  });

  const classById = new Map(classes.map((c) => [c.id, c]));
  const rows = (consentsQuery.data?.consents || [])
    .map((consent) => {
      const klass = classById.get(consent?.class?.id);
      if (!klass) return null;
      const isStaff = isTeachingTeamMember(klass, user?.id);
      if (!isStaff && !isSharedWithClass(consent, klass)) return null;
      return { consent, klass, isStaff };
    })
    .filter(Boolean)
    .filter(
      (row) =>
        !onlySubmitted || reviewStatusOf(row.consent) === "submitted"
    );
  const isStaffSomewhere = staffClasses.length > 0;

  async function handleCopy(consent, klass) {
    setCopyError(null);
    setCopyingId(consent.id);
    try {
      const { data } = await copyConsent({
        variables: { consentId: consent.id, classId: klass.id },
      });
      const copy = data?.copyConsentForClass;
      if (!copy?.code) return;
      const editable = copy?.settings?.review?.status !== "approved";
      router.push({
        pathname: `/dashboard/irb/${copy.code}`,
        query: editable ? { action: "edit" } : {},
      });
    } catch (err) {
      setCopyError(err?.message);
    } finally {
      setCopyingId(null);
    }
  }

  if (classesQuery.error || consentsQuery.error) {
    return (
      <p className="consentListError" role="alert">
        {t("consentAdmin.loadClassError", {}, {
          default: "We couldn’t load your class protocols. Please try again.",
        })}
      </p>
    );
  }

  if (
    (classesQuery.loading && !classesQuery.data) ||
    (consentsQuery.loading && !consentsQuery.data && classIds.length > 0)
  ) {
    return (
      <p className="consentListLoading">
        {t("consentAdmin.loading", {}, { default: "Loading…" })}
      </p>
    );
  }

  return (
    <>
      {isStaffSomewhere && (
        <div className="consentListFilters">
          <Chip
            label={t("consentAdmin.waitingForReview", {}, {
              default: "Waiting for review",
            })}
            selected={onlySubmitted}
            onClick={() => setOnlySubmitted((value) => !value)}
          />
        </div>
      )}

      {copyError && (
        <p className="consentListError" role="alert">
          {copyError}
        </p>
      )}

      {rows.length === 0 ? (
        <div className="consentListEmpty">
          <h3>
            {onlySubmitted
              ? t("consentAdmin.noSubmittedProtocols", {}, {
                  default: "No protocol is waiting for review.",
                })
              : t("consentAdmin.noClassProtocols", {}, {
                  default: "No protocol is shared with your classes yet.",
                })}
          </h3>
          {isStaffSomewhere && !onlySubmitted && (
            <p>
              {t("consentAdmin.noClassProtocolsInfo", {}, {
                default:
                  "Link one of your protocols to a class in its settings to share it with the class's students.",
              })}
            </p>
          )}
        </div>
      ) : (
        <div className="consentListContainer">
          <div className="consentListHeader hasClassColumns">
            <div>{t("consentAdmin.title", {}, { default: "Title" })}</div>
            <div>{t("consentAdmin.class", {}, { default: "Class" })}</div>
            <div>{t("consentAdmin.owner", {}, { default: "Owner" })}</div>
            <div>{t("consentAdmin.statusColumn", {}, { default: "Status" })}</div>
            <div aria-hidden="true" />
          </div>
          <div className="consentListBoard">
            {rows.map(({ consent, klass, isStaff }) => {
              const rules = levelRules(classConsentLevel(klass));
              const isOwner = consent?.author?.id === user?.id;
              return (
                <div
                  key={consent.id}
                  className="consentListRow hasClassColumns hasActions"
                >
                  <div className="consentListRowTitle">
                    <Link
                      className="consentListRowLink"
                      href={`/dashboard/irb/${consent.code}`}
                    >
                      {consent.title}
                    </Link>
                  </div>
                  <div className="consentListRowMeta">{klass.title}</div>
                  <div className="consentListRowMeta">
                    {isOwner
                      ? t("consentAdmin.you", {}, { default: "You" })
                      : consent?.author?.username}
                  </div>
                  <div className="consentListRowAction">
                    <ReviewStatusChip consent={consent} />
                  </div>
                  <div className="consentListRowAction">
                    {!isStaff &&
                      (rules.enabled ? (
                        <Button
                          variant="outline"
                          type="button"
                          disabled={copyingId === consent.id}
                          onClick={() => handleCopy(consent, klass)}
                        >
                          {t("consentAdmin.copy", {}, { default: "Copy" })}
                        </Button>
                      ) : (
                        <span className="consentListRowMeta">
                          {t("consentAdmin.copyingOff", {}, {
                            default: "Turned off for this class",
                          })}
                        </span>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
