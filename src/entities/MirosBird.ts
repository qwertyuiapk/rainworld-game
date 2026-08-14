import { Vector2, LevelRoom } from '../types';
import { solve2SegmentIK, raycastTileMap } from '../engine/physics';

export class MirosBird {
  id: string;
  pos: Vector2;
  vel: Vector2 = { x: 0, y: 0 };
  facing: 1 | -1 = 1;
  scale: number = 1.3;

  health: number = 150;
  maxHealth: number = 150;
  isDead: boolean = false;
  isStunned: boolean = false;
  stunTimer: number = 0;

  // Overheating Biology Mechanic (Hard Difficulty)
  heatMeter: number = 0; // 0 to 100%
  maxHeat: number = 100;
  isOverheated: boolean = false;
  overheatTimer: number = 0;

  // Scissor Beak state
  scissorOpen: number = 0; // 0 to 1
  isScissoring: boolean = false;

  // Legs & Step IK
  leftFoot: Vector2;
  rightFoot: Vector2;
  leftFootTarget: Vector2;
  rightFootTarget: Vector2;
  stepCycle: number = 0;

  head: Vector2;
  neck: Vector2;

  constructor(id: string, x: number, y: number) {
    this.id = id;
    this.pos = { x, y };

    this.head = { x: x + 25, y: y - 25 };
    this.neck = { x: x + 10, y: y - 10 };

    this.leftFoot = { x: x - 15, y: y + 25 };
    this.rightFoot = { x: x + 15, y: y + 25 };
    this.leftFootTarget = { ...this.leftFoot };
    this.rightFootTarget = { ...this.rightFoot };
  }

  update(
    inputs: { left: boolean; right: boolean; up: boolean; down: boolean; sprint: boolean; attack: boolean },
    room: LevelRoom,
    dt: number
  ) {
    if (this.isDead) {
      this.vel.y += 20 * dt;
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.solveIK(room);
      return;
    }

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.vel.x *= 0.85;
      this.vel.y += 20 * dt;
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.solveIK(room);
      return;
    }

    // Overheat Recovery State
    if (this.isOverheated) {
      this.overheatTimer -= dt;
      this.heatMeter = Math.max(0, (this.overheatTimer / 3.5) * 100);

      if (this.overheatTimer <= 0) {
        this.isOverheated = false;
      }

      // Sluggish movement during overheat venting
      this.vel.x *= 0.7;
      this.vel.y += 24 * dt;
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.handleTileCollision(room);
      this.solveIK(room);
      return;
    }

    // Heat Generation from Sprinting and Scissoring
    if (inputs.sprint && (inputs.left || inputs.right)) {
      this.heatMeter = Math.min(this.maxHeat, this.heatMeter + dt * 28);
    } else {
      this.heatMeter = Math.max(0, this.heatMeter - dt * 15);
    }

    if (this.heatMeter >= this.maxHeat) {
      this.isOverheated = true;
      this.overheatTimer = 3.5; // Vent heat for 3.5s
    }

    const baseSpeed = inputs.sprint ? 4.2 : 2.5;

    if (inputs.left) {
      this.vel.x -= baseSpeed * 0.4 * dt * 60;
      this.facing = -1;
    }
    if (inputs.right) {
      this.vel.x += baseSpeed * 0.4 * dt * 60;
      this.facing = 1;
    }

    if (inputs.up && Math.abs(this.vel.y) < 2) {
      this.vel.y = -8.5; // Controlled jump
    }

    // Scissor Attack
    if (inputs.attack && !this.isOverheated) {
      this.isScissoring = true;
      this.scissorOpen = 1.0;
      this.heatMeter = Math.min(this.maxHeat, this.heatMeter + dt * 18);
    } else {
      this.scissorOpen = Math.max(0, this.scissorOpen - dt * 2.5);
      if (this.scissorOpen === 0) this.isScissoring = false;
    }

    // Heavy friction & velocity clamping (prevents zooming through windows/geometry)
    this.vel.x *= 0.78;
    this.vel.x = Math.max(-8, Math.min(8, this.vel.x));
    this.vel.y = Math.max(-10, Math.min(12, this.vel.y));

    this.vel.y += 20 * dt; // Gravity

    this.pos.x += this.vel.x;
    this.pos.y += this.vel.y;

    this.handleTileCollision(room);

    if (Math.abs(this.vel.x) > 0.4) {
      this.stepCycle += Math.abs(this.vel.x) * 0.18;
    }

    this.solveIK(room);
  }

  handleTileCollision(room: LevelRoom) {
    const radius = 16 * this.scale;
    const tileSize = room.tileSize;

    const minGx = Math.max(0, Math.floor((this.pos.x - radius) / tileSize));
    const maxGx = Math.min(room.width - 1, Math.floor((this.pos.x + radius) / tileSize));
    const minGy = Math.max(0, Math.floor((this.pos.y - radius) / tileSize));
    const maxGy = Math.min(room.height - 1, Math.floor((this.pos.y + radius) / tileSize));

    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (room.tiles[gy][gx] === 1) {
          const tileLeft = gx * tileSize;
          const tileRight = (gx + 1) * tileSize;
          const tileTop = gy * tileSize;
          const tileBottom = (gy + 1) * tileSize;

          const closestX = Math.max(tileLeft, Math.min(this.pos.x, tileRight));
          const closestY = Math.max(tileTop, Math.min(this.pos.y, tileBottom));

          const dx = this.pos.x - closestX;
          const dy = this.pos.y - closestY;
          const dist = Math.hypot(dx, dy);

          if (dist < radius) {
            const overlap = radius - dist;
            let nx = dx / (dist || 1);
            let ny = dy / (dist || 1);

            if (dist === 0) {
              nx = 0;
              ny = -1;
            }

            this.pos.x += nx * overlap;
            this.pos.y += ny * overlap;

            if (ny < -0.5) this.vel.y = 0;
          }
        }
      }
    }
  }

  solveIK(room: LevelRoom) {
    const s = this.scale;

    this.neck = { x: this.pos.x + this.facing * 12 * s, y: this.pos.y - 18 * s };
    this.head = { x: this.neck.x + this.facing * 20 * s, y: this.neck.y - 10 * s };

    // Procedural Stepping 2 Legs
    const stepDist = 18 * s;
    const leftOffset = Math.sin(this.stepCycle) * stepDist;
    const rightOffset = Math.sin(this.stepCycle + Math.PI) * stepDist;

    const leftRay = raycastTileMap(
      { x: this.pos.x - 8 * s + leftOffset, y: this.pos.y },
      { x: 0, y: 1 },
      35,
      room.tiles,
      room.tileSize
    );
    const rightRay = raycastTileMap(
      { x: this.pos.x + 8 * s + rightOffset, y: this.pos.y },
      { x: 0, y: 1 },
      35,
      room.tiles,
      room.tileSize
    );

    this.leftFootTarget = leftRay.hit ? leftRay.point : { x: this.pos.x - 8 * s + leftOffset, y: this.pos.y + 25 * s };
    this.rightFootTarget = rightRay.hit ? rightRay.point : { x: this.pos.x + 8 * s + rightOffset, y: this.pos.y + 25 * s };

    this.leftFoot.x += (this.leftFootTarget.x - this.leftFoot.x) * 0.4;
    this.leftFoot.y += (this.leftFootTarget.y - this.leftFoot.y) * 0.4;

    this.rightFoot.x += (this.rightFootTarget.x - this.rightFoot.x) * 0.4;
    this.rightFoot.y += (this.rightFootTarget.y - this.rightFoot.y) * 0.4;
  }

  takeDamage(amount: number, spearDir: Vector2) {
    this.health -= amount;
    this.stunTimer = 0.8;
    this.vel.x += spearDir.x * 5;
    this.vel.y += spearDir.y * 5;
    if (this.health <= 0) {
      this.isDead = true;
    }
  }

  draw(ctx: CanvasRenderingContext2D, debugIK: boolean = false) {
    ctx.save();

    const s = this.scale;

    // Heat Glow & Steam Venting Particles
    if (this.heatMeter > 30) {
      const heatRatio = this.heatMeter / this.maxHeat;
      ctx.fillStyle = `rgba(231, 76, 60, ${heatRatio * 0.4})`;
      ctx.beginPath();
      ctx.arc(this.pos.x, this.pos.y, (22 + heatRatio * 8) * s, 0, Math.PI * 2);
      ctx.fill();

      // Venting Steam Cloud Particles
      if (this.isOverheated || Math.random() < heatRatio * 0.5) {
        ctx.fillStyle = 'rgba(236, 240, 241, 0.7)';
        for (let st = 0; st < 3; st++) {
          const sx = this.pos.x + (Math.random() - 0.5) * 30 * s;
          const sy = this.pos.y - 10 * s - Math.random() * 25 * s;
          ctx.beginPath();
          ctx.arc(sx, sy, (3 + Math.random() * 5) * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Metallic Body
    ctx.fillStyle = this.isOverheated ? '#e74c3c' : '#2c3e50';
    ctx.beginPath();
    ctx.ellipse(this.pos.x, this.pos.y, 18 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neck
    ctx.strokeStyle = '#7f8c8d';
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(this.pos.x, this.pos.y);
    ctx.lineTo(this.neck.x, this.neck.y);
    ctx.lineTo(this.head.x, this.head.y);
    ctx.stroke();

    // Metallic Scissor Beak
    ctx.fillStyle = '#e74c3c';
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 2;

    const openAngle = this.scissorOpen * 0.4;

    // Top Jaw
    ctx.beginPath();
    ctx.moveTo(this.head.x, this.head.y - 3 * s);
    ctx.lineTo(this.head.x + Math.cos(-openAngle) * this.facing * 25 * s, this.head.y - Math.sin(-openAngle) * 25 * s);
    ctx.lineTo(this.head.x, this.head.y);
    ctx.fill();
    ctx.stroke();

    // Bottom Jaw
    ctx.beginPath();
    ctx.moveTo(this.head.x, this.head.y);
    ctx.lineTo(this.head.x + Math.cos(openAngle) * this.facing * 25 * s, this.head.y + Math.sin(openAngle) * 25 * s);
    ctx.lineTo(this.head.x, this.head.y + 3 * s);
    ctx.fill();
    ctx.stroke();

    // Glowing Eye
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(this.head.x + this.facing * 2 * s, this.head.y - 2 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();

    // Cyber Legs IK
    ctx.strokeStyle = '#34495e';
    ctx.lineWidth = 5 * s;
    ctx.lineCap = 'round';

    const leftKnee = solve2SegmentIK(this.pos, this.leftFoot, 18 * s, 18 * s, false).joint;
    ctx.beginPath();
    ctx.moveTo(this.pos.x - 4 * s, this.pos.y);
    ctx.lineTo(leftKnee.x, leftKnee.y);
    ctx.lineTo(this.leftFoot.x, this.leftFoot.y);
    ctx.stroke();

    const rightKnee = solve2SegmentIK(this.pos, this.rightFoot, 18 * s, 18 * s, true).joint;
    ctx.beginPath();
    ctx.moveTo(this.pos.x + 4 * s, this.pos.y);
    ctx.lineTo(rightKnee.x, rightKnee.y);
    ctx.lineTo(this.rightFoot.x, this.rightFoot.y);
    ctx.stroke();

    ctx.restore();
  }
}
