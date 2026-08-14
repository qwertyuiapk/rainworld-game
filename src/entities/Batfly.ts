import { Vector2, LevelRoom } from '../types';

export class Batfly {
  id: string;
  pos: Vector2;
  vel: Vector2 = { x: 0, y: 0 };
  targetPos: Vector2;
  wingPhase: number = 0;
  isPerched: boolean = false;
  isDead: boolean = false;
  facing: 1 | -1 = 1;

  constructor(id: string, x: number, y: number) {
    this.id = id;
    this.pos = { x, y };
    this.targetPos = { x, y };
    this.wingPhase = Math.random() * Math.PI * 2;
  }

  update(playerPos: Vector2, room: LevelRoom, dt: number) {
    if (this.isDead) return;

    this.wingPhase += dt * 25; // Fast fluttering wing cycle

    const distToPlayer = Math.hypot(playerPos.x - this.pos.x, playerPos.y - this.pos.y);

    // Flee from player if close
    if (distToPlayer < 110) {
      this.isPerched = false;
      const fleeX = this.pos.x + (this.pos.x - playerPos.x) * 1.5;
      const fleeY = this.pos.y + (this.pos.y - playerPos.y) * 1.5;
      this.targetPos = { x: fleeX, y: fleeY };
    } else if (Math.random() < 0.02) {
      // Pick random nearby goal point
      this.targetPos = {
        x: this.pos.x + (Math.random() - 0.5) * 180,
        y: this.pos.y + (Math.random() - 0.5) * 120,
      };
    }

    // Accelerate toward target
    const dx = this.targetPos.x - this.pos.x;
    const dy = this.targetPos.y - this.pos.y;
    this.vel.x += (dx * 0.05 - this.vel.x) * 0.15;
    this.vel.y += (dy * 0.05 - this.vel.y) * 0.15;

    this.pos.x += this.vel.x;
    this.pos.y += this.vel.y;

    if (Math.abs(this.vel.x) > 0.2) {
      this.facing = this.vel.x > 0 ? 1 : -1;
    }

    // Keep inside bounds
    this.pos.x = Math.max(30, Math.min(room.width * room.tileSize - 30, this.pos.x));
    this.pos.y = Math.max(30, Math.min(room.height * room.tileSize - 30, this.pos.y));
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.isDead) return;

    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);

    // Body
    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.arc(this.facing * 2, -1, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Flapping Wings
    const wingY = Math.sin(this.wingPhase) * 6;
    ctx.fillStyle = '#636e72';

    // Left Wing
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(-8, wingY - 2);
    ctx.lineTo(-4, wingY + 3);
    ctx.closePath();
    ctx.fill();

    // Right Wing
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.lineTo(8, wingY - 2);
    ctx.lineTo(4, wingY + 3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
