import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import Card, { CardSection } from "../../DesignSystem/Card";
import Chip from "../../DesignSystem/Chip";
import { CopyStateChip, ReviewStatusChip } from "./ConsentChips";
import { lastActionLabel } from "./consentActivity";
import {
  PARTICIPANT_GROUPS,
  getConsentType,
  hasMinorGroup,
} from "./consentTypes";

const StyledProtocolCard = styled.div`
  height: 100%;
  min-width: 0;

  /* the footer sits at the bottom of equal-height cards in a grid */
  .protocolCardFooterSection {
    margin-top: auto;
  }
  /* the status chip wraps under the title when both don't fit */
  .protocolCardHeader {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px 12px;
  }
  .protocolCardHeading {
    display: grid;
    gap: 2px;
    flex: 1 1 14rem;
    min-width: 0;
  }
  .protocolCardTitle {
    margin: 0;
    font: var(--MH-Type-Title-Base, 500 16px/24px "Inter", sans-serif);
    font-weight: 600;
    color: var(--MH-Theme-Neutrals-Black, #171717);
    overflow-wrap: anywhere;
  }
  .protocolCardOrigin {
    margin: 0;
    font: 400 13px/18px "Inter", sans-serif;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
  .protocolCardStatus {
    flex: 0 1 auto;
    max-width: 100%;
  }
  .protocolCardDescription {
    margin: 10px 0 0;
    font: 400 14px/20px "Inter", sans-serif;
    color: var(--MH-Theme-Neutrals-Dark, #5d5763);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .protocolCardFacts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 12px 0 0;
    padding: 0;
    list-style: none;
  }
  .protocolCardFact {
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
    font: 500 12px/18px "Inter", sans-serif;
    color: var(--MH-Theme-Neutrals-Dark, #5d5763);
  }
  .protocolCardFact.isNotice {
    background: var(--MH-Theme-Warning-Light, #fdf3dc);
    color: var(--MH-Theme-Warning-Dark, #7a5300);
  }
  .protocolCardAttention {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 12px;
  }
  .protocolCardWarningInfo {
    flex-basis: 100%;
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
    color: #5f6368;
  }
  .protocolCardFooter {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
  }
  .protocolCardMeta {
    margin: 0;
    font: 400 13px/18px "Inter", sans-serif;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
  .protocolCardActions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
    margin-left: auto;
    font: var(--MH-Type-Label-Base, 500 14px/20px "Inter", sans-serif);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
  .protocolCardLink {
    font: var(--MH-Type-Label-Base, 500 14px/20px "Inter", sans-serif);
    color: var(--MH-Theme-Primary-Dark, #336f8a);
    text-decoration: none;
  }
  .protocolCardLink:hover,
  .protocolCardLink:focus-visible {
    text-decoration: underline;
  }
`;

function groupLabels(consent) {
  const groups = consent?.settings?.eligibility?.groups || [];
  return PARTICIPANT_GROUPS.filter((group) => groups.includes(group.key)).map(
    (group) => group.label
  );
}

function formNames(consent) {
  return (consent?.info || []).map((block) => block?.name).filter(Boolean);
}

// One consent protocol as a card:
//   header  title, "Copy of …", and its one status chip
//   body    description, then facts: who can take part, forms, parent
//           permission; a second chip only when something needs attention
//   footer  who wrote it, its last update, how many studies use it, and the
//           actions (Preview plus the main button)
// `compact` keeps the header and footer only (attached protocols).
// `warning` is a chip; `warningInfo` says why, in a sentence under it.
// `href` makes the whole card a link (the IRB area); without it, Preview
// opens the protocol in a new tab (the study builder keeps its changes).
// `pointToStudy` words a student's ready copy as usable in their study.
export default function ConsentProtocolCard({
  consent,
  user,
  href = null,
  showStatus = false,
  forStudent = false,
  pointToStudy = false,
  compact = false,
  warning = null,
  warningInfo = null,
  action = null,
}) {
  const { t } = useTranslation("dashboard");
  const groups = groupLabels(consent);
  const forms = formNames(consent);
  const needsParent = hasMinorGroup(
    consent?.settings?.eligibility?.groups || []
  );
  const showReview =
    (showStatus || compact) && (consent?.class || consent?.settings?.review);
  const isMine = !!user?.id && consent?.author?.id === user.id;
  const lastAction = lastActionLabel(consent, t);
  const studies = consent?.studiesCount || 0;

  const meta = [
    isMine
      ? t("consentCard.byYou", {}, { default: "By you" })
      : consent?.author?.username
      ? t(
          "consentCard.by",
          { name: consent.author.username },
          {
            default: "By {{name}}",
          }
        )
      : null,
    lastAction,
    studies === 1
      ? t("consentCard.usedInOne", {}, { default: "Used in 1 study" })
      : studies > 1
      ? t(
          "consentCard.usedIn",
          { count: studies },
          {
            default: "Used in {{count}} studies",
          }
        )
      : null,
  ].filter(Boolean);

  // the copy state is only worth a chip once the copy and original differ
  const showCopyState = consent?.copyState && consent.copyState !== "same";

  return (
    <StyledProtocolCard>
      <Card
        variant="outline"
        padding={0}
        href={href}
        ariaLabel={href ? consent?.title : undefined}
      >
        <CardSection>
          <div className="protocolCardHeader">
            <div className="protocolCardHeading">
              <p className="protocolCardTitle">{consent?.title}</p>
              {consent?.copiedFrom?.title && (
                <p className="protocolCardOrigin">
                  {t(
                    "consentAdmin.copyOf",
                    { title: consent.copiedFrom.title },
                    {
                      default: `Copy of "${consent.copiedFrom.title}"`,
                    }
                  )}
                </p>
              )}
            </div>
            {showReview && (
              <span className="protocolCardStatus">
                <ReviewStatusChip
                  consent={consent}
                  forStudent={forStudent}
                  pointToStudy={pointToStudy}
                />
              </span>
            )}
          </div>

          {!compact && consent?.description && (
            <p className="protocolCardDescription">{consent.description}</p>
          )}

          {!compact && (groups.length > 0 || forms.length > 0) && (
            <ul className="protocolCardFacts">
              {groups.map((label) => (
                <li key={label} className="protocolCardFact">
                  {label}
                </li>
              ))}
              {forms.length > 0 && (
                <li
                  className="protocolCardFact"
                  title={forms
                    .map((name) => getConsentType(name)?.label || name)
                    .join(", ")}
                >
                  {forms.length === 1
                    ? t("consentCard.oneForm", {}, { default: "1 form" })
                    : t(
                        "consentCard.forms",
                        { count: forms.length },
                        {
                          default: "{{count}} forms",
                        }
                      )}
                </li>
              )}
              {needsParent && (
                <li className="protocolCardFact isNotice">
                  {t(
                    "consentCard.parentPermission",
                    {},
                    {
                      default: "Parent permission required",
                    }
                  )}
                </li>
              )}
            </ul>
          )}

          {(showCopyState || warning) && (
            <div className="protocolCardAttention">
              {showCopyState && (
                <CopyStateChip consent={consent} forStudent={forStudent} />
              )}
              {warning && (
                <Chip variant="static" tone="warning" label={warning} />
              )}
              {warning && warningInfo && (
                <p className="protocolCardWarningInfo">{warningInfo}</p>
              )}
            </div>
          )}
        </CardSection>

        <CardSection
          divided
          className="protocolCardFooterSection"
          style={{ padding: "10px 16px" }}
        >
          <div className="protocolCardFooter">
            {meta.length > 0 && (
              <p className="protocolCardMeta">{meta.join(" · ")}</p>
            )}
            <div className="protocolCardActions">
              {consent?.code && !href && (
                <a
                  className="protocolCardLink"
                  href={`/dashboard/irb/${consent.code}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("consentCard.preview", {}, { default: "Preview" })}
                </a>
              )}
              {action}
            </div>
          </div>
        </CardSection>
      </Card>
    </StyledProtocolCard>
  );
}
