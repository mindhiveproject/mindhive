import { useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";

import { GET_MY_CONSENTS } from "../../Queries/Consent";
import useRefetchOnFocus from "../../../lib/useRefetchOnFocus";
import ConsentProtocolCard from "./ConsentProtocolCard";

export default function ConsentsList({ user }) {
  const { t } = useTranslation("dashboard");
  const { data, error, loading, refetch } = useQuery(GET_MY_CONSENTS, {
    variables: { userId: user?.id },
    skip: !user?.id,
    // Show cached protocols instantly, then refresh so newly created or
    // copied protocols always appear.
    fetchPolicy: "cache-and-network",
  });

  useRefetchOnFocus(refetch, !!user?.id);

  const consents = data?.consents || [];

  if (error) {
    return (
      <p className="consentListError" role="alert">
        {t(
          "consentAdmin.loadError",
          {},
          {
            default: "We couldn’t load your protocols. Please try again.",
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
            "consentAdmin.noProtocols",
            {},
            {
              default: "You don’t have any consent protocols yet.",
            }
          )}
        </h3>
        <p>
          {t(
            "consentAdmin.noProtocolsInfo",
            {},
            {
              default:
                "Create a new protocol, or customize one of the public protocols.",
            }
          )}
        </p>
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
          showStatus
          href={{
            pathname: `/dashboard/irb/${consent?.code}`,
            query: { action: "settings" },
          }}
        />
      ))}
    </div>
  );
}
