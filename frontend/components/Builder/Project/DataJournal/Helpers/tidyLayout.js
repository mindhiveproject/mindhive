// Tetris-style vertical compaction for the workspace grid.
// Keeps every widget's x / w / h; only moves each one up as far as it can go
// without overlapping a widget already placed, so empty rows disappear.

const overlaps = (a, b) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export default function tidyLayout(layout = []) {
  const sorted = [...layout].sort((a, b) => a.y - b.y || a.x - b.x);
  const placed = [];
  sorted.forEach((item) => {
    const next = { ...item, y: 0 };
    let collision = placed.find((p) => overlaps(next, p));
    while (collision) {
      next.y = collision.y + collision.h;
      collision = placed.find((p) => overlaps(next, p));
    }
    placed.push(next);
  });
  // Preserve the original order of items in the stored layout array.
  const byId = new Map(placed.map((p) => [p.i, p]));
  return layout.map((item) => byId.get(item.i) || item);
}

export function isLayoutTidy(layout = []) {
  const tidied = tidyLayout(layout);
  return tidied.every((item, idx) => item.y === layout[idx].y);
}

// Reading order of the canvas: top to bottom, then left to right on the same row.
// Components without a layout entry keep their relative order at the end.
export function orderComponentsByLayout(components = [], layout = []) {
  const pos = new Map((layout || []).map((l) => [l.i, l]));
  return components
    .map((c, idx) => ({ c, idx, l: pos.get(c?.id) }))
    .sort((a, b) => {
      if (!a.l || !b.l) return (a.l ? 0 : 1) - (b.l ? 0 : 1) || a.idx - b.idx;
      return a.l.y - b.l.y || a.l.x - b.l.x || a.idx - b.idx;
    })
    .map(({ c }) => c);
}
