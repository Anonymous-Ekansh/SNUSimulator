// Keep the world point under the moving pinch midpoint fixed. CSS transforms
// are reflected by getBoundingClientRect, which CampusMap.unproject uses.
export function mapGestures(canvas: HTMLCanvasElement, travel: (x: number, y: number) => void) {
  const pointers = new Map<number, { x: number; y: number }>();
  let scale = 1,
    x = 0,
    y = 0,
    suppressClick = false;
  let tap: { x: number; y: number } | null = null;
  function transform() {
    const w = (canvas.clientWidth * (scale - 1)) / 2;
    const h = (canvas.clientHeight * (scale - 1)) / 2;
    x = Math.max(-w, Math.min(w, x));
    y = Math.max(-h, Math.min(h, y));
    canvas.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  }
  function zoom(factor: number, cx?: number, cy?: number, dx = 0, dy = 0) {
    const next = Math.max(1, Math.min(5, scale * factor));
    const rect = canvas.getBoundingClientRect();
    const ratio = next / scale;
    x += dx + (1 - ratio) * (cx === undefined ? -x : cx - rect.left - rect.width / 2);
    y += dy + (1 - ratio) * (cy === undefined ? -y : cy - rect.top - rect.height / 2);
    scale = next;
    transform();
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY / 400), e.clientX, e.clientY);
    },
    { passive: false },
  );
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
    const point = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, point);
    tap = pointers.size === 1 ? point : null;
    suppressClick = !tap || e.pointerType === 'touch';
  };
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const point = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, point);
    if (pointers.size > 2) return;
    const dx = point.x - prev.x,
      dy = point.y - prev.y;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((p) => p !== point)!;
      const distance = (p: typeof point) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      zoom(distance(point) / distance(prev), (prev.x + other.x) / 2, (prev.y + other.y) / 2, dx / 2, dy / 2);
    } else {
      if (tap && Math.hypot(point.x - tap.x, point.y - tap.y) <= 6) return;
      x += tap ? point.x - tap.x : dx;
      y += tap ? point.y - tap.y : dy;
      transform();
    }
    tap = null;
    suppressClick = true;
  };
  const end = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    const origin = tap;
    tap = null;
    if (e.type !== 'pointerup') suppressClick = true;
    else if (
      origin &&
      e.pointerType === 'touch' &&
      Math.hypot(origin.x - e.clientX, origin.y - e.clientY) <= 6
    ) {
      e.preventDefault();
      travel(e.clientX, e.clientY);
    }
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = end;
  canvas.addEventListener('click', (e) => {
    if (suppressClick) e.stopImmediatePropagation();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => {
    b.onclick = () => zoom(Number(b.dataset.zoom));
  });
  function cancel() {
    pointers.clear();
    tap = null;
    suppressClick = true;
  }
  window.addEventListener('blur', cancel);
  window.addEventListener('pagehide', cancel);
  window.addEventListener('orientationchange', cancel);
  document.addEventListener('visibilitychange', cancel);
  return (reset = false) => {
    cancel();
    if (reset) {
      x = y = 0;
      scale = 1;
    }
    transform();
  };
}
