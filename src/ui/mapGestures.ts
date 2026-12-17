// CSS transforms keep click inversion in CampusMap.unproject valid at every zoom.
export function mapGestures(canvas: HTMLCanvasElement) {
  let scale = 1, x = 0, y = 0, dragged = false;
  let start: { x: number; y: number; px: number; py: number } | undefined;
  function transform() {
    const w = canvas.clientWidth * (scale - 1) / 2;
    const h = canvas.clientHeight * (scale - 1) / 2;
    x = Math.max(-w, Math.min(w, x));
    y = Math.max(-h, Math.min(h, y));
    canvas.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  }
  function zoom(factor: number, dx = 0, dy = 0) {
    const next = Math.min(5, Math.max(1, scale * factor));
    x += (1 - next / scale) * dx;
    y += (1 - next / scale) * dy;
    scale = next;
    transform();
  }
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY / 400), e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2);
  }, { passive: false });
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    start = { x, y, px: e.clientX, py: e.clientY };
    dragged = false;
  };
  canvas.onpointermove = e => {
    if (!start || scale === 1) return;
    const dx = e.clientX - start.px, dy = e.clientY - start.py;
    if (Math.hypot(dx, dy) > 4) dragged = true;
    if (dragged) { x = start.x + dx; y = start.y + dy; transform(); }
  };
  canvas.onlostpointercapture = () => { start = undefined; };
  canvas.addEventListener('click', e => { if (dragged) e.stopImmediatePropagation(); });
  document.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach(b => {
    b.onclick = () => zoom(Number(b.dataset.zoom));
  });
  return transform;
}
