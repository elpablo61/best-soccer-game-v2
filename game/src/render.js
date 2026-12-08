// render.js — everything the eye sees: the pitch, the players, the ball,
// the scoreboard, the crowd and the screens between the whistles. One job:
// draw the current state, nothing else.

import { PITCH, drawPitch } from './pitch.js';
import { TEAMS, PLAYER_RADIUS } from './players.js';
import { BALL_RADIUS } from './ball.js';

const HOME = TEAMS.home;
const AWAY = TEAMS.away;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlayer(ctx, p, isControlled, time) {
  const team = TEAMS[p.team];
  // Ring under the controlled player + a soft shadow for everyone.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS + 2, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 7 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Arrow above the controlled player.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
    ctx.lineTo(p.x - 7, p.y - PLAYER_RADIUS - 26);
    ctx.lineTo(p.x + 7, p.y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle, shorts, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Kit stripe across the chest.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.faceY, p.faceX));
  ctx.fillStyle = team.trim;
  ctx.fillRect(-PLAYER_RADIUS, -3, PLAYER_RADIUS * 2, 6);
  ctx.restore();
  // Head.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = p.team === 'home' ? '#3a1c00' : '#ffffff';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 7);
  // Tired players show it.
  if (p.tired) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillText('…', p.x, p.y - PLAYER_RADIUS - 6);
  }
}

function drawBall(ctx, ball) {
  // Motion trail so the ball reads at speed.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.12})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_RADIUS * (0.5 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the grass; the ball itself rises with z.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  const scale = 1 + ball.z / 220;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-6, -4], [6, -4], [-6, 5], [6, 5]]) {
    ctx.beginPath();
    ctx.arc(ball.x + dx * scale, by + dy * scale, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, G) {
  const { match } = G;
  const w = 560;
  const x = (1280 - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(8, 20, 12, 0.88)';
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home (left) and away (right) with their kit swatches.
  ctx.fillStyle = HOME.shirt;
  ctx.fillRect(x + 14, y + 19, 16, 14);
  ctx.fillStyle = AWAY.shirt;
  ctx.fillRect(x + w - 30, y + 19, 16, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(HOME.name.toUpperCase(), x + 168, y + 27);
  ctx.textAlign = 'left';
  ctx.fillText(AWAY.name.toUpperCase(), x + w - 168, y + 27);
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, 640, y + 26);
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${match.clockText}   ${match.halfLabel}`, 640, y + 44);
}

function drawStaminaBar(ctx, G) {
  const p = G.controlled;
  if (!p) return;
  const x = 40;
  const y = 756;
  const w = 220;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 8, y - 8, w + 16, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA  ${p.name.toUpperCase()} #${p.number}`, x, y + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y + 10, w, 7);
  const pct = p.stamina / 100;
  ctx.fillStyle = pct > 0.5 ? '#7ee787' : pct > 0.25 ? '#ffd166' : '#ef476f';
  ctx.fillRect(x, y + 10, w * pct, 7);
}

function drawShotMeter(ctx, G) {
  if (G.shotCharge <= 0) return;
  const p = G.controlled;
  if (!p) return;
  const w = 130;
  const x = p.x - w / 2;
  const y = p.y - PLAYER_RADIUS - 44;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 4, y - 4, w + 8, 16, 6);
  ctx.fill();
  ctx.fillStyle = G.shotCharge > 0.75 ? '#ef476f' : '#ffd166';
  ctx.fillRect(x, y, w * G.shotCharge, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER', p.x, y + 16);
}

function drawHintBar(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 782, 1280, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / Arrows — move    X or Click — pass    Hold C — shoot (release to strike)    Shift — sprint (uses stamina)    P — pause    M — mute', 640, 791);
}

function drawGoalBanner(ctx, G) {
  const t = G.match.phaseTimer;
  const scale = t < 0.25 ? 0.6 + (t / 0.25) * 0.4 : 1;
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, -330, -58, 660, 116, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 56px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText(G.match.lastGoalText, 0, 32);
  ctx.restore();
}

function drawCenterOverlay(ctx, title, lines, button) {
  ctx.fillStyle = 'rgba(4, 16, 9, 0.72)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 46px Verdana, sans-serif';
  ctx.fillText(title, 640, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Verdana, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 640, 300 + i * 32));
  if (button) {
    ctx.fillStyle = '#f5a623';
    roundRect(ctx, 520, 520, 240, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#3a1c00';
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.fillText(button, 640, 549);
  }
}

export function drawGame(ctx, G, time) {
  const { match, crowd, ball, players } = G;
  ctx.clearRect(0, 0, 1280, 800);
  // Night sky above the stands.
  ctx.fillStyle = '#0b1f14';
  ctx.fillRect(0, 0, 1280, 800);
  crowd.draw(ctx, ball, time);
  drawPitch(ctx);
  // Players, sorted so lower ones draw in front.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === G.controlled, time);
  drawBall(ctx, ball);
  drawScoreboard(ctx, G);
  drawStaminaBar(ctx, G);
  drawShotMeter(ctx, G);
  drawHintBar(ctx);

  if (match.phase === 'goal') drawGoalBanner(ctx, G);

  if (match.phase === 'title') {
    drawCenterOverlay(
      ctx,
      'STREETLIGHT CUP FINAL',
      [
        `${HOME.name}  vs  ${AWAY.name}  —  two 90-second halves, first to lift the cup`,
        'You are Ember City (amber). Take the ball, shape the move, finish it.',
        'Pass with X or a mouse click — hold C to charge a shot — Shift to sprint.',
        'Sprinting drains stamina: a tired player is a slow player. Pass and move.',
      ],
      'KICK OFF — press Enter or click',
    );
  }
  if (match.phase === 'halftime') {
    drawCenterOverlay(
      ctx,
      'HALF TIME',
      [
        `${HOME.name} ${match.score.home}  –  ${match.score.away} ${AWAY.name}`,
        match.score.home === match.score.away
          ? 'All square. The second half decides it.'
          : match.score.home > match.score.away
            ? 'Ember City lead — hold it, or stretch it.'
            : 'Harbor Rovers lead — chase the game now.',
        'Second half kicks off in a moment…',
      ],
      null,
    );
  }
  if (match.phase === 'fulltime') {
    drawCenterOverlay(
      ctx,
      'FULL TIME',
      [
        `${HOME.name} ${match.score.home}  –  ${match.score.away} ${AWAY.name}`,
        match.resultText(),
        'Press R or click to play it again.',
      ],
      'PLAY AGAIN — press R',
    );
  }
  if (match.paused && match.phase === 'play') {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to resume', 640, 400);
  }
}
