// The canvas fills the whole board, but panels float over it (the study
// header on top, the actions menu on the left, the side panel on the right).
// To centre content in the part people can actually see, measure those
// overlays at the moment of centring and turn them into per-side insets.
// Measuring live keeps it right on any screen size, zoom level, open/closed
// panel or wrapped header.

import { useEffect } from "react";

// Anything floating over the canvas. Tag new overlays with
// data-canvas-overlay; every design-system SideMenu counts on its own, so
// panels rebuilt on it (the actions menu, the side panel) need no tag.
const OVERLAY_SELECTOR = "[data-canvas-overlay], .DesignSystem-SideMenu";

const GAP = 24; // breathing room between content and an overlay or edge

export function getCanvasInsets(canvas = document.getElementById("canvas")) {
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  if (!canvas) return insets;
  const c = canvas.getBoundingClientRect();
  document.querySelectorAll(OVERLAY_SELECTOR).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return; // hidden
    if (r.right <= c.left || r.left >= c.right) return; // off the canvas
    if (r.bottom <= c.top || r.top >= c.bottom) return;
    // How far the overlay reaches in from each edge; it hugs the edge it
    // reaches in from the least (a wide header is "top", a tall panel "right").
    const cover = {
      top: r.bottom - c.top,
      right: c.right - r.left,
      bottom: c.bottom - r.top,
      left: r.right - c.left,
    };
    const side = Object.keys(cover).reduce((a, b) =>
      cover[b] < cover[a] ? b : a
    );
    insets[side] = Math.max(insets[side], cover[side]);
  });
  return insets;
}

// fitView options that keep the content clear of every overlay.
export function overlayAwareFitView(options = {}) {
  const { top, right, bottom, left } = getCanvasInsets();
  return {
    ...options,
    padding: {
      top: `${top + GAP}px`,
      right: `${right + GAP}px`,
      bottom: `${bottom + GAP}px`,
      left: `${left + GAP}px`,
    },
  };
}

// The visible part of the canvas, in canvas-local pixels.
export function getVisibleCanvasRect(canvas = document.getElementById("canvas")) {
  if (!canvas?.clientWidth) return null;
  const { top, right, bottom, left } = getCanvasInsets(canvas);
  return {
    x: left,
    y: top,
    width: Math.max(canvas.clientWidth - left - right, 0),
    height: Math.max(canvas.clientHeight - top - bottom, 0),
  };
}

// Keeps the visible centre where it was while overlays change size: the side
// panel widening for a block, a SideMenu collapsing to its rail (followed
// frame by frame through its animation), a warning appearing. The view pans
// by half of what each side gained or lost, so zoom and the user's own
// panning are kept.
export function useOverlayAwareViewport(reactFlowRef) {
  useEffect(() => {
    const board = document.getElementById("board");
    if (!board || typeof ResizeObserver === "undefined") return undefined;

    let prev = getCanvasInsets();
    let frame = 0;
    const recentre = () => {
      frame = 0;
      const next = getCanvasInsets();
      const dx = (next.left - prev.left - (next.right - prev.right)) / 2;
      const dy = (next.top - prev.top - (next.bottom - prev.bottom)) / 2;
      prev = next;
      const instance = reactFlowRef.current;
      if (!instance || (!dx && !dy)) return;
      const { x, y, zoom } = instance.getViewport();
      instance.setViewport({ x: x + dx, y: y + dy, zoom });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(recentre);
    };

    const resizes = new ResizeObserver(schedule);
    const observeOverlays = () => {
      resizes.disconnect();
      board.querySelectorAll(OVERLAY_SELECTOR).forEach((el) => resizes.observe(el));
    };
    observeOverlays();
    // Overlays mount and unmount (a panel swapped in, a warning shown).
    const mutations = new MutationObserver(() => {
      observeOverlays();
      schedule();
    });
    mutations.observe(board, { childList: true, subtree: true });

    return () => {
      resizes.disconnect();
      mutations.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reactFlowRef]);
}
