// match.js — the match itself: the clock, the score, the halves, the
// whistle and the restart. One job: know what stage the game is in.

import { TEAMS } from './players.js';

export const HALF_SECONDS = 90; // each half lasts 90 real seconds: 45 game-minutes
export const MATCH_SECONDS = HALF_SECONDS * 2;

/** A full game-minute ticks every two real seconds: 90 minutes in 3 minutes. */
export function gameClock(elapsedSeconds) {
  const totalMinutes = Math.floor((elapsedSeconds / MATCH_SECONDS) * 90);
  const mm = String(Math.min(90, totalMinutes)).padStart(2, '0');
  const ss = String(Math.floor((elapsedSeconds % 2) * 30)).padStart(2, '0');
  return `${mm}:${ss}`;
}

export class Match {
  constructor() {
    this.phase = 'title'; // title | play | goal | halftime | fulltime
    this.elapsed = 0; // real seconds of football played
    this.score = { home: 0, away: 0 };
    this.half = 1;
    this.phaseTimer = 0; // seconds spent in the current phase
    this.goalScorer = null; // 'home' | 'away' | null
    this.lastGoalText = '';
    this.paused = false;
    this.kickoffTeam = 'home';
  }

  get halfLabel() {
    return this.phase === 'fulltime' ? 'FT' : this.half === 1 ? '1st Half' : '2nd Half';
  }

  get clockText() {
    if (this.phase === 'fulltime') return '90:00';
    return gameClock(this.elapsed);
  }

  startMatch() {
    this.phase = 'play';
    this.elapsed = 0;
    this.score = { home: 0, away: 0 };
    this.half = 1;
    this.phaseTimer = 0;
    this.goalScorer = null;
    this.lastGoalText = '';
    this.paused = false;
    this.kickoffTeam = 'home';
  }

  /** Advance the clock; returns 'halftime' | 'fulltime' | null on a whistle. */
  update(dt) {
    if (this.phase !== 'play' || this.paused) return null;
    this.elapsed += dt;
    if (this.elapsed >= MATCH_SECONDS) {
      this.phase = 'fulltime';
      this.phaseTimer = 0;
      return 'fulltime';
    }
    if (this.half === 1 && this.elapsed >= HALF_SECONDS) {
      this.half = 2;
      this.phase = 'halftime';
      this.phaseTimer = 0;
      this.kickoffTeam = 'away';
      return 'halftime';
    }
    return null;
  }

  registerGoal(team, scorerName) {
    this.score[team] += 1;
    this.goalScorer = team;
    this.phase = 'goal';
    this.phaseTimer = 0;
    this.kickoffTeam = team === 'home' ? 'away' : 'home';
    this.lastGoalText = `GOAL! ${TEAMS[team].name} — ${scorerName} scores!`;
  }

  /** The goal celebration runs its course, then play resumes with a kickoff. */
  updatePhase(dt) {
    if (this.phase !== 'goal' && this.phase !== 'halftime') return null;
    this.phaseTimer += dt;
    const wait = this.phase === 'goal' ? 3.2 : 2.6;
    if (this.phaseTimer >= wait) {
      this.phase = 'play';
      this.phaseTimer = 0;
      return 'kickoff';
    }
    return null;
  }

  resultText() {
    const { home, away } = this.score;
    if (home > away) return `${TEAMS.home.name} win the Streetlight Cup!`;
    if (away > home) return `${TEAMS.away.name} win the Streetlight Cup!`;
    return 'All square — the Streetlight Cup is shared!';
  }
}
