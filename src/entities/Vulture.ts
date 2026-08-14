import { Vector2, LevelRoom } from '../types';
import { solve2SegmentIK, solveFABRIK, raycastTileMap } from '../engine/physics';

export class Vulture {
  id: string;
  pos: Vector2;
  vel: Vector2 = { x: 0, y: 0 };
  facing: 1 | -1 = 1;
  scale: number = 1.4;

  health: number = 180;
  maxHealth: number = 180;
  isDead: boolean = false;
  isStunned: boolean = false;
  stunTimer: number = 0;
  hasMask: boolean = true;
  maskHealth: number = 60;

  // Flight & Stamina Mechanics (Medium Difficulty)
  stamina: number = 100;
  maxStamina: number = 100;
  isFlying: boolean = true;
  isPerched: boolean = false;
  wingFlapPhase: number = 0;
  wingFlapSpeed: number = 6;
  liftForce: number = 0;

  // Harpoon Beak Attack
  beakSnapActive: boolean = false;
  beakSnapProgress: number = 0; // 0 to 1
  beakTarget: Vector2 = { x: 0, y: 0 };
  heldPrey: { id: string; type: string; pos: Vector2 } | null = null;

  // Procedural Skeletal IK Nodes
  head: Vector2;
  neckNodes: Vector2[];
  body: Vector2;
  tail: Vector2;

  // Wings (3 joints each: Shoulder -> Elbow -> Wrist -> Feathers)
  leftWingJoints: Vector2[] = [];
  rightWingJoints: Vector2[] = [];

  constructor(id: string, x: number, y: number) {
    this.id = id;
    this.pos = { x, y };

    this.body = { x, y };
    this.tail = { x, y: y + 25 };

    // Build 5-segment neck leading to Head
    this.neckNodes = [];
    for (let i = 0; i < 5; i++) {
      this.neckNodes.push({ x, y: y - 10 - i * 8 });
    }
    this.head = { ...this.neckNodes[this.neckNodes.length - 1] };

    // Wing initial joint positions
    this.leftWingJoints = [
      { x: x - 10, y },
      { x: x - 40, y: y - 20 },
      { x: x - 80, y: y + 10 },
    ];
    this.rightWingJoints = [
      { x: x + 10, y },
      { x: x + 40, y: y - 20 },
      { x: x + 80, y: y + 10 },
    ];
  }

  update(
    inputs: { left: boolean; right: boolean; up: boolean; down: boolean; flap: boolean; attack: boolean; target?: Vector2 },
    room: LevelRoom,
    dt: number
  ) {
    if (this.isDead) {
      this.vel.y += 20 * dt;
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.solveIKRig(room);
      return;
    }

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.vel.x *= 0.9;
      this.vel.y += 18 * dt;
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.solveIKRig(room);
      return;
    }

    // Wing flap animation cycle & Stamina Management
    this.wingFlapPhase += dt * this.wingFlapSpeed;

    // Flapping consumes stamina; gliding recovers it
    if (inputs.flap && this.stamina > 5) {
      this.stamina = Math.max(0, this.stamina - dt * 25);
      this.vel.y -= 5.0 * dt * 60; // Heavy lift thrust
      this.wingFlapSpeed = 8;
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 18);
      this.wingFlapSpeed = 3;
      this.vel.y += 3.5 * dt; // Slow majestic gravity glide
    }

    if (inputs.left) {
      this.vel.x -= 3.5 * dt * 60;
      this.facing = -1;
    }
    if (inputs.right) {
      this.vel.x += 3.5 * dt * 60;
      this.facing = 1;
    }
    if (inputs.up) {
      this.vel.y -= 3.5 * dt * 60;
    }
    if (inputs.down) {
      this.vel.y += 4.5 * dt * 60;
    }

    // Velocity Damping / Smooth Drag
    this.vel.x *= 0.88;
    this.vel.y *= 0.88;

    this.pos.x += this.vel.x;
    this.pos.y += this.vel.y;

    // Tile Collision (Vultures glide off solid walls)
    this.handleTileCollision(room);

    // Beak Harpoon Attack
    if (inputs.attack && !this.beakSnapActive) {
      this.beakSnapActive = true;
      this.beakSnapProgress = 0;
      this.beakTarget = inputs.target ? { ...inputs.target } : { x: this.pos.x + this.facing * 120, y: this.pos.y + 60 };
    }

    if (this.beakSnapActive) {
      this.beakSnapProgress += dt * 1.6; // Telegraphed harpoon extension
      if (this.beakSnapProgress >= 1.0) {
        this.beakSnapActive = false;
      }
    }

    // Solve Skeletal IK
    this.solveIKRig(room);
  }

  handleTileCollision(room: LevelRoom) {
    const radius = 24 * this.scale;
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
            this.vel.x *= 0.5;
            this.vel.y *= 0.5;
          }
        }
      }
    }
  }

  solveIKRig(room: LevelRoom) {
    this.body = { ...this.pos };
    this.tail = { x: this.pos.x - this.facing * 30, y: this.pos.y + 15 };

    // Beak position
    let targetHeadPos = {
      x: this.body.x + this.facing * 45 + this.vel.x * 2,
      y: this.body.y - 15 + this.vel.y * 2,
    };

    if (this.beakSnapActive) {
      const snapFactor = Math.sin(this.beakSnapProgress * Math.PI);
      targetHeadPos = {
        x: this.body.x + (this.beakTarget.x - this.body.x) * snapFactor,
        y: this.body.y + (this.beakTarget.y - this.body.y) * snapFactor,
      };
    }

    // Solve neck FABRIK
    this.neckNodes = solveFABRIK(this.neckNodes, [8, 8, 8, 8], targetHeadPos, this.body, 3);
    this.head = { ...this.neckNodes[this.neckNodes.length - 1] };

    // Procedural Wings IK
    const flapOffset = Math.sin(this.wingFlapPhase) * 45;
    const s = this.scale;

    // Left Wing
    const leftElbowTarget = { x: this.body.x - 50 * s, y: this.body.y - 30 * s + flapOffset };
    const leftTipTarget = { x: this.body.x - 90 * s, y: this.body.y + 10 * s + flapOffset * 1.2 };
    this.leftWingJoints[0] = { x: this.body.x - 12 * s, y: this.body.y - 5 * s };
    this.leftWingJoints[1] = leftElbowTarget;
    this.leftWingJoints[2] = leftTipTarget;

    // Right Wing
    const rightElbowTarget = { x: this.body.x + 50 * s, y: this.body.y - 30 * s + flapOffset };
    const rightTipTarget = { x: this.body.x + 90 * s, y: this.body.y + 10 * s + flapOffset * 1.2 };
    this.rightWingJoints[0] = { x: this.body.x + 12 * s, y: this.body.y - 5 * s };
    this.rightWingJoints[1] = rightElbowTarget;
    this.rightWingJoints[2] = rightTipTarget;
  }

  takeDamage(amount: number, spearDir: Vector2) {
    if (this.hasMask) {
      this.maskHealth -= amount;
      if (this.maskHealth <= 0) {
        this.hasMask = false; // Mask drops off!
      }
    } else {
      this.health -= amount * 1.5;
    }
    this.stunTimer = 0.8;
    this.vel.x += spearDir.x * 4;
    this.vel.y += spearDir.y * 4;
    if (this.health <= 0) {
      this.isDead = true;
    }
  }

  draw(ctx: CanvasRenderingContext2D, debugIK: boolean = false) {
    ctx.save();

    const s = this.scale;

    // Draw Giant Feather Wings
    const drawWing = (joints: Vector2[], isLeft: boolean) => {
      ctx.fillStyle = '#2c3e50';
      ctx.strokeStyle = '#1a252f';
      ctx.lineWidth = 6 * s;

      ctx.beginPath();
      ctx.moveTo(joints[0].x, joints[0].y);
      ctx.lineTo(joints[1].x, joints[1].y);
      ctx.lineTo(joints[2].x, joints[2].y);
      ctx.stroke();

      // Wing Feathers Array
      for (let f = 0; f < 6; f++) {
        const t = f / 5;
        const fx = joints[1].x + (joints[2].x - joints[1].x) * t;
        const fy = joints[1].y + (joints[2].y - joints[1].y) * t;

        ctx.fillStyle = f % 2 === 0 ? '#34495e' : '#e74c3c';
        ctx.beginPath();
        ctx.ellipse(fx, fy + 15 * s, 4 * s, 18 * s, (isLeft ? -0.4 : 0.4) + t * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawWing(this.leftWingJoints, true);
    drawWing(this.rightWingJoints, false);

    // Body Mass
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.ellipse(this.body.x, this.body.y, 22 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neck
    ctx.strokeStyle = '#8e44ad';
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.moveTo(this.body.x, this.body.y);
    for (const node of this.neckNodes) {
      ctx.lineTo(node.x, node.y);
    }
    ctx.stroke();

    // Head
    ctx.fillStyle = '#9b59b6';
    ctx.beginPath();
    ctx.arc(this.head.x, this.head.y, 10 * s, 0, Math.PI * 2);
    ctx.fill();

    // Harpoon Beak
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.moveTo(this.head.x, this.head.y - 4 * s);
    ctx.lineTo(this.head.x + this.facing * 30 * s, this.head.y);
    ctx.lineTo(this.head.x, this.head.y + 4 * s);
    ctx.closePath();
    ctx.fill();

    // Chitin Vulture Mask
    if (this.hasMask) {
      ctx.fillStyle = '#ecf0f1';
      ctx.strokeStyle = '#2c3e50';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.ellipse(this.head.x, this.head.y - 2 * s, 12 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mask Eyes
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(this.head.x + this.facing * 4 * s, this.head.y - 2 * s, 3 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    if (debugIK) {
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.body.x, this.body.y);
      for (const n of this.neckNodes) ctx.lineTo(n.x, n.y);
      ctx.stroke();
    }

    ctx.restore();
  }
}
