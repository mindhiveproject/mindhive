// Dashboard Media library (/dashboard/media): the images and files the user
// uploaded anywhere in the app, to browse, upload, download and tidy up.
// "My class" (/dashboard/media/class) is a placeholder for media shared with a
// class, which comes later (teachers showing media to a class, students making
// theirs visible to it).

import { useMemo } from "react";
import Link from "next/link";
import styled from "styled-components";
import useTranslation from "next-translate/useTranslation";

import MediaLibraryBrowser from "../../MediaLibrary/MediaLibraryBrowser";
import { NavbarItem, SectionNavbar } from "../../DesignSystem/Navbar";

const StyledMediaLibrary = styled.div`
  display: grid;
  gap: 1.5rem;
  padding: 1rem;
  width: 100%;
  box-sizing: border-box;

  h1 {
    font: var(--MH-Type-Heading-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
    margin: 0 0 0.5rem;
  }

  .intro {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    max-width: 720px;
  }

  .linkNote {
    margin: 0;
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--MH-Theme-Neutrals-Lighter, #f3f3f3);
    font: var(--MH-Type-Body-Small, var(--MH-Type-Body-Base));
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
    max-width: 720px;
  }

  .browser {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .placeholder {
    padding: 24px;
    border: 1px dashed var(--MH-Theme-Neutrals-Light, #d1d1d1);
    border-radius: 8px;
    max-width: 720px;
  }

  .placeholder h2 {
    font: var(--MH-Type-Title-Base, var(--MH-Type-Heading-Small));
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
    margin: 0 0 0.5rem;
  }

  .placeholder p {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }
`;

export default function MediaLibraryMain({ query, user }) {
  const { t } = useTranslation("dashboard");
  const isClassTab = query?.selector === "class";

  // Uploads from this page belong to the user's profile, not to a board.
  const mediaLibrarySource = useMemo(
    () =>
      user?.id
        ? { sourceType: "profile", sourceId: user.id, createdWith: "upload" }
        : null,
    [user?.id],
  );

  return (
    <StyledMediaLibrary>
      <div>
        <h1>{t("mediaLibrary.title", {}, { default: "Media library" })}</h1>
        <p className="intro">
          {t("mediaLibrary.intro", {}, {
            default:
              "Every image and file you have added across MindHive, in one place. Upload new ones, download copies, and keep names and descriptions tidy.",
          })}
        </p>
      </div>

      <SectionNavbar
        variant="underline"
        showRule
        gapless
        aria-label={t("mediaLibrary.title", {}, { default: "Media library" })}
      >
        <NavbarItem as={Link} href="/dashboard/media" selected={!isClassTab}>
          {t("mediaLibrary.tabMine", {}, { default: "Mine" })}
        </NavbarItem>
        <NavbarItem
          as={Link}
          href="/dashboard/media/class"
          selected={isClassTab}
        >
          {t("mediaLibrary.tabClass", {}, { default: "My class" })}
        </NavbarItem>
      </SectionNavbar>

      {!isClassTab && (
        <>
          <p className="linkNote">
            {t("mediaLibrary.linkNote", {}, {
              default:
                "Your library is private: only you can browse it. A file's link works for anyone who has it, though, so share links only with people you trust with that file.",
            })}
          </p>
          <div className="browser">
            <MediaLibraryBrowser
              mode="manage"
              mediaLibrarySource={mediaLibrarySource}
              gridHeight={560}
            />
          </div>
        </>
      )}

      {isClassTab && (
        <div className="placeholder">
          <h2>
            {t("mediaLibrary.classTitle", {}, {
              default: "Media shared with your class",
            })}
          </h2>
          <p>
            {t("mediaLibrary.classComingSoon", {}, {
              default:
                "Soon, media your teachers show to the class, and media classmates choose to share, will appear here.",
            })}
          </p>
        </div>
      )}
    </StyledMediaLibrary>
  );
}
