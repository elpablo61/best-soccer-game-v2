// ball.js — the ball: how it rolls, bounces, rises on a shot and changes
// hands. One job: honest ball physics and possession.

import { PITCH, goalScored } from './pitch.js';

export const BALL_RADIUS = 9;

/** A fresh ball on the centre spot, nobody owning it. */
export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    z: 0, // height above the grass: shots rise, then fall back down
    vz: 0,
    vx: 0,
    vy: 0,
    owner: null, // the player dribbling it, or null while it travels free
    lastTouch: null,
    freeTimer: 0, // seconds since it was last kicked (blocks instant re-grabs)
    trail: [], // recent positions, so the ball reads at speed
  };
}

export function resetBall(ball) {
  const fresh = createBall();
  Object.assign(ball, fresh);
}

/** Kick the ball in a direction at a speed, with optional lift (a shot). */
export function kickBall(ball, dirX, dirY, speed, lift = 0) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.freeTimer = 0;
}

/**
 * Advance the ball one step. Returns 'home' | 'away' when it crosses a goal
 * line inside the mouth, else null. Walls bounce it back everywhere except
 * the goal mouths, which swallow it.
 */
export function updateBall(ball, dt) {
  // Dribbling: the ball rides just ahead of its owner's boots.
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.faceX * 20;
    ball.y = o.y + o.faceY * 20;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 8) ball.trail.shift();
    return null;
  }

  ball.freeTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: a lifted ball climbs, gravity pulls it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Rolling friction.
  const drag = Math.pow(0.35, dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const scored = goalScored(ball.x, ball.y);
  if (scored) return scored;

  // Bounce off the touchlines and the goal-line outside the mouth. Inside
  // a goal mouth the ball must cross the line: that is the goal.
  const inMouth = ball.y >= PITCH.goalTop && ball.y <= PITCH.goalBottom;
  if (ball.x < PITCH.left + BALL_RADIUS && !inMouth) {
    ball.x = PITCH.left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.right - BALL_RADIUS && !inMouth) {
    ball.x = PITCH.right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.top + BALL_RADIUS) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.bottom - BALL_RADIUS) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 8) ball.trail.shift();
  return null;
}

/**
 * Let a player trap a free ball: only once it has travelled a little, and
 * only when it is slow enough to control — a rocketed shot is not trappable.
 */
export function tryTrap(ball, player) {
  if (ball.owner) return false;
  if (ball.freeTimer < 0.12) return false;
  if (ball.z > 26) return false;
  if (Math.hypot(ball.vx, ball.vy) > 520) return false;
  const d = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (d > 24) return false;
  ball.owner = player;
  ball.lastTouch = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  return true;
}

/** A keeper diving at a shot: fast balls are catchable only in the gloves. */
export function trySave(ball, keeper) {
  if (ball.owner) return false;
  if (ball.z > 30) return false;
  const d = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
  if (d > 30) return false;
  if (Math.hypot(ball.vx, ball.vy) < 520) return tryTrap(ball, keeper);
  // A rocketed shot: the keeper smothers it half the time, parries it otherwise.
  if (Math.random() < 0.5) {
    ball.owner = keeper;
    ball.lastTouch = keeper;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    return true;
  }
  ball.vx = -ball.vx * 0.4 + (Math.random() - 0.5) * 260;
  ball.vy = -ball.vy * 0.4 + (Math.random() - 0.5) * 260;
  ball.freeTimer = 0;
  return true;
}

/** A defender shoulder-to-shoulder with the carrier can win it back. */
export function tryTackle(ball, defender, dt) {
  if (!ball.owner || ball.owner.team === defender.team) return false;
  const d = Math.hypot(defender.x - ball.x, defender.y - ball.y);
  if (d > 22) return false;
  // A standing tackle is a gamble: roughly one clean win every two seconds of contact.
  if (Math.random() < dt * 0.55) {
    ball.owner = defender;
    ball.lastTouch = defender;
    return true;
  }
  return false;
}
