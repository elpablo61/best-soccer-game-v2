// ai.js — the brains: Harbor Rovers press, hold their shape and pick
// their moment, while the human's teammates make runs instead of standing
// still. One job: decide where every non-controlled player goes and when
// the AI passes or shoots.

import { PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './pitch.js';
import { TEAMS, nearestTeammate, steerPlayer } from './players.js';
import { kickBall, tryTrap, trySave, tryTackle } from './ball.js';

function goalTarget(team) {
  // The goal the team attacks: its centre, with a little aim at the far post.
  const x = TEAMS[team].attackX === 1 ? PITCH.right : PITCH.left;
  return { x, y: PITCH_CENTER_Y };
}

function distToGoal(p, team) {
  const g = goalTarget(team);
  return Math.hypot(g.x - p.x, g.y - p.y);
}

/** Pick the pass that moves the team forward: the most open teammate upfield. */
export function choosePassTarget(players, passer) {
  const team = TEAMS[passer.team];
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const forward = (mate.x - passer.x) * team.attackX;
    const d = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    if (d < 40) continue;
    // Openness: how far the nearest opponent is from the receiver.
    let nearestOpp = Infinity;
    for (const opp of players) {
      if (opp.team === passer.team) continue;
      nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    const score = forward * 1.4 + Math.min(nearestOpp, 200) * 0.8 - d * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** The AI shoots when it is close enough that the shot is worth more than a pass. */
function shouldShoot(p, ball) {
  const d = distToGoal(p, p.team);
  if (d > 330) return false;
  // Only shoot through a gap: not when a defender sits on the shooting lane.
  return Math.random() < 0.5 + (330 - d) / 660;
}

function aiShoot(ball, shooter) {
  const g = goalTarget(shooter.team);
  const aimY = g.y + (Math.random() * 110 - 55);
  const d = distToGoal(shooter, shooter.team);
  const power = 430 + Math.max(0, 340 - d) * 1.1;
  kickBall(ball, g.x - shooter.x, aimY - shooter.y, power, 150 + Math.random() * 90);
  return 'shoot';
}

function aiPass(ball, passer, players) {
  const target = choosePassTarget(players, passer);
  if (!target) return false;
  const d = Math.hypot(target.x - passer.x, target.y - passer.y);
  // Lead the receiver: pass to where they are running, not where they stand.
  const lead = 0.25;
  kickBall(
    ball,
    target.x + target.vx * lead - passer.x,
    target.y + target.vy * lead - passer.y,
    Math.min(560, 300 + d * 0.9),
    0,
  );
  return true;
}

/**
 * Drive one AI-controlled player for a step. Returns 'shoot' | 'pass' | null
 * when the carrier did something with the ball.
 */
export function updateAIPlayer(G, p, dt) {
  const { players, ball, match } = G;
  const team = TEAMS[p.team];
  const oppGoal = goalTarget(p.team);
  const ownGoalX = team.attackX === 1 ? PITCH.left : PITCH.right;

  // The carrier decides: dribble, pass or shoot.
  if (ball.owner === p) {
    const dGoal = distToGoal(p, p.team);
    // Pressure: the nearest opponent closing in.
    let pressure = Infinity;
    for (const opp of players) {
      if (opp.team === p.team) continue;
      pressure = Math.min(pressure, Math.hypot(opp.x - p.x, opp.y - p.y));
    }
    if (dGoal < 330 && shouldShoot(p, ball)) return aiShoot(ball, p);
    if (pressure < 55 && Math.random() < dt * 2.2) {
      if (aiPass(ball, p, players)) return 'pass';
    }
    if (dGoal < 420 && Math.random() < dt * 0.35) {
      if (aiPass(ball, p, players)) return 'pass';
    }
    // Dribble at the goal, swerving around the nearest defender.
    let tx = oppGoal.x;
    let ty = oppGoal.y + (p.y - PITCH_CENTER_Y) * 0.3;
    for (const opp of players) {
      if (opp.team === p.team) continue;
      const d = Math.hypot(opp.x - p.x, opp.y - p.y);
      if (d < 90) {
        ty += (p.y - opp.y) * 0.9;
        tx += team.attackX * 30;
      }
    }
    steerPlayer(p, tx, ty, dt, dGoal > 200);
    return null;
  }

  // The keeper tracks the ball and guards the line.
  if (p.role === 'GK') {
    const guardX = ownGoalX + team.attackX * 46;
    const guardY = PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.42;
    steerPlayer(p, guardX, guardY, dt, false);
    trySave(ball, p);
    return null;
  }

  const myTeamHasBall = ball.owner && ball.owner.team === p.team;
  if (myTeamHasBall) {
    // Off the ball: hold a supporting shape, one forward stretching the line.
    let tx = p.homeX;
    let ty = p.homeY;
    const attackShift = (ball.x - PITCH_CENTER_X) * 0.45 * team.attackX;
    tx += attackShift;
    if (p.role === 'FW') {
      tx += team.attackX * 60;
      ty += (p.y < PITCH_CENTER_Y ? -40 : 40);
    } else {
      tx += team.attackX * 20;
      ty += (ball.y - PITCH_CENTER_Y) * 0.25;
    }
    steerPlayer(p, tx, ty, dt, false);
  } else {
    // Defending: the two nearest press the carrier, the rest fall back to
    // the space between the ball and their own goal.
    const carrier = ball.owner;
    const pressers = players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))
      .slice(0, 2);
    if (carrier && pressers.includes(p)) {
      steerPlayer(p, ball.x, ball.y, dt, true);
      if (G.kickoffGrace <= 0) tryTackle(ball, p, dt);
    } else if (carrier) {
      const gx = ownGoalX + team.attackX * 150;
      steerPlayer(p, (p.homeX + gx) / 2 + (ball.x - PITCH_CENTER_X) * 0.2, (p.homeY + ball.y) / 2, dt, false);
    } else {
      steerPlayer(p, p.homeX + (ball.x - PITCH_CENTER_X) * 0.3, p.homeY, dt, false);
    }
    tryTrap(ball, p);
  }
  return null;
}

/** The human's off-ball teammates: same shape logic, but they never shoot. */
export function updateTeammate(G, p, dt) {
  const { players, ball } = G;
  const team = TEAMS[p.team];
  if (ball.owner && ball.owner.team === p.team) {
    const attackShift = (ball.x - PITCH_CENTER_X) * 0.4 * team.attackX;
    let tx = p.homeX + attackShift;
    let ty = p.homeY + (ball.y - PITCH_CENTER_Y) * 0.25;
    if (p.role === 'FW') {
      tx += team.attackX * 70;
      ty += p.number % 2 === 0 ? -46 : 46;
    }
    steerPlayer(p, tx, ty, dt, false);
    return;
  }
  if (p.role === 'GK') {
    const ownGoalX = team.attackX === 1 ? PITCH.left : PITCH.right;
    steerPlayer(p, ownGoalX + team.attackX * 46, PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.42, dt, false);
    trySave(ball, p);
    return;
  }
  // Human's team defending: nearest teammate presses, the rest hold shape.
  const carrier = ball.owner;
  const mates = players.filter((q) => q.team === p.team && q.role !== 'GK' && q !== G.controlled);
  mates.sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  if (carrier && mates[0] === p) {
    steerPlayer(p, ball.x, ball.y, dt, true);
    if (G.kickoffGrace <= 0) tryTackle(ball, p, dt);
  } else {
    steerPlayer(p, p.homeX + (ball.x - PITCH_CENTER_X) * 0.25, p.homeY + (ball.y - PITCH_CENTER_Y) * 0.2, dt, false);
  }
  tryTrap(ball, p);
}

/** Which home outfield player the human controls right now. */
export function pickControlled(G) {
  const { players, ball } = G;
  if (ball.owner && ball.owner.team === 'home') return ball.owner;
  return nearestTeammate(players, 'home', ball.x, ball.y);
}
