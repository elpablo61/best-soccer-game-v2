// main.js — the glue: the game loop, the human's touches on the ball, and
// the whistle-to-whistle flow. One job: run the match.

import { PITCH, PITCH_CENTER_Y } from './pitch.js';
import { createTeam, resetTeamPositions, steerPlayer, haltPlayer, separatePlayers } from './players.js';
import { createBall, resetBall, updateBall, kickBall, tryTrap, tryTackle } from './ball.js';
import { updateAIPlayer, updateTeammate, choosePassTarget, pickControlled } from './ai.js';
import { Input } from './input.js';
import { SoundFX } from './audio.js';
import { Crowd } from './crowd.js';
import { Match } from './match.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  players: [...createTeam('home'), ...createTeam('away')],
  ball: createBall(),
  match: new Match(),
  input: new Input(canvas),
  sfx: new SoundFX(),
  crowd: new Crowd(),
  controlled: null,
  shotCharge: 0,
  shotCharging: false,
  kickoffGrace: 0, // seconds after a kickoff during which nobody tackles
  time: 0,
};

G.controlled = pickControlled(G);

/** Back to the centre spot for a kickoff after a goal or a half. */
function kickoff() {
  resetTeamPositions(G.players, G.match.kickoffTeam);
  resetBall(G.ball);
  const taker = G.players.find((p) => p.team === G.match.kickoffTeam && p.role === 'FW');
  if (taker) G.ball.owner = taker;
  G.ball.lastTouch = taker;
  G.controlled = pickControlled(G);
  G.shotCharge = 0;
  G.shotCharging = false;
  // A kickoff is a free moment: the taker gets a touch before the press arrives.
  G.kickoffGrace = 1.5;
}

/** Pass toward the best teammate, or toward the mouse when one was clicked. */
function doPass() {
  const carrier = G.ball.owner;
  if (!carrier || carrier.team !== 'home') return;
  let target = null;
  if (G.input.mouseClicked || G.lastMousePass) {
    // A clicked pass: pick the teammate nearest the click point.
    const mx = G.input.mouseX;
    const my = G.input.mouseY;
    let best = Infinity;
    for (const mate of G.players) {
      if (mate.team !== 'home' || mate === carrier) continue;
      const d = Math.hypot(mate.x - mx, mate.y - my);
      if (d < best) {
        best = d;
        target = mate;
      }
    }
    if (best > 260) target = null; // no teammate near the click: pass upfield instead
  }
  if (!target) target = choosePassTarget(G.players, carrier);
  if (!target) return;
  const d = Math.hypot(target.x - carrier.x, target.y - carrier.y);
  kickBall(
    G.ball,
    target.x + target.vx * 0.25 - carrier.x,
    target.y + target.vy * 0.25 - carrier.y,
    Math.min(580, 300 + d * 0.9),
    0,
  );
  G.sfx.kick(0.7);
}

/** Release a charged shot at the Rovers' goal. */
function doShoot() {
  const carrier = G.ball.owner;
  if (!carrier || carrier.team !== 'home') return;
  const power = 0.35 + G.shotCharge * 0.65;
  // Aim: at the goal, biased by where the striker is moving and the mouse.
  const goalX = PITCH.right;
  const aimY = PITCH_CENTER_Y + (G.input.mouseY - PITCH_CENTER_Y) * 0.35 + (Math.random() - 0.5) * 40;
  kickBall(G.ball, goalX - carrier.x, aimY - carrier.y, 420 + power * 380, 120 + power * 160);
  G.sfx.kick(1);
  G.shotCharge = 0;
  G.shotCharging = false;
}

/** The human's touches: move, pass, charge and release a shot, tackle. */
function updateHuman(dt) {
  const input = G.input;
  const p = G.controlled;
  if (!p) return;
  const dir = input.moveDir();
  const hasBall = G.ball.owner === p;

  // Shooting: hold C to charge, release to strike. Moving while charging
  // is allowed but slow — a set shot beats a wild one.
  if (input.shootPressed && hasBall) {
    G.shotCharging = true;
    G.shotCharge = 0;
  }
  if (G.shotCharging) {
    G.shotCharge = Math.min(1, G.shotCharge + dt / 0.8);
    if (input.shootReleased) doShoot();
  }
  if (input.passPressed && hasBall) doPass();
  // Clicking the pitch passes toward the click (only when carrying the ball).
  if (input.mouseClicked && hasBall && !G.shotCharging) {
    G.lastMousePass = true;
    doPass();
    G.lastMousePass = false;
  }

  const speedScale = G.shotCharging ? 0.55 : 1;
  if (dir.x !== 0 || dir.y !== 0) {
    steerPlayer(p, p.x + dir.x * 60, p.y + dir.y * 60, dt, input.sprint, speedScale);
  } else {
    p.vx *= 0.85;
    p.vy *= 0.85;
    p.sprinting = false;
    p.stamina = Math.min(100, p.stamina + 13 * dt);
  }
  if (G.ball.owner === p && (dir.x !== 0 || dir.y !== 0)) {
    p.faceX = dir.x;
    p.faceY = dir.y;
  }

  // Off the ball, the controlled player can still win it back.
  if (!hasBall) {
    tryTrap(G.ball, p);
    if (G.kickoffGrace <= 0) tryTackle(G.ball, p, dt);
  }
}

function updatePlay(dt) {
  const { match, ball, players } = G;
  if (G.kickoffGrace > 0) G.kickoffGrace -= dt;
  const whistle = match.update(dt);
  if (whistle === 'halftime') {
    G.sfx.whistle(false);
    kickoff();
    return;
  }
  if (whistle === 'fulltime') {
    G.sfx.whistle(true);
    for (const p of players) haltPlayer(p);
    return;
  }

  updateHuman(dt);
  for (const p of players) {
    if (p === G.controlled) continue;
    if (p.team === 'away') {
      const act = updateAIPlayer(G, p, dt);
      if (act === 'shoot') G.sfx.kick(1);
      if (act === 'pass') G.sfx.kick(0.6);
    } else {
      updateTeammate(G, p, dt);
    }
  }
  separatePlayers(players, ball);

  // The human takes over whoever has the ball, or the nearest to it.
  const next = pickControlled(G);
  if (next && next !== G.controlled) {
    G.controlled = next;
    G.shotCharging = false;
    G.shotCharge = 0;
  }

  const scored = updateBall(ball, dt);
  if (scored) {
    const scorer = ball.lastTouch;
    match.registerGoal(scored, scorer ? scorer.name : 'the striker');
    G.crowd.erupt();
    G.sfx.cheer();
    G.sfx.whistle(false);
    for (const p of players) haltPlayer(p);
  }
  // The crowd gasps when a shot flies at a goal.
  if (!ball.owner && Math.hypot(ball.vx, ball.vy) > 500) {
    const nearGoal = ball.x < PITCH.left + 260 || ball.x > PITCH.right - 260;
    if (nearGoal) G.crowd.gasp();
  }
  G.crowd.update(dt);
}

/** One frame: advance the match, then draw it. */
function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  G.time += dt;
  const input = G.input;
  const match = G.match;

  if (input.anyPressed) G.sfx.ensure();
  if (input.mutePressed) G.sfx.toggleMute();
  if (input.pausePressed && match.phase === 'play') match.paused = !match.paused;

  if (match.phase === 'title') {
    if (input.restartPressed || input.mouseClicked) {
      match.startMatch();
      kickoff();
      G.sfx.whistle(false);
      G.sfx.click();
    }
    G.crowd.update(dt);
  } else if (match.phase === 'play') {
    if (!match.paused) updatePlay(dt);
    else G.crowd.update(dt);
  } else if (match.phase === 'goal' || match.phase === 'halftime') {
    G.crowd.update(dt);
    if (match.updatePhase(dt) === 'kickoff') {
      kickoff();
      if (match.phase === 'play') G.sfx.whistle(false);
    }
  } else if (match.phase === 'fulltime') {
    G.crowd.update(dt);
    if (input.restartPressed || input.mouseClicked) {
      match.startMatch();
      kickoff();
      G.sfx.whistle(false);
    }
  }

  drawGame(ctx, G, G.time);
  input.endFrame();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- scenes
// ?scene= stages a moment for a screenshot: kickoff, attack or goal. The
// game itself renders it — no image is ever faked or composited.
function applyScene(scene) {
  if (!scene) return;
  G.match.startMatch();
  kickoff();
  if (scene === 'attack') {
    G.match.elapsed = 67 * 2 + 24; // 67:12 on the clock
    G.match.half = 2; // second half, so the clock never triggers half-time here
    const fw = G.players.find((p) => p.team === 'home' && p.role === 'FW' && p.number === 5);
    const mf = G.players.find((p) => p.team === 'home' && p.role === 'MF');
    fw.x = 980;
    fw.y = 380;
    G.ball.owner = fw;
    G.ball.lastTouch = fw;
    mf.x = 830;
    mf.y = 500;
    const df = G.players.find((p) => p.team === 'away' && p.role === 'DF');
    df.x = 1030;
    df.y = 420;
    const gk = G.players.find((p) => p.team === 'away' && p.role === 'GK');
    gk.x = 1160;
    gk.y = 400;
    G.controlled = fw;
    // A staged moment holds still for the camera: no tackles while it is framed.
    G.kickoffGrace = 30;
  } else if (scene === 'goal') {
    G.match.elapsed = 34 * 2 + 10;
    const scorer = G.players.find((p) => p.team === 'home' && p.role === 'FW' && p.number === 5);
    scorer.x = 1090;
    scorer.y = 400;
    G.ball.x = PITCH.right - 8;
    G.ball.y = 400;
    G.ball.owner = null;
    G.ball.vx = 60;
    G.ball.vy = 0;
    G.match.registerGoal('home', scorer.name); // score becomes 1-0 here
    G.crowd.erupt();
    G.controlled = scorer;
  }
  // 'kickoff' leaves the match as startMatch + kickoff set it.
}

applyScene(new URLSearchParams(window.location.search).get('scene'));
requestAnimationFrame(frame);

// Exposed for playtesting: the harness reads window.__game to assert state.
window.__game = G;
