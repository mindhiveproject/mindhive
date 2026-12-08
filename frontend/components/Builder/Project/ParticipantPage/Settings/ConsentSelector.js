import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import Button from "../../../../DesignSystem/Button";
import Chip from "../../../../DesignSystem/Chip";
import MessageCard from "../../../../DesignSystem/MessageCard";
import Modal from "../../../../DesignSystem/Modal";
import ToggleSwitch from "../../../../DesignSystem/ToggleSwitch";
import useRefetchOnFocus from "../../../../../lib/useRefetchOnFocus";

import { GET_STUDY_CONSENT_OPTIONS } from "../../../../Queries/Consent";
import { COPY_CONSENT_FOR_CLASS } from "../../../../Mutations/Consent";
import {
  CopyStateChip,
  ReviewStatusChip,
} from "../../../../Dashboard/Consent/ConsentChips";
import {
  getConsentType,
  PARTICIPANT_GROUPS,
} from "../../../../Dashboard/Consent/consentTypes";
import {
  canStudentAttach,
  classConsentLevel,
  isGatedUser,
  levelRules,
  isOwnConsent,
  isSharedWithClass,
  isTeachingTeamMember,
  studyConsentRules,
} from "../../../../Dashboard/Consent/consentProtocolLevel";

const SEARCH_FROM = 8;

const StyledConsentSelector = styled.div`
  display: grid;
  gap: 16px;

  .consentGroup {
    display: grid;
    gap: 8px;
  }
  .consentGroupTitle {
    font: var(--MH-Type-Label-Base);
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    margin: 0;
  }
  .consentCard {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: flex-start;
    padding: 12px 16px;
    border: 1px solid var(--MH-Theme-Neutrals-Light, #e6e6e6);
    border-radius: 8px;
    background: var(--MH-Theme-Neutrals-White, #ffffff);
  }
  .consentCardTitle {
    font: var(--MH-Type-Label-Large, 600 16px/24px Inter);
    margin: 0;
  }
  .consentCardDescription {
    margin: 2px 0 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
  .consentCardMeta {
    margin: 6px 0 0;
    font-size: 14px;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
  .consentCardChips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }
  .consentCard > div:first-child {
    flex: 1 1 220px;
    min-width: 0;
  }
  .consentCardActions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: flex-end;
    align-items: center;
  }
  .consentCardActions a {
    font-size: 14px;
  }
  .consentEmpty {
    margin: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
  .consentSearch {
    max-width: 320px;
    padding: 8px 12px;
    border: 1px solid var(--MH-Theme-Neutrals-Medium, #a1a1a1);
    border-radius: 8px;
    font: inherit;
  }
  .consentError {
    color: var(--MH-Theme-Error-Dark, #b3261e);
    margin: 0;
  }
`;

const idOf = (item) => (item?.id ? String(item.id) : "");

function groupLabels(consent) {
  const groups = consent?.settings?.eligibility?.groups || [];
  return PARTICIPANT_GROUPS.filter((group) => groups.includes(group.key)).map(
    (group) => group.label
  );
}

function formLabels(consent) {
  return (consent?.info || [])
    .map((block) => getConsentType(block?.name)?.label || block?.name)
    .filter(Boolean);
}

function uniqueById(items) {
  const seen = new Map();
  (items || []).forEach((item) => {
    if (item?.id && !seen.has(item.id)) seen.set(item.id, item);
  });
  return [...seen.values()];
}

// The "Ask for consent" row of the participant page. The study's classes
// decide whether it can be turned on (Class.settings.consentProtocolLevel):
// when they don't allow it, the toggle is disabled and the teaching team is
// sent to the class settings. Attached protocols are listed here; adding one
// happens in a modal.
export default function ConsentSettingRow({
  user,
  study,
  handleChange,
  title,
  description,
  checked,
  onToggle,
  hasIRBAccess,
  isLocked,
}) {
  const { t } = useTranslation("builder");
  const [pickerOpen, setPickerOpen] = useState(false);

  const classIds = (study?.classes || []).map(idOf).filter(Boolean);
  const { data, loading, error, refetch } = useQuery(
    GET_STUDY_CONSENT_OPTIONS,
    {
      variables: { userId: user?.id, classIds },
      skip: !user?.id,
      fetchPolicy: "cache-and-network",
    }
  );
  // "Manage consent protocols" and the class settings open in another tab
  useRefetchOnFocus(refetch, !!user?.id);

  const classes = data?.classes || [];
  const rules = studyConsentRules(classes);
  // a study outside any class is not gated
  const gatedByClass = classIds.length > 0;
  const turnedOff = gatedByClass && !!data && !rules.enabled;
  const waiting = gatedByClass && !data && loading;
  const offClasses = classes.filter((klass) => !levelRules(classConsentLevel(klass)).enabled);
  const offClassesICanSet = offClasses.filter((klass) =>
    isTeachingTeamMember(klass, user?.id)
  );

  const known = new Map(
    uniqueById([
      ...(data?.mine || []),
      ...(data?.classConsents || []),
      ...(data?.publicConsents || []),
    ]).map((c) => [c.id, c])
  );
  const attachedIds = (study?.consent || []).map(idOf).filter(Boolean);
  const attached = (study?.consent || [])
    .filter((c) => idOf(c))
    .map((c) => known.get(c.id) || c);

  const setAttached = (ids) => {
    handleChange({
      target: { name: "consent", value: ids.map((id) => ({ id })) },
    });
  };
  const attach = (consent) => {
    if (attachedIds.includes(consent.id)) return;
    setAttached([...attachedIds, consent.id]);
  };
  const remove = (consent) =>
    setAttached(attachedIds.filter((id) => id !== consent.id));

  const offNames = offClasses.map((klass) => klass.title).join(", ");

  return (
    <div className="settingsRow">
      <div className="settingsRowMain">
        <label className="settingsRowText" htmlFor="setting-consentObtained">
          <span className="settingsRowTitle">{title}</span>
          <span className="settingsRowDesc">{description}</span>
        </label>
        <ToggleSwitch
          id="setting-consentObtained"
          aria-label={title}
          checked={!!checked}
          disabled={isLocked || turnedOff || waiting}
          onChange={onToggle}
        />
      </div>

      {turnedOff && (
        <div className="consentArea">
          <StyledConsentSelector>
            <MessageCard
              variant="information"
              message={
                offClassesICanSet.length > 0
                  ? t("consentSelector.offForTeam", { classes: offNames }, {
                      default: `Consent protocols are turned off for ${offNames}. Turn them on in the class settings to ask participants for consent.`,
                    })
                  : t("consentSelector.offInClass", { classes: offNames }, {
                      default: `Your teacher hasn't turned on consent protocols for ${offNames}, one of this study's classes. A study in several classes follows the strictest of their settings.`,
                    })
              }
            />
            {offClassesICanSet.length > 0 && (
              <div className="consentCardActions" style={{ justifyContent: "flex-start" }}>
                {offClassesICanSet.map((klass) => (
                  <Link
                    key={klass.id}
                    href={{
                      pathname: `/dashboard/myclasses/${klass.code}`,
                      query: { page: "settings" },
                      hash: "settings-consent-protocols",
                    }}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="outline" type="button">
                      {offClassesICanSet.length > 1
                        ? t("consentSelector.openSettingsOf", { title: klass.title }, {
                            default: `Open ${klass.title} settings`,
                          })
                        : t("consentSelector.openClassSettings", {}, {
                            default: "Open class settings",
                          })}
                    </Button>
                  </Link>
                ))}
              </div>
            )}
            {attached.length > 0 && (
              <section className="consentGroup">
                <h4 className="consentGroupTitle">
                  {t("consentSelector.attached", {}, {
                    default: "Attached to this study",
                  })}
                </h4>
                {attached.map((consent) => (
                  <p key={consent.id} className="consentEmpty">
                    {consent?.title || consent.id}
                  </p>
                ))}
              </section>
            )}
          </StyledConsentSelector>
        </div>
      )}

      {!turnedOff && checked && (
        <div className="consentArea">
          {!hasIRBAccess ? (
            <p className="settingsSectionNote">
              {t("settingsBlock.onlyTeachersCanEditIRB")}
            </p>
          ) : error ? (
            <p className="consentError" role="alert">
              {t("consentSelector.loadError", {}, {
                default: "We couldn’t load the consent protocols. Please try again.",
              })}
            </p>
          ) : (
            <StyledConsentSelector>
              <section className="consentGroup">
                <h4 className="consentGroupTitle">
                  {t("consentSelector.attached", {}, {
                    default: "Attached to this study",
                  })}
                </h4>
                {attached.length === 0 ? (
                  <p className="consentEmpty">
                    {t("consentSelector.noneAttached", {}, {
                      default: "No consent protocol is attached yet.",
                    })}
                  </p>
                ) : (
                  attached.map((consent) => (
                    <ConsentCard
                      key={consent.id}
                      t={t}
                      consent={consent}
                      compact
                      warning={
                        isGatedUser(user) &&
                        !canStudentAttach(consent, classes, user?.id)
                          ? t("consentSelector.noLongerQualifies", {}, {
                              default:
                                "No longer allowed by your class settings. You can remove it, but not add it again.",
                            })
                          : null
                      }
                      action={
                        <Button
                          variant="outline"
                          type="button"
                          disabled={isLocked}
                          onClick={() => remove(consent)}
                        >
                          {t("consentSelector.remove", {}, { default: "Remove" })}
                        </Button>
                      }
                    />
                  ))
                )}
              </section>
              <div>
                <Button
                  variant="filled"
                  type="button"
                  disabled={isLocked || !data}
                  onClick={() => setPickerOpen(true)}
                >
                  {t("consentSelector.addProtocol", {}, {
                    default: "Add a consent protocol",
                  })}
                </Button>
              </div>
            </StyledConsentSelector>
          )}
        </div>
      )}

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        size="large"
        title={t("consentSelector.addProtocol", {}, {
          default: "Add a consent protocol",
        })}
        actions={
          <Button variant="filled" type="button" onClick={() => setPickerOpen(false)}>
            {t("consentSelector.done", {}, { default: "Done" })}
          </Button>
        }
      >
        {pickerOpen && data && (
          <ConsentPicker
            t={t}
            user={user}
            data={data}
            classIds={classIds}
            attachedIds={attachedIds}
            attach={attach}
            refetch={refetch}
            disabled={isLocked}
          />
        )}
      </Modal>
    </div>
  );
}

// Body of the "Add a consent protocol" modal
function ConsentPicker({
  t,
  user,
  data,
  classIds,
  attachedIds,
  attach,
  refetch,
  disabled,
}) {
  const [search, setSearch] = useState("");
  const [copyingId, setCopyingId] = useState(null);
  const [copyError, setCopyError] = useState(null);
  const [copyMutation] = useMutation(COPY_CONSENT_FOR_CLASS);

  const classes = data?.classes || [];
  const classById = new Map(classes.map((klass) => [klass.id, klass]));
  const mine = data?.mine || [];
  const classConsents = data?.classConsents || [];
  const publicConsents = data?.publicConsents || [];

  const gated = isGatedUser(user);
  const rules = studyConsentRules(classes);
  const isTeam = classes.some((klass) => isTeachingTeamMember(klass, user?.id));

  const matches = (consent) =>
    !search.trim() ||
    (consent?.title || "").toLowerCase().includes(search.trim().toLowerCase());
  const notAttached = (consent) => !attachedIds.includes(consent.id);

  // the class a student's copy goes to: the shared protocol's class, or for a
  // public protocol the first of the study's classes they are a student in
  const copyClassFor = (consent) => {
    if (consent?.class?.id && classById.has(consent.class.id)) {
      return consent.class.id;
    }
    const studentIn = (user?.studentIn || []).map(idOf);
    return classIds.find((id) => studentIn.includes(id)) || classIds[0];
  };

  async function handleCopy(consent) {
    setCopyError(null);
    setCopyingId(consent.id);
    try {
      const { data: copied } = await copyMutation({
        variables: { consentId: consent.id, classId: copyClassFor(consent) },
      });
      const copy = copied?.copyConsentForClass;
      if (!copy?.id) return;
      if (copy?.settings?.review?.status === "approved") {
        // a locked copy is approved at once: attach it
        attach(copy);
      } else {
        window.open(
          `/dashboard/irb/${copy.code}?action=edit`,
          "_blank",
          "noopener,noreferrer"
        );
      }
      await refetch();
    } catch (err) {
      setCopyError(err?.message);
    } finally {
      setCopyingId(null);
    }
  }

  const manageButton = (
    // new tab, so unsaved builder changes are kept
    <a href="/dashboard/irb" target="_blank" rel="noopener noreferrer">
      <Button variant="outline" type="button">
        {t("consentSelector.manageProtocols", {}, {
          default: "Manage consent protocols",
        })}
      </Button>
    </a>
  );

  const limitedNames = rules.limitedBy.map((klass) => klass.title).join(", ");

  let groups;
  if (gated) {
    const ownCopies = mine.filter(
      (c) => classIds.includes(idOf(c.class)) && notAttached(c)
    );
    const copiedSourceIds = mine.map((c) => idOf(c.copiedFrom)).filter(Boolean);
    const shared = classConsents.filter(
      (c) =>
        isSharedWithClass(c, classById.get(idOf(c.class))) && notAttached(c)
    );
    groups = [
      {
        key: "mine",
        title: t("consentSelector.yourCopies", {}, { default: "Your copies" }),
        source: t("consentSelector.sourceMine", {}, { default: "Mine" }),
        items: ownCopies,
        empty: t("consentSelector.noCopies", {}, {
          default: "Copy a protocol below to attach it to this study.",
        }),
        action: (c) =>
          canStudentAttach(c, classes, user?.id) ? (
            <Button
              variant="filled"
              type="button"
              disabled={disabled}
              onClick={() => attach(c)}
            >
              {t("consentSelector.attach", {}, { default: "Attach" })}
            </Button>
          ) : (
            <a
              href={`/dashboard/irb/${c.code}?action=edit`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {c?.settings?.review?.status === "submitted"
                ? t("consentSelector.waitingApproval", {}, {
                    default: "Waiting for approval",
                  })
                : t("consentSelector.editAndSubmit", {}, {
                    default: "Edit and submit for review",
                  })}
            </a>
          ),
        showStatus: true,
      },
      {
        key: "team",
        title: t("consentSelector.sharedByTeam", {}, {
          default: "Shared by your teaching team",
        }),
        source: t("consentSelector.sourceTeam", {}, {
          default: "Teaching team",
        }),
        items: shared,
        empty: t("consentSelector.noShared", {}, {
          default: "Your teaching team hasn't shared a protocol with this class yet.",
        }),
        action: (c) => copyAction(c, copiedSourceIds),
      },
      rules.allowsPublic && {
        key: "public",
        title: t("consentSelector.publicProtocols", {}, {
          default: "Public protocols",
        }),
        source: t("consentSelector.sourcePublic", {}, { default: "Public" }),
        items: publicConsents.filter(notAttached),
        empty: t("consentSelector.noPublic", {}, {
          default: "There are no public protocols yet.",
        }),
        action: (c) => copyAction(c, copiedSourceIds),
      },
    ].filter(Boolean);
  } else {
    const attachButton = (c) => (
      <Button
        variant="filled"
        type="button"
        disabled={disabled}
        onClick={() => attach(c)}
      >
        {t("consentSelector.attach", {}, { default: "Attach" })}
      </Button>
    );
    groups = [
      {
        key: "mine",
        title: t("consentSelector.myProtocols", {}, {
          default: "My protocols",
        }),
        source: t("consentSelector.sourceMine", {}, { default: "Mine" }),
        items: mine.filter(notAttached),
        empty: t("consentSelector.noProtocols", {}, {
          default: "You don't have any consent protocols yet.",
        }),
        action: attachButton,
        showStatus: true,
      },
      isTeam && {
        key: "class",
        title: t("consentSelector.classProtocols", {}, {
          default: "Class protocols",
        }),
        source: t("consentSelector.sourceClass", {}, { default: "Class" }),
        items: classConsents.filter(
          (c) => notAttached(c) && !isOwnConsent(c, user?.id)
        ),
        empty: t("consentSelector.noClassProtocols", {}, {
          default: "No protocol is linked to this study's classes yet.",
        }),
        action: attachButton,
        showStatus: true,
      },
      {
        key: "public",
        title: t("consentSelector.publicProtocols", {}, {
          default: "Public protocols",
        }),
        source: t("consentSelector.sourcePublic", {}, { default: "Public" }),
        items: publicConsents.filter(notAttached),
        empty: t("consentSelector.noPublic", {}, {
          default: "There are no public protocols yet.",
        }),
        action: attachButton,
      },
    ].filter(Boolean);
  }

  function copyAction(consent, copiedSourceIds) {
    if (copiedSourceIds.includes(consent.id)) {
      return (
        <span className="consentCardMeta">
          {t("consentSelector.alreadyCopied", {}, {
            default: "You have a copy",
          })}
        </span>
      );
    }
    return (
      <Button
        variant="outline"
        type="button"
        disabled={disabled || copyingId === consent.id}
        onClick={() => handleCopy(consent)}
      >
        {copyingId === consent.id
          ? t("consentSelector.copying", {}, { default: "Copying…" })
          : rules.allowsEdits
          ? t("consentSelector.copy", {}, { default: "Copy" })
          : t("consentSelector.copyAndAttach", {}, {
              default: "Copy and attach",
            })}
      </Button>
    );
  }

  const optionCount = groups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <StyledConsentSelector>
      {gated && limitedNames && (
        <MessageCard
          variant="information"
          message={t("consentSelector.limitedBy", { classes: limitedNames }, {
            default: `Some protocols are hidden or locked because of ${limitedNames}. A study in several classes follows the strictest of their settings.`,
          })}
        />
      )}

      {copyError && (
        <p className="consentError" role="alert">
          {copyError}
        </p>
      )}

      {optionCount > SEARCH_FROM && (
        <input
          className="consentSearch"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("consentSelector.typeConsentProtocol")}
          aria-label={t("consentSelector.searchLabel", {}, {
            default: "Search consent protocols",
          })}
        />
      )}

      {groups.map((group) => {
        const items = group.items.filter(matches);
        return (
          <section key={group.key} className="consentGroup">
            <h4 className="consentGroupTitle">{group.title}</h4>
            {items.length === 0 ? (
              <p className="consentEmpty">
                {search.trim()
                  ? t("consentSelector.noMatch", {}, {
                      default: "No protocol matches your search.",
                    })
                  : group.empty}
              </p>
            ) : (
              items.map((consent) => (
                <ConsentCard
                  key={consent.id}
                  t={t}
                  consent={consent}
                  source={group.source}
                  showStatus={group.showStatus}
                  action={group.action(consent)}
                />
              ))
            )}
          </section>
        );
      })}

      <div>{manageButton}</div>
    </StyledConsentSelector>
  );
}

function ConsentCard({ t, consent, source, showStatus, compact, warning, action }) {
  const groups = compact ? [] : groupLabels(consent);
  const forms = compact ? [] : formLabels(consent);
  return (
    <div className="consentCard">
      <div>
        <p className="consentCardTitle">{consent?.title}</p>
        {consent?.description && (
          <p className="consentCardDescription">{consent.description}</p>
        )}
        {groups.length > 0 && (
          <p className="consentCardMeta">
            {t("consentSelector.forGroups", {}, { default: "For:" })}{" "}
            {groups.join(", ")}
          </p>
        )}
        {forms.length > 0 && (
          <p className="consentCardMeta">
            {t("consentSelector.formsIncluded", {}, { default: "Forms:" })}{" "}
            {forms.join(", ")}
          </p>
        )}
        <div className="consentCardChips">
          {source && <Chip variant="static" tone="neutral" label={source} />}
          {consent?.class?.title && (
            <Chip variant="static" tone="info" label={consent.class.title} />
          )}
          {(showStatus || compact) && (consent?.class || consent?.settings?.review) && (
            <ReviewStatusChip consent={consent} />
          )}
          <CopyStateChip consent={consent} />
          {warning && <Chip variant="static" tone="warning" label={warning} />}
        </div>
      </div>
      <div className="consentCardActions">
        {consent?.code && (
          <a
            href={`/dashboard/irb/${consent.code}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("consentSelector.preview", {}, { default: "Preview" })}
          </a>
        )}
        {action}
      </div>
    </div>
  );
}
