// players.js — the two squads: who they are, where they stand, how they
// move, and the stamina that makes sprinting a choice, not a default.

import { PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, clampToPitch } from './pitch.js';

export const PLAYER_RADIUS = 16;

export const TEAMS = {
  home: {
    name: 'Ember City',
    short: 'EMB',
    shirt: '#f5a623',
    trim: '#7a2d00',
    shorts: '#ffffff',
    socks: '#f5a623',
    attackX: 1, // attacks the right-hand goal
  },
  away: {
    name: 'Harbor Rovers',
    short: 'HAR',
    shirt: '#1f8a8a',
    trim: '#062f2f',
    shorts: '#0b3d5c',
    socks: '#ffffff',
    attackX: -1, // attacks the left-hand goal
  },
};

// Formations: [role, x fraction across the pitch, y fraction down it].
// x is measured from the team's own goal, so both teams mirror each other.
const FORMATION = [
  ['GK', 0.04, 0.50],
  ['DF', 0.26, 0.28],
  ['DF', 0.26, 0.72],
  ['MF', 0.44, 0.50],
  ['FW', 0.68, 0.32],
  ['FW', 0.68, 0.68],
];

const NAMES = {
  home: ['Ash', 'Bram', 'Cinder', 'Dara', 'Emmett', 'Faye'],
  away: ['Hale', 'Ivo', 'Juno', 'Kip', 'Maren', 'Nils'],
};

/** Build one squad of six: a keeper, two defenders, a midfielder, two forwards. */
export function createTeam(key) {
  const team = TEAMS[key];
  return FORMATION.map(([role, fx, fy], i) => {
    const x = team.attackX === 1
      ? PITCH.left + fx * (PITCH.right - PITCH.left)
      : PITCH.right - fx * (PITCH.right - PITCH.left);
    const y = PITCH.top + fy * (PITCH.bottom - PITCH.top);
    return {
      team: key,
      name: NAMES[key][i],
      number: i + 1,
      role,
      homeX: x,
      homeY: y,
      x,
      y,
      vx: 0,
      vy: 0,
      faceX: team.attackX,
      faceY: 0,
      stamina: 100,
      sprinting: false,
      tired: false,
      speed: role === 'FW' ? 212 : role === 'MF' ? 205 : 198,
    };
  });
}

/** Put a squad back on its formation spots (kickoff, after a goal, half time). */
export function resetTeamPositions(players, kickoffTeam) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAMS[p.team].attackX;
    p.faceY = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.tired = false;
  }
  // The kickoff taker stands on the ball at the centre spot.
  const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (taker) {
    taker.x = PITCH_CENTER_X;
    taker.y = PITCH_CENTER_Y;
  }
}

/**
 * Steer a player toward a target at a given effort (0..1). Sprinting costs
 * stamina; a tired player cannot sprint until they recover past 35.
 */
export function steerPlayer(p, tx, ty, dt, wantSprint, speedScale = 1) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    p.vx *= 0.85;
    p.vy *= 0.85;
    recoverStamina(p, dt);
    return;
  }
  if (p.stamina <= 0) p.tired = true;
  if (p.stamina > 35) p.tired = false;
  const sprint = wantSprint && !p.tired && p.stamina > 1;
  p.sprinting = sprint;
  if (sprint) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else recoverStamina(p, dt);
  const speed = p.speed * (sprint ? 1.42 : 1) * (p.tired ? 0.82 : 1) * speedScale;
  p.vx = (dx / dist) * speed;
  p.vy = (dy / dist) * speed;
  p.faceX = dx / dist;
  p.faceY = dy / dist;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const clamped = clampToPitch(p.x, p.y);
  p.x = clamped.x;
  p.y = clamped.y;
}

export function recoverStamina(p, dt) {
  p.stamina = Math.min(100, p.stamina + (p.sprinting ? 0 : 13) * dt);
  p.sprinting = false;
}

/** Ease a player to a stop (used when the whistle blows). */
export function haltPlayer(p) {
  p.vx = 0;
  p.vy = 0;
  p.sprinting = false;
}

/** The teammate closest to a point — the one the human takes over. */
export function nearestTeammate(players, team, x, y, exclude = null) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p === exclude) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Keep players from standing inside each other. The ball carrier holds
 * their ground: a presser never bulldozes them out of the way, the presser
 * is the one who gives way. */
export function separatePlayers(players, ball) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        if (ball && ball.owner === a) {
          b.x += nx * push * 2;
          b.y += ny * push * 2;
        } else if (ball && ball.owner === b) {
          a.x -= nx * push * 2;
          a.y -= ny * push * 2;
        } else {
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }
}
