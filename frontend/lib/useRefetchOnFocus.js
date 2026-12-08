import { useEffect, useRef } from "react";

// Calls `refetch` when the person comes back to this browser tab, so a list
// shows what changed in another tab (a protocol created, approved, shared)
// without a reload. Skipped while `enabled` is false.
export default function useRefetchOnFocus(refetch, enabled = true) {
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return undefined;
    let last = 0;
    const run = () => {
      if (document.visibilityState === "hidden") return;
      // focus and visibilitychange often fire together
      const now = Date.now();
      if (now - last < 1000) return;
      last = now;
      Promise.resolve(refetchRef.current?.()).catch(() => {});
    };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [enabled]);
}
