import { useQuery } from "@apollo/client";
import Link from "next/link";
import useTranslation from "next-translate/useTranslation";

import { GET_MY_CONSENTS, GET_PUBLIC_CONSENTS } from "../../Queries/Consent";
import Button from "../../DesignSystem/Button";
import useRefetchOnFocus from "../../../lib/useRefetchOnFocus";
import StudentCopyAction from "./StudentCopyAction";
import ConsentProtocolCard from "./ConsentProtocolCard";

// Public protocols. Everyone but students customizes one into a new protocol
// of their own; a student (`studentClass`) copies it for that class instead.
export default function PublicConsentsList({ user, studentClass }) {
  const { t } = useTranslation("dashboard");
  const { data, error, loading, refetch } = useQuery(GET_PUBLIC_CONSENTS, {
    fetchPolicy: "cache-and-network",
  });
  const mineQuery = useQuery(GET_MY_CONSENTS, {
    variables: { userId: user?.id },
    skip: !studentClass || !user?.id,
    fetchPolicy: "cache-and-network",
  });
  useRefetchOnFocus(() => {
    refetch();
    if (studentClass && user?.id) mineQuery.refetch();
  });
  const consents = data?.consents || [];

  if (error) {
    return (
      <p className="consentListError" role="alert">
        {t(
          "consentAdmin.loadPublicError",
          {},
          {
            default: "We couldn’t load the public protocols. Please try again.",
          }
        )}
      </p>
    );
  }

  if (loading && !data) {
    return (
      <p className="consentListLoading">
        {t("consentAdmin.loading", {}, { default: "Loading…" })}
      </p>
    );
  }

  if (consents.length === 0) {
    return (
      <div className="consentListEmpty">
        <h3>
          {t(
            "consentAdmin.noPublicProtocols",
            {},
            {
              default: "There are no public protocols yet.",
            }
          )}
        </h3>
      </div>
    );
  }

  return (
    <div className="consentCardGrid">
      {consents.map((consent) => (
        <ConsentProtocolCard
          key={consent.id}
          consent={consent}
          user={user}
          href={`/dashboard/irb/${consent?.code}`}
          action={
            studentClass ? (
              <StudentCopyAction
                source={consent}
                klass={studentClass}
                myConsents={mineQuery.data?.consents}
                user={user}
              />
            ) : (
              // opens a prefilled new protocol; nothing is copied yet
              <Link
                href={{
                  pathname: "/dashboard/irb/add",
                  query: { from: consent?.code },
                }}
              >
                <Button variant="outline" type="button">
                  {t("consentAdmin.customize", {}, { default: "Customize" })}
                </Button>
              </Link>
            )
          }
        />
      ))}
    </div>
  );
}
