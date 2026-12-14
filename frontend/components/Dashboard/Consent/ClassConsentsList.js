import { useState } from "react";
import { useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";

import { GET_CLASS_CONSENTS, GET_MY_CONSENTS } from "../../Queries/Consent";
import Chip from "../../DesignSystem/Chip";
import useRefetchOnFocus from "../../../lib/useRefetchOnFocus";
import ConsentProtocolCard from "./ConsentProtocolCard";
import StudentCopyAction from "./StudentCopyAction";
import { isSharedWithClass, reviewStatusOf } from "./consentProtocolLevel";

// Protocols linked to the picked class. Students ("From your teacher") see
// what the teaching team shared, with their one action; the teaching team
// sees every protocol linked to the class, students' copies included, and
// can narrow it to those waiting for review.
export default function ClassConsentsList({ user, klass, asStaff }) {
  const { t } = useTranslation("dashboard");
  const [onlySubmitted, setOnlySubmitted] = useState(false);

  const consentsQuery = useQuery(GET_CLASS_CONSENTS, {
    variables: { classIds: [klass?.id] },
    skip: !klass?.id,
    fetchPolicy: "cache-and-network",
  });
  const mineQuery = useQuery(GET_MY_CONSENTS, {
    variables: { userId: user?.id },
    skip: asStaff || !user?.id,
    fetchPolicy: "cache-and-network",
  });
  useRefetchOnFocus(() => {
    if (klass?.id) consentsQuery.refetch();
    if (!asStaff && user?.id) mineQuery.refetch();
  });

  const rows = (consentsQuery.data?.consents || [])
    .filter((consent) => asStaff || isSharedWithClass(consent, klass))
    .filter(
      (consent) => !onlySubmitted || reviewStatusOf(consent) === "submitted"
    );
  const myConsents = mineQuery.data?.consents || [];

  if (consentsQuery.error) {
    return (
      <p className="consentListError" role="alert">
        {t("consentAdmin.loadClassError", {}, {
          default: "We couldn’t load your class protocols. Please try again.",
        })}
      </p>
    );
  }

  if (consentsQuery.loading && !consentsQuery.data) {
    return (
      <p className="consentListLoading">
        {t("consentAdmin.loading", {}, { default: "Loading…" })}
      </p>
    );
  }

  return (
    <>
      {asStaff && (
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

      {rows.length === 0 ? (
        <div className="consentListEmpty">
          <h3>
            {onlySubmitted
              ? t("consentAdmin.noSubmittedProtocols", {}, {
                  default: "No protocol is waiting for review.",
                })
              : asStaff
              ? t("consentAdmin.noClassProtocolsStaff", {}, {
                  default: "No protocol is linked to this class yet.",
                })
              : t("consentAdmin.noSharedProtocols", {}, {
                  default: "Your teaching team hasn’t shared a protocol with this class yet.",
                })}
          </h3>
          {asStaff && !onlySubmitted && (
            <p>
              {t("consentAdmin.noClassProtocolsInfo", {}, {
                default:
                  "Link one of your protocols to a class in its settings to share it with the class's students.",
              })}
            </p>
          )}
        </div>
      ) : (
        <div className="consentCardGrid">
          {rows.map((consent) => (
            <ConsentProtocolCard
              key={consent.id}
              consent={consent}
              user={user}
              showStatus={asStaff}
              href={`/dashboard/irb/${consent.code}`}
              action={
                asStaff ? null : (
                  <StudentCopyAction
                    source={consent}
                    klass={klass}
                    myConsents={myConsents}
                    user={user}
                  />
                )
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
