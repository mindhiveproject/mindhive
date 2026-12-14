import { useQuery } from "@apollo/client";
import Link from "next/link";
import useTranslation from "next-translate/useTranslation";

import { GET_MY_CONSENTS } from "../../Queries/Consent";
import useRefetchOnFocus from "../../../lib/useRefetchOnFocus";
import ConsentProtocolCard from "./ConsentProtocolCard";
import {
  classConsentRules,
  isCopy,
  ownProtocolFor,
} from "./consentProtocolLevel";

// A student's protocols for the picked class (plus any older one linked to
// no class), each as a card with its status and latest update
export default function StudentConsentsList({ user, klass, browseHref }) {
  const { t } = useTranslation("dashboard");
  const { data, error, loading, refetch } = useQuery(GET_MY_CONSENTS, {
    variables: { userId: user?.id },
    skip: !user?.id,
    fetchPolicy: "cache-and-network",
  });
  useRefetchOnFocus(refetch, !!user?.id);

  const consents = (data?.consents || []).filter(
    (c) => !c?.class?.id || c.class.id === klass?.id
  );
  const { allowsOwn } = classConsentRules(klass);
  const hasOwn = !!ownProtocolFor(data?.consents, klass, user?.id);
  const classTitle = klass?.title || "";
  // a copy, or the student's own protocol where the class allows it
  const usable = (c) =>
    isCopy(c) || (allowsOwn && !!klass?.id && c?.class?.id === klass.id);

  // Why a protocol can't go in a study, as { label, info }, or null
  const blockOf = (c) => {
    if (usable(c)) return null;
    if (!c?.class?.id) {
      return {
        label: t("consentAdmin.unusable.noClassLabel", {}, {
          default: "Not linked to a class",
        }),
        // linking it makes it the student's own protocol for the class
        info:
          allowsOwn && !hasOwn
            ? t("consentAdmin.unusable.noClassLinkable", { class: classTitle }, {
                default:
                  "You made this protocol before protocols belonged to a class, so it can’t go in a study. Link it to {{class}} in its settings: your teacher then reviews it before you use it.",
              })
            : t("consentAdmin.unusable.noClass", {}, {
                default:
                  "You made this protocol before protocols belonged to a class, so it can’t go in a study. Start from a protocol your teaching team shared instead.",
              }),
      };
    }
    return {
      label: t("consentAdmin.unusable.ownLabel", {}, {
        default: "Not accepted by this class",
      }),
      info: t("consentAdmin.unusable.own", { class: classTitle }, {
        default:
          "You wrote this protocol yourself, and {{class}} only uses copies of protocols your teaching team shared. Start from one of those instead.",
      }),
    };
  };

  if (error) {
    return (
      <p className="consentListError" role="alert">
        {t("consentAdmin.loadError", {}, {
          default: "We couldn’t load your protocols. Please try again.",
        })}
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
          {t("consentAdmin.studentEmpty", {}, {
            default: "You don’t have a protocol for this class yet.",
          })}
        </h3>
        <p>
          {allowsOwn
            ? t("consentAdmin.studentEmptyInfoOwn", {}, {
                default:
                  "Start from a protocol your teaching team shared, or write one of your own. Either way your teacher reviews it before you use it in a study.",
              })
            : t("consentAdmin.studentEmptyInfo", {}, {
                default:
                  "Start from a protocol your teaching team shared: you’ll get your own copy to use in your study.",
              })}{" "}
          <Link href={browseHref}>
            {t("consentAdmin.browseShared", {}, {
              default: "See what your teacher shared",
            })}
          </Link>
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
          showStatus={usable(consent)}
          forStudent
          pointToStudy
          href={`/dashboard/irb/${consent.code}`}
          warning={blockOf(consent)?.label || null}
          warningInfo={blockOf(consent)?.info || null}
        />
      ))}
    </div>
  );
}
