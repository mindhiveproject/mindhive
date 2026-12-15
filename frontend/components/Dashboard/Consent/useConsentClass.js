import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@apollo/client";
import { useRouter } from "next/router";

import { GET_MY_CONSENT_CLASSES } from "../../Queries/Consent";
import useRefetchOnFocus from "../../../lib/useRefetchOnFocus";
import { classConsentLevel } from "./consentProtocolLevel";

// Session cookie (no expiry): the class last picked in the consent protocols
// area, so going back and forth keeps the same class until the browser closes
const COOKIE = "mh_irb_class";

function readCookie() {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${COOKIE}=`));
  return match ? decodeURIComponent(match.slice(COOKIE.length + 1)) : null;
}

function writeCookie(code) {
  if (typeof document === "undefined" || !code) return;
  document.cookie = `${COOKIE}=${encodeURIComponent(code)}; path=/; SameSite=Lax`;
}

function uniqueById(items) {
  const seen = new Map();
  (items || []).forEach((item) => {
    if (item?.id && !seen.has(item.id)) seen.set(item.id, item);
  });
  return [...seen.values()];
}

function byTitle(a, b) {
  return (a?.title || a?.code || "").localeCompare(b?.title || b?.code || "");
}

// The class the consent protocols area works in, for students (classes they
// are in) or the teaching team (classes they teach). Picked from, in order:
// ?class=<code> in the address, the session cookie, the first class (by
// title) with consent protocols turned on, then the first class.
export default function useConsentClass({ asStaff = false } = {}) {
  const router = useRouter();
  const query = useQuery(GET_MY_CONSENT_CLASSES, {
    fetchPolicy: "cache-and-network",
  });
  useRefetchOnFocus(query.refetch);

  const me = query.data?.authenticatedItem;
  const classes = useMemo(() => {
    const list = asStaff
      ? [...(me?.teacherIn || []), ...(me?.teachingTeamIn || [])]
      : me?.studentIn || [];
    return uniqueById(list).sort(byTitle);
  }, [me, asStaff]);

  // read after mount: the cookie isn't there during server rendering.
  // undefined = not read yet, null = no cookie
  const [cookieCode, setCookieCode] = useState(undefined);
  useEffect(() => {
    setCookieCode(readCookie() || null);
  }, []);

  const queryCode = typeof router.query?.class === "string" ? router.query.class : null;
  const klass = useMemo(() => {
    if (cookieCode === undefined) return null;
    const byCode = (code) => classes.find((c) => c.code === code);
    return (
      byCode(queryCode) ||
      byCode(cookieCode) ||
      classes.find((c) => classConsentLevel(c) !== "off") ||
      classes[0] ||
      null
    );
  }, [classes, queryCode, cookieCode]);

  // remember the class in use, whichever way it was picked
  useEffect(() => {
    if (cookieCode === undefined) return;
    if (klass?.code && klass.code !== cookieCode) {
      writeCookie(klass.code);
      setCookieCode(klass.code);
    }
  }, [klass?.code, cookieCode]);

  const selectClass = useCallback(
    (code) => {
      if (!code) return;
      writeCookie(code);
      setCookieCode(code);
      router.replace(
        { pathname: router.pathname, query: { ...router.query, class: code } },
        undefined,
        { shallow: true, scroll: false }
      );
    },
    [router]
  );

  return {
    classes,
    klass,
    selectClass,
    loading: (query.loading && !query.data) || cookieCode === undefined,
    error: query.error,
  };
}
