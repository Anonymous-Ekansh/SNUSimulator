import type { IndoorInfo } from '../interiors/manager';
import type { LocalRect } from '../interiors/collision';

function projection(canvas: HTMLCanvasElement, info: IndoorInfo) {
  const rects = [...info.plan.walk, ...info.plan.platforms, ...info.plan.ramps];
  const x0 = Math.min(...rects.map((r) => r.x0)),
    x1 = Math.max(...rects.map((r) => r.x1));
  const z0 = Math.min(...rects.map((r) => r.z0)),
    z1 = Math.max(...rects.map((r) => r.z1));
  const scale = 0.88 * Math.min(canvas.width / (x1 - x0), canvas.height / (z1 - z0));
  const x = (v: number) => canvas.width / 2 + (v - (x0 + x1) / 2) * scale;
  const y = (v: number) => canvas.height / 2 + (v - (z0 + z1) / 2) * scale;
  return { x, y, scale };
}

export function pickRoom(canvas: HTMLCanvasElement, info: IndoorInfo, cx: number, cy: number) {
  const b = canvas.getBoundingClientRect(),
    { x, y } = projection(canvas, info);
  const u = ((cx - b.left) / b.width) * canvas.width,
    v = ((cy - b.top) / b.height) * canvas.height;
  return info.rooms.find(({ localRect: r }) => u >= x(r.x0) && u <= x(r.x1) && v >= y(r.z0) && v <= y(r.z1));
}

export function drawPlan(
  canvas: HTMLCanvasElement,
  info: IndoorInfo,
  state: { x: number; z: number; facingX: number; facingZ: number } | null,
  mini: boolean,
) {
  const w = mini ? 320 : 1120,
    h = mini ? 320 : 800;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const c = canvas.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#f4efe4';
  c.fillRect(0, 0, w, h);
  const { x, y, scale } = projection(canvas, info);
  const rect = (r: LocalRect, fill: string) => {
    c.fillStyle = fill;
    c.fillRect(x(r.x0), y(r.z0), (r.x1 - r.x0) * scale, (r.z1 - r.z0) * scale);
  };
  for (const r of info.plan.walk) rect(r, '#fffdf8');
  for (const r of [...info.plan.ramps, ...info.plan.platforms]) rect(r, '#c5b398');
  for (const r of info.plan.walls) rect(r, '#736859');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const { code, name, localRect: r, doorLocal: d } of info.rooms) {
    const width = (r.x1 - r.x0) * scale;
    c.fillStyle = '#d3dfd8';
    c.fillRect(x(r.x0) + 2, y(r.z0) + 2, width - 4, (r.z1 - r.z0) * scale - 4);
    const u = x((r.x0 + r.x1) / 2),
      v = y((r.z0 + r.z1) / 2);
    c.fillStyle = '#233e3c';
    c.font = mini ? 'bold 16px sans-serif' : 'bold 31px sans-serif';
    c.fillText(code, u, v - (mini ? 0 : 13), width - 9);
    if (!mini) {
      c.font = '21px sans-serif';
      c.fillText(name, u, v + 18, width - 12);
    }
    c.fillStyle = '#ac803b';
    c.fillRect(x(d.x) - scale * 0.55, y(d.z > 0 ? r.z0 : r.z1) - 3, scale * 1.1, 6);
  }
  if (!mini) {
    c.font = 'bold 19px sans-serif';
    c.fillStyle = '#605342';
    const lobby = info.plan.walk[0];
    if (info.rooms.length || info.buildingId === 'central-library') {
      c.fillText(info.level ? (info.buildingId === 'central-library' ? 'First floor' : 'Gallery') : 'Exit', x((lobby.x0 + lobby.x1) / 2), y(1.48), 90);
      const end = info.plan.walk[1].x1;
      c.fillText('Stairs', x(end) - 36, y(0), 64);
    } else {
      c.fillText('Exit', x(0), y(lobby.z1) + 18);
    }
  }
  if (!state) return;
  const cs = Math.cos(info.angle),
    sn = Math.sin(info.angle);
  const dx = state.x - info.origin.x,
    dz = state.z - info.origin.z;
  c.save();
  c.translate(x(cs * dx - sn * dz), y(sn * dx + cs * dz));
  c.rotate(Math.atan2(state.facingZ, state.facingX) + info.angle);
  const r = mini ? 10 : 16;
  c.beginPath();
  c.moveTo(r, 0);
  c.lineTo(-r, r * 0.74);
  c.lineTo(-r * 0.55, 0);
  c.lineTo(-r, -r * 0.74);
  c.closePath();
  c.strokeStyle = '#fff';
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = '#a42d44';
  c.fill();
  c.restore();
}
