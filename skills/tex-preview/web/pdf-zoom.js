const MIN_SCALE = 0.1;
const MAX_SCALE = 10;
const STEP = 1.1;
const DRAWING_DELAY = 140;
const clampScale = (value) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, value));
const isEditing = (target) => target.closest?.('input, textarea, select, [contenteditable], [role="textbox"]');
const point = ({ clientX, clientY }) => [clientX, clientY];
const modifiedWheel = (event) => event.ctrlKey || event.metaKey;
const wheelFactor = (event, scroller) => {
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientHeight : 1;
  // Match Design's exponential pointer zoom and cap a single wheel tick at 1.25×.
  const delta = Math.max(-Math.log(1.25), Math.min(Math.log(1.25), -event.deltaY * unit * 0.01));
  return Math.exp(delta);
};
const touchMetrics = (touches) => {
  const [a, b] = touches;
  return { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    midpoint: [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2] };
};

function installSourceZoom(source) {
  const ready = () => source.clientWidth && source.clientHeight;
  let scale = 1;
  let gesture;
  let pinch;

  function adjust(next, y, destination = y) {
    const target = Math.max(0.7, Math.min(2.5, next));
    if (target === scale && y === destination) return;
    // Find the logical line at the anchor without walking the whole file. A line may
    // rewrap at the new font size, so keep its relative position, not a scroll ratio.
    const rows = source.children;
    let lo = 0;
    let hi = rows.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (rows[mid].getBoundingClientRect().bottom <= y) lo = mid + 1;
      else hi = mid;
    }
    const row = rows[lo];
    const before = row?.getBoundingClientRect();
    scale = target;
    source.style.setProperty('--source-zoom', scale);
    if (!before?.height) return;
    const offset = y - before.top;
    const fraction = Math.max(0, Math.min(1, offset / before.height));
    const after = row.getBoundingClientRect();
    const paddingOffset = offset - fraction * before.height;
    source.scrollBy({ top: after.top + fraction * after.height + paddingOffset - destination, behavior: 'instant' });
  }

  source.addEventListener('wheel', (event) => {
    if (event.defaultPrevented || !event.cancelable || !modifiedWheel(event) || isEditing(event.target) || !ready()) return;
    event.preventDefault();
    if (!gesture && !pinch && event.deltaY) adjust(scale * wheelFactor(event, source), event.clientY);
  }, { passive: false });

  // WebKit may report trackpad pinch via GestureEvents rather than Ctrl-wheel.
  source.addEventListener('gesturestart', (event) => {
    if (event.defaultPrevented || !event.cancelable || pinch || isEditing(event.target) || !ready()) return;
    event.preventDefault();
    gesture = scale;
  }, { passive: false });
  source.addEventListener('gesturechange', (event) => {
    if (!gesture || !ready()) return;
    event.preventDefault();
    if (event.scale > 0) adjust(gesture * event.scale, event.clientY);
  }, { passive: false });
  source.addEventListener('gestureend', (event) => {
    if (!gesture) return;
    event.preventDefault();
    gesture = null;
  }, { passive: false });

  source.addEventListener('touchstart', (event) => {
    pinch = null;
    if (event.defaultPrevented || !event.cancelable || !ready() || event.touches.length !== 2 ||
        !Array.from(event.touches).every(({ target }) => source.contains(target) && !isEditing(target))) return;
    const { distance, midpoint } = touchMetrics(event.touches);
    if (!distance) return;
    event.preventDefault();
    gesture = null;
    pinch = { distance, y: midpoint[1], scale };
  }, { passive: false });
  source.addEventListener('touchmove', (event) => {
    if (!pinch || !event.cancelable || !ready() || event.touches.length !== 2) return;
    event.preventDefault();
    const { distance, midpoint } = touchMetrics(event.touches);
    adjust(pinch.scale * distance / pinch.distance, pinch.y, midpoint[1]);
    pinch.y = midpoint[1];
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) {
    source.addEventListener(type, () => { pinch = null; }, { passive: true });
  }
  window.addEventListener('blur', () => { gesture = pinch = null; });

  return (key) => {
    if (ready()) adjust(key === '0' ? 1 : scale * (key === '-' ? 1 / STEP : STEP), source.getBoundingClientRect().top);
  };
}

export function installPdfZoom({ workspace, source, container, viewer, fit, custom, zoomIn, zoomOut, drawing }) {
  const sourceStep = installSourceZoom(source);
  let mode = 'page-width';
  let customScale;
  let exactScale;
  let wheelScale;
  let wheelDocument;
  let gesture;
  let pinch;

  const ready = () => !container.hidden && container.clientWidth && viewer.pagesCount;
  const drawingMode = () => container.matches('.boxing, .inking, .ink-erasing');
  const center = () => {
    const { left, top } = container.getBoundingClientRect();
    return [left + container.clientWidth / 2, top + container.clientHeight / 2];
  };

  function updateZoomControl() {
    const percentage = Math.round(viewer.currentScale * 100) + '%';
    custom.textContent = percentage;
    fit.value = mode;
    fit.title = '当前缩放 ' + percentage;
  }

  function applyPdfZoom() {
    const page = viewer.getPageView(viewer.currentPageNumber - 1);
    if (!page || !container.clientWidth) return;
    if (mode === 'page-width' || mode === 'page-fit') {
      const gutter = parseFloat(getComputedStyle(container).getPropertyValue('--pdf-gutter'));
      const widthScale = Math.max(1, container.clientWidth - 2 * gutter) / page.width * page.scale;
      const outset = parseFloat(getComputedStyle(viewer.viewer).paddingTop);
      const heightScale = Math.max(1, container.clientHeight - outset - 12) / page.height * page.scale;
      viewer.currentScaleValue = clampScale(mode === 'page-fit' ? Math.min(widthScale, heightScale) : widthScale);
    } else viewer.currentScaleValue = mode === 'page-actual' ? 1 : customScale;
  }

  let width = 0;
  let height = 0;
  new ResizeObserver(() => {
    if (!ready()) return;
    const { clientWidth, clientHeight } = container;
    if ((mode === 'page-width' && width !== clientWidth) ||
        (mode === 'page-fit' && (width !== clientWidth || height !== clientHeight))) applyPdfZoom();
    width = clientWidth;
    height = clientHeight;
  }).observe(container);

  function keepAnchor(origin, changeScale, destination = origin) {
    const page = document.elementFromPoint(...origin)?.closest('.pdfViewer .page') ??
      viewer.getPageView(viewer.currentPageNumber - 1)?.div;
    if (!page) return;
    const before = page.getBoundingClientRect();
    if (!before.width || !before.height) return;
    const x = (origin[0] - before.left) / before.width;
    const y = (origin[1] - before.top) / before.height;
    changeScale();
    // The real page rect accounts for fixed gutters and the transition between centered
    // and horizontally scrollable pages; scaling the scroll offsets alone cannot do that.
    const after = page.getBoundingClientRect();
    container.scrollBy({ left: after.left + x * after.width - destination[0],
      top: after.top + y * after.height - destination[1], behavior: 'instant' });
  }

  function adjustZoom(next, origin = center(), { continuous = false, destination = origin } = {}) {
    if (drawing()) return;
    const previous = viewer.currentScale;
    // PDFViewer.updateScale rounds factors to hundredths. Keep wheel precision separately
    // so small trackpad deltas still accumulate, including near the lower zoom bound.
    const target = Math.round(clampScale(next) * 100) / 100;
    if (target === previous && origin === destination) return;
    keepAnchor(origin, () => {
      if (target === previous) return;
      mode = 'custom';
      customScale = target;
      // Do not let a deferred canvas reset remove a stroke started right after zooming.
      if (continuous && !drawingMode()) viewer.updateScale({ scaleFactor: target / previous, drawingDelay: DRAWING_DELAY });
      else viewer.currentScaleValue = target;
    }, destination);
  }

  function step(increase) {
    wheelDocument = null;
    if (ready()) adjustZoom(viewer.currentScale * (increase ? STEP : 1 / STEP));
  }

  function setPreset(preset) {
    wheelDocument = null;
    if (ready() && !drawing()) {
      mode = preset;
      if (preset === 'page-actual') keepAnchor(center(), applyPdfZoom);
      else applyPdfZoom();
    }
    updateZoomControl();
  }

  zoomIn.onclick = () => step(true);
  zoomOut.onclick = () => step(false);
  fit.onchange = () => setPreset(fit.value);

  document.addEventListener('keydown', (event) => {
    const { target } = event;
    // A freshly opened workspace has body focus until the first click or Tab.
    if ((target !== document.body && !workspace.contains(target)) || event.defaultPrevented ||
        event.isComposing || event.altKey || isEditing(target) || target.closest?.('dialog[open]')) return;
    if (!['+', '=', '-', '0'].includes(event.key)) return;
    const inSource = source.contains(target);
    if (!inSource && !ready()) return;
    event.preventDefault();
    if (inSource) sourceStep(event.key);
    else if (event.key === '0') setPreset('page-actual');
    else step(event.key !== '-');
  });

  container.addEventListener('wheel', (event) => {
    if (event.defaultPrevented || !event.cancelable || !modifiedWheel(event) ||
        isEditing(event.target) || !ready()) return;
    event.preventDefault();
    if (gesture || pinch || drawing() || !event.deltaY) return;
    const { currentScale, pdfDocument } = viewer;
    if (wheelDocument !== pdfDocument || wheelScale !== currentScale) exactScale = currentScale;
    exactScale = clampScale(exactScale * wheelFactor(event, container));
    adjustZoom(exactScale, point(event), { continuous: true });
    wheelScale = viewer.currentScale;
    wheelDocument = pdfDocument;
  }, { passive: false });

  // WebKit trackpad pinch can arrive as GestureEvents instead of Ctrl-wheel.
  container.addEventListener('gesturestart', (event) => {
    if (event.defaultPrevented || !event.cancelable || pinch || isEditing(event.target) || !ready()) return;
    event.preventDefault();
    wheelDocument = null;
    gesture = { scale: viewer.currentScale, document: viewer.pdfDocument };
  }, { passive: false });
  container.addEventListener('gesturechange', (event) => {
    if (!gesture || !ready() || gesture.document !== viewer.pdfDocument) return;
    event.preventDefault();
    if (event.scale > 0) adjustZoom(gesture.scale * event.scale, point(event), { continuous: true });
  }, { passive: false });
  container.addEventListener('gestureend', (event) => {
    if (!gesture) return;
    event.preventDefault();
    gesture = null;
  }, { passive: false });

  container.addEventListener('touchstart', (event) => {
    pinch = null;
    // Let one-finger scroll and the existing touch/pen drawing tools work normally.
    if (!event.cancelable || event.defaultPrevented || !ready() || drawing() ||
        drawingMode() || event.touches.length !== 2 ||
        !Array.from(event.touches).every(({ target }) => container.contains(target) && !isEditing(target))) return;
    const { distance, midpoint } = touchMetrics(event.touches);
    if (!distance) return;
    event.preventDefault();
    wheelDocument = null;
    gesture = null;
    pinch = { distance, midpoint, scale: viewer.currentScale, document: viewer.pdfDocument };
  }, { passive: false });
  container.addEventListener('touchmove', (event) => {
    if (!pinch || !event.cancelable || !ready() || pinch.document !== viewer.pdfDocument || event.touches.length !== 2) return;
    event.preventDefault();
    const { distance, midpoint } = touchMetrics(event.touches);
    adjustZoom(pinch.scale * distance / pinch.distance, pinch.midpoint, { continuous: true, destination: midpoint });
    pinch.midpoint = midpoint;
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) {
    container.addEventListener(type, () => { pinch = null; }, { passive: true });
  }
  window.addEventListener('blur', () => { gesture = pinch = null; });

  return { applyPdfZoom, updateZoomControl };
}
