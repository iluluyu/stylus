const cursorSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="none" stroke="white" stroke-width="3"/><circle cx="10" cy="10" r="7" fill="none" stroke="#222"/></svg>';
export const inkEraserCursor = `url("data:image/svg+xml,${encodeURIComponent(cursorSvg)}") 10 10, crosshair`;

export function isPenEraser(event) {
  return event.pointerType === 'pen' && (event.button === 5 || (event.buttons & 32) !== 0);
}

// Prefer the marker. Older native ink used a fixed, plain SVG template; accept
// that exact form, not arbitrary unmarked SVGs or named/accessible artwork.
export function isInkSvg(svg) {
  if (svg?.localName !== 'svg' || svg.children.length !== 1) return false;
  const path = svg.firstElementChild;
  if (path.localName !== 'path') return false;
  if (svg.hasAttribute('data-stylus-ink')) return true;

  const stampedAttrs = ['data-dc-tpl', 'data-dc-editor-selected', 'data-dc-editor-hover'];
  const only = (el, attrs) => el.getAttributeNames().every(name => attrs.includes(name) || stampedAttrs.includes(name));
  if (!only(svg, ['width', 'height', 'viewBox', 'preserveAspectRatio', 'sc-camel-view-box', 'sc-camel-preserve-aspect-ratio', 'style']) ||
      !only(path, ['d', 'vector-effect']) || path.getAttribute('vector-effect') !== 'non-scaling-stroke') return false;
  const d = path.getAttribute('d') ?? '';
  if (!/^M-?\d/.test(d) || !/^[MCLZ0-9 .-]+$/.test(d)) return false;

  const w = svg.getAttribute('width'), h = svg.getAttribute('height');
  // The source model stores camel-cased SVG attributes as sc-camel-*.
  const viewBox = svg.getAttribute('viewBox') ?? svg.getAttribute('sc-camel-view-box');
  const aspect = svg.getAttribute('preserveAspectRatio') ?? svg.getAttribute('sc-camel-preserve-aspect-ratio');
  const style = svg.style;
  const inkStyles = ['position', 'left', 'top', 'width', 'height', 'overflow', 'overflow-x', 'overflow-y',
    'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'];
  if (!Array.from(style).every(name => inkStyles.includes(name) && !style.getPropertyPriority(name))) return false;
  const stroke = style.stroke.replace(/\s/g, '').toLowerCase();
  return /^[1-9]\d*$/.test(w) && /^[1-9]\d*$/.test(h) &&
    viewBox === `0 0 ${w} ${h}` && aspect === 'none' &&
    style.position === 'absolute' && /^-?\d+px$/.test(style.left) && /^-?\d+px$/.test(style.top) &&
    style.width === `${w}px` && style.height === `${h}px` && style.overflow === 'visible' && style.fill === 'none' &&
    (stroke === '#8a8378' || stroke === 'rgb(138,131,120)') && style.strokeWidth === '2' &&
    style.strokeLinecap === 'round' && style.strokeLinejoin === 'round';
}

// The artboard picker runs in an iframe. It gets this function's source along
// with the existing injected picker, so keep its dependencies within the body.
export function beginInkEraser(event, surface, targets, commit, finished) {
  const { pointerId } = event;
  const eraserBit = event.pointerType === 'pen' && (event.button === 5 || (event.buttons & 32) !== 0) ? 32 : 1;
  const view = surface.ownerDocument.defaultView;
  const touched = new Map();
  const radius = 7; // CSS px, matching the cursors' ring
  const geometry = new WeakMap();
  let x = event.clientX, y = event.clientY;

  function screenPoints(path, matrix, scale) {
    const signature = [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f, path.getAttribute('d')].join(';');
    const cached = geometry.get(path);
    if (cached?.signature === signature) return cached.points;
    const length = path.getTotalLength();
    const steps = Math.max(1, Math.min(8192, Math.ceil(length * scale / 2)));
    const points = [];
    for (let i = 0; i <= steps; i++) points.push(path.getPointAtLength(length * i / steps).matrixTransform(matrix));
    geometry.set(path, { signature, points });
    return points;
  }

  function sample({ clientX, clientY }) {
    const dx = clientX - x, dy = clientY - y, lengthSquared = dx * dx + dy * dy;
    for (const { id, path } of targets) {
      if (touched.has(id) || !path.isConnected) continue;
      const box = path.getBoundingClientRect();
      const matrix = path.getScreenCTM();
      if (!matrix) continue;
      const scale = Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
      const style = view.getComputedStyle(path);
      if (style.visibility !== 'visible' || style.stroke === 'none') continue;
      const strokeRadius = (Number.parseFloat(style.strokeWidth) || 0) / 2;
      const hitRadius = radius + strokeRadius * (style.vectorEffect === 'non-scaling-stroke' ? 1 : scale);
      if (Math.max(x, clientX) < box.left - hitRadius || Math.min(x, clientX) > box.right + hitRadius ||
          Math.max(y, clientY) < box.top - hitRadius || Math.min(y, clientY) > box.bottom + hitRadius) continue;
      // Compare points on the painted stroke to the whole sweep. Do not join
      // path samples: an SVG may have separate, disconnected subpaths.
      const hit = screenPoints(path, matrix, scale).some(point => {
        const fraction = lengthSquared ? Math.min(1, Math.max(0, ((point.x - x) * dx + (point.y - y) * dy) / lengthSquared)) : 0;
        return (point.x - x - dx * fraction) ** 2 + (point.y - y - dy * fraction) ** 2 <= hitRadius ** 2;
      });
      if (hit) {
        const svg = path.ownerSVGElement;
        touched.set(id, [svg, svg.style.getPropertyValue('opacity'), svg.style.getPropertyPriority('opacity')]);
        svg.style.setProperty('opacity', '0.25', 'important');
      }
    }
    x = clientX;
    y = clientY;
  }

  function cleanup() {
    view.removeEventListener('pointermove', move, true);
    view.removeEventListener('pointerup', end, true);
    view.removeEventListener('pointercancel', cancelPointer, true);
    surface.removeEventListener('lostpointercapture', lostCapture);
    view.removeEventListener('blur', cleanup);
    view.removeEventListener('keydown', keydown, true);
    if (surface.hasPointerCapture(pointerId)) surface.releasePointerCapture(pointerId);
    for (const [svg, opacity, priority] of touched.values()) svg.style.setProperty('opacity', opacity, priority);
    finished();
  }
  function move(moveEvent) {
    if (moveEvent.pointerId !== pointerId) return;
    if ((moveEvent.buttons & eraserBit) === 0) {
      if (moveEvent.button === (eraserBit === 32 ? 5 : 0)) end(moveEvent);
      else cleanup();
      return;
    }
    for (const coalesced of moveEvent.getCoalescedEvents?.() ?? []) sample(coalesced);
    sample(moveEvent);
  }
  function end(upEvent) {
    if (upEvent.pointerId !== pointerId) return;
    sample(upEvent);
    const ids = [...touched.keys()];
    cleanup();
    if (ids.length) commit(ids);
  }
  function cancelPointer(cancelEvent) {
    if (cancelEvent.pointerId === pointerId) cleanup();
  }
  function lostCapture(lostEvent) {
    if (lostEvent.target === surface) cancelPointer(lostEvent);
  }
  function keydown(keyEvent) {
    if (keyEvent.key !== 'Escape') return;
    keyEvent.preventDefault();
    cleanup();
  }

  event.preventDefault();
  event.stopPropagation();
  try { surface.setPointerCapture(pointerId); } catch { /* synthetic or retired pointer */ }
  view.addEventListener('pointermove', move, true);
  view.addEventListener('pointerup', end, true);
  view.addEventListener('pointercancel', cancelPointer, true);
  surface.addEventListener('lostpointercapture', lostCapture);
  view.addEventListener('blur', cleanup);
  view.addEventListener('keydown', keydown, true);
  sample(event);
  return cleanup;
}
