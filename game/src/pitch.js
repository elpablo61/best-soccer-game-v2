// pitch.js — the field: its dimensions, lines, goals and grass.
// One job: know where the pitch is and draw it.

export const PITCH = {
  left: 70,
  right: 1210,
  top: 110,
  bottom: 690,
  goalTop: 330,
  goalBottom: 470,
  goalDepth: 34,
};

export const PITCH_CENTER_X = (PITCH.left + PITCH.right) / 2;
export const PITCH_CENTER_Y = (PITCH.top + PITCH.bottom) / 2;

/** Clamp a point inside the pitch (players never leave the grass). */
export function clampToPitch(x, y, margin = 14) {
  return {
    x: Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, x)),
    y: Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, y)),
  };
}

/** True when the ball is fully over a goal line inside the mouth. */
export function goalScored(x, y) {
  if (y < PITCH.goalTop || y > PITCH.goalBottom) return null;
  if (x < PITCH.left) return 'away'; // ball in the left goal: away team concedes, home scores
  if (x > PITCH.right) return 'home';
  return null;
}

/** Draw the striped grass, the marked areas, the goals and the stands' edge. */
export function drawPitch(ctx) {
  const { left, right, top, bottom, goalTop, goalBottom, goalDepth } = PITCH;
  const w = right - left;
  const h = bottom - top;
  const cx = PITCH_CENTER_X;
  const cy = PITCH_CENTER_Y;

  // Grass stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2a9d4a' : '#248a40';
    ctx.fillRect(left + (w / stripes) * i, top, w / stripes + 1, h);
  }

  // Outer boundary.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, w, h);

  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? left : right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(side === 1 ? left : right - 190, cy - 150, 190, 300);
    ctx.strokeRect(side === 1 ? left : right - 80, cy - 95, 80, 190);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 128, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 128, cy, 62, side === 1 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 1 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }

  // Corner arcs.
  for (const [x, y, a0, a1] of [
    [left, top, 0, Math.PI / 2],
    [right, top, Math.PI / 2, Math.PI],
    [right, bottom, Math.PI, Math.PI * 1.5],
    [left, bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 14, a0, a1);
    ctx.stroke();
  }

  // Goals: white posts and netting behind each line.
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? left - goalDepth : right;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, goalTop, goalDepth, goalBottom - goalTop);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, goalTop, goalDepth, goalBottom - goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const ny = goalTop + ((goalBottom - goalTop) / 5) * i;
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + goalDepth, ny);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const nx = gx + (goalDepth / 3) * i;
      ctx.beginPath();
      ctx.moveTo(nx, goalTop);
      ctx.lineTo(nx, goalBottom);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 3;
}
