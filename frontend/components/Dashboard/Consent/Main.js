import Link from "next/link";
import { useQuery } from "@apollo/client";
import ConsentSettings from "./ConsentSettings";
import CustomizeConsent from "./CustomizeConsent";
import ConsentPage from "./ConsentPage";

import ConsentsList from "./ConsentsList";
import PublicConsentsList from "./PublicConsentsList";
import ClassConsentsList from "./ClassConsentsList";
import StudentConsentsList from "./StudentConsentsList";
import ConsentClassBar from "./ConsentClassBar";
import useConsentClass from "./useConsentClass";
import StyledConsent from "../../styles/StyledConsent";
import Button from "../../DesignSystem/Button";
import { NavbarItem, SectionNavbar } from "../../DesignSystem/Navbar";
import { isStudentUser } from "./consentTypes";
import { classConsentRules, ownProtocolFor } from "./consentProtocolLevel";
import { GET_MY_CONSENTS } from "../../Queries/Consent";
import useTranslation from "next-translate/useTranslation";

const LIST_SELECTORS = ["add", "public", "class"];

function Loading({ t }) {
  return (
    <p className="consentListLoading">
      {t("consentAdmin.loading", {}, { default: "Loading…" })}
    </p>
  );
}

function EmptyNote({ title, info }) {
  return (
    <div className="consentListEmpty">
      <h3>{title}</h3>
      {info && <p>{info}</p>}
    </div>
  );
}

// Students work in one class at a time: its setting decides which tabs and
// actions they get. They copy a protocol their teaching team shared, or a
// public one where the class allows it. Where the class also lets them, they
// may write one protocol of their own for it.
function StudentArea({ selector, user, t }) {
  const { classes, klass, selectClass, loading } = useConsentClass();
  const rules = classConsentRules(klass);
  const myConsentsQuery = useQuery(GET_MY_CONSENTS, {
    variables: { userId: user?.id },
    skip: !user?.id,
    fetchPolicy: "cache-and-network",
  });
  const own = ownProtocolFor(myConsentsQuery.data?.consents, klass, user?.id);
  const canWriteOwn = rules.enabled && rules.allowsOwn && !own;
  const tab = (path) => ({
    pathname: path,
    query: klass?.code ? { class: klass.code } : {},
  });

  if (loading || (myConsentsQuery.loading && !myConsentsQuery.data)) {
    return <Loading t={t} />;
  }

  // the editor brings its own header
  if (selector === "add" && canWriteOwn) {
    return <ConsentSettings user={user} fixedClass={klass} />;
  }

  if (!classes.length) {
    return (
      <EmptyNote
        title={t("consentAdmin.noClass", {}, {
          default: "You’re not in a class yet.",
        })}
        info={t("consentAdmin.noClassInfo", {}, {
          default:
            "Consent protocols come from your class. Once you join one, you’ll find the protocols you can use here.",
        })}
      />
    );
  }

  return (
    <>
      {selector === "add" && (
        <h1 className="MH-Type-Heading-Base">
          {t("consentAdmin.heading", {}, { default: "Consent protocols" })}
        </h1>
      )}
      <ConsentClassBar
        classes={classes}
        klass={klass}
        selectClass={selectClass}
      />
      {rules.enabled && (
        <>
          <div className="header">
            <SectionNavbar
              variant="underline"
              showRule
              gapless
              aria-label={t("consentAdmin.heading", {}, {
                default: "Consent protocols",
              })}
            >
              <NavbarItem
                as={Link}
                href={tab("/dashboard/irb")}
                selected={!selector}
              >
                {t("consentAdmin.myProtocols", {}, { default: "My protocols" })}
              </NavbarItem>
              <NavbarItem
                as={Link}
                href={tab("/dashboard/irb/class")}
                selected={selector === "class"}
              >
                {t("consentAdmin.fromYourTeacher", {}, {
                  default: "From your teacher",
                })}
              </NavbarItem>
              {rules.allowsPublic && (
                <NavbarItem
                  as={Link}
                  href={tab("/dashboard/irb/public")}
                  selected={selector === "public"}
                >
                  {t("consentAdmin.publicProtocols", {}, {
                    default: "Public protocols",
                  })}
                </NavbarItem>
              )}
            </SectionNavbar>
            {!selector && canWriteOwn && (
              <Link href={tab("/dashboard/irb/add")}>
                <Button variant="outline" type="button">
                  {t("consentAdmin.writeOwn", {}, {
                    default: "Write my own protocol",
                  })}
                </Button>
              </Link>
            )}
          </div>

          {!selector && (
            <StudentConsentsList
              user={user}
              klass={klass}
              browseHref={tab("/dashboard/irb/class")}
            />
          )}
          {selector === "class" && (
            <ClassConsentsList user={user} klass={klass} />
          )}
          {selector === "public" &&
            (rules.allowsPublic ? (
              <PublicConsentsList user={user} studentClass={klass} />
            ) : (
              <EmptyNote
                title={t("consentAdmin.publicNotAllowed", {}, {
                  default: "Public protocols aren’t available in this class.",
                })}
                info={t("consentAdmin.publicNotAllowedInfo", {}, {
                  default: "Start from a protocol your teaching team shared.",
                })}
              />
            ))}
          {selector === "add" &&
            (own ? (
              <EmptyNote
                title={t("consentAdmin.ownExists", {}, {
                  default: "You already wrote a protocol for this class.",
                })}
                info={
                  <Link href={`/dashboard/irb/${own.code}`}>
                    {t("consentAdmin.openOwn", {}, {
                      default: "Open my protocol",
                    })}
                  </Link>
                }
              />
            ) : (
              <EmptyNote
                title={t("consentAdmin.studentsCopy", {}, {
                  default: "Start from a protocol your teacher shared.",
                })}
                info={
                  <Link href={tab("/dashboard/irb/class")}>
                    {t("consentAdmin.browseShared", {}, {
                      default: "See what your teacher shared",
                    })}
                  </Link>
                }
              />
            ))}
        </>
      )}
    </>
  );
}

// The teaching team's Class protocols tab, for one of the classes they teach
function StaffClassTab({ user, t }) {
  const { classes, klass, selectClass, loading } = useConsentClass({
    asStaff: true,
  });
  if (loading) return <Loading t={t} />;
  if (!classes.length) {
    return (
      <EmptyNote
        title={t("consentAdmin.noTaughtClass", {}, {
          default: "You don’t teach a class yet.",
        })}
        info={t("consentAdmin.noTaughtClassInfo", {}, {
          default:
            "Protocols you link to a class you teach are shared with its students, and their copies show here for review.",
        })}
      />
    );
  }
  return (
    <>
      <ConsentClassBar
        classes={classes}
        klass={klass}
        selectClass={selectClass}
        asStaff
      />
      <ClassConsentsList user={user} klass={klass} asStaff />
    </>
  );
}

export default function ConsentMain({ query, user }) {
  const { selector } = query;
  const { t } = useTranslation("dashboard");
  const isStudent = isStudentUser(user);
  const isConsentPage = selector && !LIST_SELECTORS.includes(selector);
  // the editor and settings pages bring their own header
  // students: StudentArea decides between the editor and a note
  const isEditor =
    selector === "add" ||
    (isConsentPage && query?.action !== "status");

  return (
    <StyledConsent>
      {!isEditor && (
        <h1 className="MH-Type-Heading-Base">
          {t("consentAdmin.heading", {}, { default: "Consent protocols" })}
        </h1>
      )}

      {isStudent && !isConsentPage && (
        <StudentArea selector={selector} user={user} t={t} />
      )}

      {!isStudent && !isEditor && (
        <div className="header">
          <SectionNavbar
            variant="underline"
            showRule
            gapless
            aria-label={t("consentAdmin.heading", {}, {
              default: "Consent protocols",
            })}
          >
            <NavbarItem as={Link} href="/dashboard/irb" selected={!selector}>
              {t("consentAdmin.myProtocols", {}, { default: "My protocols" })}
            </NavbarItem>
            <NavbarItem
              as={Link}
              href="/dashboard/irb/class"
              selected={selector === "class"}
            >
              {t("consentAdmin.classProtocols", {}, {
                default: "Class protocols",
              })}
            </NavbarItem>
            <NavbarItem
              as={Link}
              href="/dashboard/irb/public"
              selected={selector === "public"}
            >
              {t("consentAdmin.publicProtocols", {}, {
                default: "Public protocols",
              })}
            </NavbarItem>
          </SectionNavbar>
          {!selector && (
            <Link href="/dashboard/irb/add">
              <Button variant="filled" type="button">
                {t("consentAdmin.addConsentForm", {}, {
                  default: "Add consent form",
                })}
              </Button>
            </Link>
          )}
        </div>
      )}

      {!isStudent && (
        <>
          {!selector && <ConsentsList user={user} />}
          {selector === "add" &&
            (query?.from ? (
              <CustomizeConsent code={query.from} user={user} />
            ) : (
              <ConsentSettings user={user} />
            ))}
          {selector === "class" && <StaffClassTab user={user} t={t} />}
          {selector === "public" && <PublicConsentsList user={user} />}
        </>
      )}

      {isConsentPage && (
        // key forces a fresh form state when moving between protocols
        <ConsentPage key={selector} code={selector} user={user} query={query} />
      )}
    </StyledConsent>
  );
}
