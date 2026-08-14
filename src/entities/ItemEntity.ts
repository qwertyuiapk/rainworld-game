import { Vector2, ItemType, LevelRoom } from '../types';

export class ItemEntity {
  id: string;
  type: ItemType;
  pos: Vector2;
  vel: Vector2 = { x: 0, y: 0 };
  angle: number = 0;
  angularVel: number = 0;
  stuckInWall: boolean = false;
  stuckNormal: Vector2 = { x: 0, y: -1 };
  heldByPlayer: boolean = false;
  foodValue: number = 1;

  constructor(id: string, type: ItemType, x: number, y: number) {
    this.id = id;
    this.type = type;
    this.pos = { x, y };
    this.foodValue = type === 'fruit' || type === 'batfly_dead' ? 1 : 0;
  }

  throw(from: Vector2, dir: Vector2, force: number = 18) {
    this.heldByPlayer = false;
    this.stuckInWall = false;
    this.pos = { ...from };
    this.vel = { x: dir.x * force, y: dir.y * force };
    this.angle = Math.atan2(dir.y, dir.x);
    this.angularVel = this.type === 'rock' ? (Math.random() - 0.5) * 0.4 : 0;
  }

  update(room: LevelRoom, dt: number) {
    if (this.heldByPlayer || this.stuckInWall) return;

    // Gravity
    this.vel.y += (this.type === 'spear' ? 12 : 22) * dt;

    this.pos.x += this.vel.x;
    this.pos.y += this.vel.y;

    if (this.type === 'rock') {
      this.angle += this.angularVel;
    } else if (this.type === 'spear' && Math.hypot(this.vel.x, this.vel.y) > 2) {
      this.angle = Math.atan2(this.vel.y, this.vel.x);
    }

    // Tile Collision
    const tileSize = room.tileSize;
    const gx = Math.floor(this.pos.x / tileSize);
    const gy = Math.floor(this.pos.y / tileSize);

    if (gy >= 0 && gy < room.height && gx >= 0 && gx < room.width) {
      if (room.tiles[gy][gx] === 1) {
        if (this.type === 'spear' && Math.hypot(this.vel.x, this.vel.y) > 8) {
          // Spear pins into wall!
          this.stuckInWall = true;
          this.vel = { x: 0, y: 0 };

          // Add temporary climbable pole segment to level room
          room.poles.push({
            x1: this.pos.x - 14,
            y1: this.pos.y,
            x2: this.pos.x + 14,
            y2: this.pos.y,
          });
        } else {
          // Bounce off wall
          this.vel.x *= -0.5;
          this.vel.y *= -0.4;
          this.angularVel *= 0.5;
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.heldByPlayer) return;

    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(this.angle);

    if (this.type === 'spear') {
      // Shaft
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();

      // Sharp iron tip
      ctx.fillStyle = '#b0bec5';
      ctx.beginPath();
      ctx.moveTo(16, -3);
      ctx.lineTo(24, 0);
      ctx.lineTo(16, 3);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'rock') {
      ctx.fillStyle = '#78909c';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'fruit') {
      // Blue Fruit
      ctx.fillStyle = '#0288d1';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.arc(-2, -2, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'batfly_dead') {
      ctx.fillStyle = '#37474f';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
