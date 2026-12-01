// Ink points use the same unrotated, scale-one PDF coordinates as selection rects.
export const MAX_INK_POINTS = 2048;

export function inkAnchor(page, ink, inkTool) {
  if (!Number.isSafeInteger(page) || page < 1 || !Array.isArray(ink) || ink.length < 2 ||
      ink.length > MAX_INK_POINTS || inkTool !== undefined && inkTool !== 'pencil' && inkTool !== 'pen') return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const point of ink) {
    if (!Array.isArray(point) || point.length !== 2 || !point.every((xy) => Number.isFinite(xy) && xy >= 0 && xy <= 1e6)) return null;
    const [x, y] = point;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (left === right && top === bottom) return null;
  return { page, x: (left + right) / 2, y: (top + bottom) / 2, rects: [[left, top, right, bottom]], quote: '', ink,
    ...(inkTool && { inkTool }) };
}

export function isPencilInk(pdf) {
  // Legacy TeX ink predates the curve tool and was always freehand.
  return Array.isArray(pdf?.ink) && (pdf.inkTool === undefined || pdf.inkTool === 'pencil');
}

export function hasInkThreadContent(note) {
  return Boolean(note.body.trim() || note.replies?.length);
}

export function translatePdfAnchor(pdf, page, dx, dy) {
  return { ...pdf, page, x: pdf.x + dx, y: pdf.y + dy,
    rects: pdf.rects.map(([x1, y1, x2, y2]) => [x1 + dx, y1 + dy, x2 + dx, y2 + dy]),
    ...(pdf.ink && { ink: pdf.ink.map(([x, y]) => [x + dx, y + dy]) }) };
}
