// crowd.js — the stands: two banks of supporters who watch the ball, murmur
// when it nears a goal, and leap to their feet when it crosses the line.
// One job: make the stadium feel alive.

const CROWD_COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#ffffff', '#c77dff', '#ffbe0b'];

export class Crowd {
  constructor() {
    this.excitement = 0; // 0 calm .. 1 erupting after a goal
    this.dots = [];
    // Two stands: above the pitch and below it.
    for (const zone of [
      { y0: 22, y1: 96 },
      { y0: 706, y1: 782 },
    ]) {
      for (let x = 34; x < 1246; x += 15) {
        for (let y = zone.y0; y < zone.y1; y += 15) {
          if (Math.random() < 0.14) continue; // gaps: aisles and empty seats
          this.dots.push({
            x: x + (Math.random() * 8 - 4),
            y: y + (Math.random() * 6 - 3),
            color: CROWD_COLORS[Math.floor(Math.random() * CROWD_COLORS.length)],
            phase: Math.random() * Math.PI * 2,
            speed: 1.5 + Math.random() * 2,
          });
        }
      }
    }
  }

  /** A goal sends the stands wild; a near miss makes them gasp. */
  erupt() {
    this.excitement = 1;
  }

  gasp() {
    this.excitement = Math.max(this.excitement, 0.45);
  }

  update(dt) {
    this.excitement = Math.max(0, this.excitement - dt * 0.22);
  }

  draw(ctx, ball, time) {
    for (const d of this.dots) {
      // Dots near the ball's x track the play; everyone jumps on a goal.
      const nearBall = Math.abs(d.x - ball.x) < 120 ? 1 : 0;
      const jump = this.excitement * (6 + Math.sin(time * d.speed * 4 + d.phase) * 5);
      const sway = nearBall * Math.sin(time * 2 + d.phase) * 1.5;
      ctx.fillStyle = d.color;
      ctx.globalAlpha = 0.75 + this.excitement * 0.25;
      ctx.beginPath();
      ctx.arc(d.x + sway, d.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Stand boards.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(28, 96, 1224, 6);
    ctx.fillRect(28, 698, 1224, 6);
  }
}
