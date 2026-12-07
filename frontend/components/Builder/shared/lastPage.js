import { useEffect } from "react";
import Router, { useRouter } from "next/router";

// The last page the user was on outside the builder, so the builder's back
// button can return there. sessionStorage is per browser tab: a new tab or a
// deep link starts with nothing saved and the back button falls back to
// builderBackHref.
const KEY = "mh:lastNonBuilderPath";

// Pages never worth returning to: the builder itself (tab and panel changes
// there must not overwrite the page the user came from), sign-in and join
// flows, participant flows, previews, and the "new" picker that hands off to
// the builder.
const SKIPPED = [
  "/builder",
  "/login",
  "/signup",
  "/join",
  "/participate",
  "/preview",
  "/dashboard/develop/new",
  "/dashboard/myclasses/add",
];

function isSkipped(asPath) {
  const path = (asPath || "").split(/[?#]/)[0];
  return SKIPPED.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function getLastNonBuilderPath() {
  try {
    return window.sessionStorage.getItem(KEY) || null;
  } catch {
    return null;
  }
}

function saveLastNonBuilderPath(asPath) {
  if (!asPath || isSkipped(asPath)) return;
  try {
    window.sessionStorage.setItem(KEY, asPath);
  } catch {
    // storage unavailable (private mode, quota): the fallback still works
  }
}

// Mounted once in _app: records the first page loaded and every completed
// navigation.
export function useTrackLastNonBuilderPath() {
  const router = useRouter();

  useEffect(() => {
    if (router.isReady) saveLastNonBuilderPath(router.asPath);
    // first page only; later pages arrive through routeChangeComplete
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady]);

  useEffect(() => {
    // The event's url carries the locale prefix; the singleton's asPath is
    // current by the time the event fires and has none.
    const onComplete = () => saveLastNonBuilderPath(Router.asPath);
    Router.events.on("routeChangeComplete", onComplete);
    return () => Router.events.off("routeChangeComplete", onComplete);
  }, []);
}
