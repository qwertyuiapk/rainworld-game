import { Vector2, SlugcatType, LevelRoom, Item } from '../types';
import { solve2SegmentIK, solveFABRIK, raycastTileMap } from '../engine/physics';

export interface SlugcatStats {
  type: SlugcatType;
  name: string;
  color: string;
  eyeColor: string;
  tailColor: string;
  speed: number;
  jumpForce: number;
  weight: number;
  maxFood: number;
  saveFood: number;
  spearDamage: number;
  canDualWield: boolean;
  agilityMult: number;
  description: string;
}

export const SLUGCAT_CONFIGS: Record<SlugcatType, SlugcatStats> = {
  monk: {
    type: 'monk',
    name: 'The Monk',
    color: '#f3e5ab', // Soft yellow
    eyeColor: '#2c2c2c',
    tailColor: '#e0c970',
    speed: 4.8,
    jumpForce: 10.5,
    weight: 0.85,
    maxFood: 5,
    saveFood: 3,
    spearDamage: 0.7,
    canDualWield: false,
    agilityMult: 1.1,
    description: 'Easy mode. Agile, light-footed, and peaceful. Requires less food to hibernate and encounters less hostile predators.',
  },
  survivor: {
    type: 'survivor',
    name: 'The Survivor',
    color: '#ffffff', // Pure white
    eyeColor: '#1a1a1a',
    tailColor: '#dcdcdc',
    speed: 5.2,
    jumpForce: 11.2,
    weight: 1.0,
    maxFood: 7,
    saveFood: 4,
    spearDamage: 1.0,
    canDualWield: false,
    agilityMult: 1.0,
    description: 'Medium mode. Balanced survival experience. A nimble creature navigating an unforgiving ecosystem.',
  },
  hunter: {
    type: 'hunter',
    name: 'The Hunter',
    color: '#e74c3c', // Carnivorous crimson red
    eyeColor: '#151515',
    tailColor: '#922b21',
    speed: 6.0,
    jumpForce: 12.0,
    weight: 1.25,
    maxFood: 9,
    saveFood: 6,
    spearDamage: 1.8,
    canDualWield: true,
    agilityMult: 1.25,
    description: 'Hard mode. Strong, predatory, and fierce. Can hold spears on back, deal high combat damage, and consume lizard meat.',
  },
  rivulet: {
    type: 'rivulet',
    name: 'The Rivulet',
    color: '#3498db', // Electric aquatic cyan
    eyeColor: '#0e2f44',
    tailColor: '#1b4f72',
    speed: 7.2,
    jumpForce: 14.0,
    weight: 0.75,
    maxFood: 6,
    saveFood: 4,
    spearDamage: 0.9,
    canDualWield: false,
    agilityMult: 1.6,
    description: 'Hyper-agile aquatic specialist. Rapid speed, massive jumps, and unlimited underwater breathing.',
  },
};

export class Slugcat {
  type: SlugcatType;
  stats: SlugcatStats;

  // Root Position & Physics
  pos: Vector2;
  vel: Vector2 = { x: 0, y: 0 };
  facing: 1 | -1 = 1; // 1 = Right, -1 = Left
  isGrounded: boolean = false;
  isOnPole: boolean = false;
  isSwimming: boolean = false;
  isCrawling: boolean = false;
  isPouncing: boolean = false;
  pounceCharge: number = 0; // 0 to 1
  isDead: boolean = false;
  health: number = 100;

  // Procedural IK Skeletal Nodes
  head: Vector2;
  chest: Vector2;
  hips: Vector2;
  tailChain: Vector2[]; // 5-segment tail

  // Limbs Target Points (Foot & Hand IK target positions)
  leftHand: Vector2;
  rightHand: Vector2;
  leftFoot: Vector2;
  rightFoot: Vector2;

  // Actual step target positions (smoothing step placement)
  leftFootTarget: Vector2;
  rightFootTarget: Vector2;
  stepCycle: number = 0;

  // Inventory / Hands
  leftHandItem: Item | null = null;
  rightHandItem: Item | null = null;
  backItem: Item | null = null; // Hunter spear back mount

  // Breathing / Animation phase
  breathPhase: number = 0;

  constructor(x: number, y: number, type: SlugcatType = 'survivor') {
    this.type = type;
    this.stats = SLUGCAT_CONFIGS[type];
    this.pos = { x, y };

    this.head = { x, y: y - 24 };
    this.chest = { x, y: y - 12 };
    this.hips = { x, y };

    // Initialize 5 tail nodes extending backward
    this.tailChain = [
      { x, y: y + 8 },
      { x, y: y + 16 },
      { x, y: y + 24 },
      { x, y: y + 32 },
      { x, y: y + 40 },
    ];

    this.leftHand = { x: x - 10, y: y - 10 };
    this.rightHand = { x: x + 10, y: y - 10 };
    this.leftFoot = { x: x - 8, y: y + 10 };
    this.rightFoot = { x: x + 8, y: y + 10 };

    this.leftFootTarget = { ...this.leftFoot };
    this.rightFootTarget = { ...this.rightFoot };
  }

  update(
    inputs: { left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean; throw: boolean; pickup: boolean },
    room: LevelRoom,
    dt: number
  ) {
    if (this.isDead) {
      this.vel.y += 18 * dt; // Gravity when dead
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.solveIKRig(room);
      return;
    }

    this.breathPhase += dt * 4;

    // Check Water immersion
    const inWater = room.waterLevel !== undefined && this.pos.y + 10 > room.waterLevel;
    this.isSwimming = inWater;

    // Check Pole contact
    let nearPole: { x1: number; y1: number; x2: number; y2: number } | null = null;
    for (const pole of room.poles) {
      // Distance to line segment
      const dx = pole.x2 - pole.x1;
      const dy = pole.y2 - pole.y1;
      const len = Math.hypot(dx, dy) || 1;
      const u = Math.max(0, Math.min(1, ((this.pos.x - pole.x1) * dx + (this.pos.y - pole.y1) * dy) / (len * len)));
      const projX = pole.x1 + u * dx;
      const projY = pole.y1 + u * dy;
      const dist = Math.hypot(this.pos.x - projX, this.pos.y - projY);

      if (dist < 22) {
        nearPole = pole;
        break;
      }
    }

    // Pole grab toggle
    if (nearPole && (inputs.up || inputs.down || (this.isOnPole && !inputs.jump))) {
      this.isOnPole = true;
      this.pos.x += (nearPole.x1 - this.pos.x) * 0.2; // Snap towards pole line
    } else {
      this.isOnPole = false;
    }

    // Horizontal Movement Logic
    const moveAcc = this.stats.speed * (this.isSwimming ? 0.7 : this.isOnPole ? 0.95 : 1.0);
    if (inputs.left) {
      this.vel.x -= moveAcc * 1.8;
      this.facing = -1;
    }
    if (inputs.right) {
      this.vel.x += moveAcc * 1.8;
      this.facing = 1;
    }

    // Friction & Gravity
    if (this.isSwimming) {
      this.vel.x *= 0.85;
      this.vel.y *= 0.85;
      if (inputs.up) this.vel.y -= 3.5;
      if (inputs.down) this.vel.y += 3.5;
      this.vel.y += 0.8; // Buoyancy lift
    } else if (this.isOnPole) {
      this.vel.x *= 0.7;
      this.vel.y *= 0.7;
      if (inputs.up) this.vel.y = -this.stats.speed * 0.9;
      else if (inputs.down) this.vel.y = this.stats.speed * 0.9;
      else this.vel.y = 0;
    } else {
      this.vel.x *= this.isGrounded ? 0.78 : 0.92;
      this.vel.y += 24 * dt; // Normal Gravity
    }

    // Pounce / Crawl charge logic
    if (inputs.down && this.isGrounded && !this.isOnPole) {
      this.isCrawling = true;
      if (inputs.jump && this.pounceCharge < 1.0) {
        this.pounceCharge += dt * 2.2; // Charge super pounce jump
      }
    } else {
      if (this.pounceCharge > 0.4 && this.isGrounded) {
        // Execute super pounce
        this.vel.y = -this.stats.jumpForce * (1.2 + this.pounceCharge * 0.5);
        this.vel.x = this.facing * this.stats.speed * (2.2 + this.pounceCharge);
        this.isGrounded = false;
      }
      this.pounceCharge = 0;
      this.isCrawling = false;
    }

    // Normal Jump
    if (inputs.jump && (this.isGrounded || this.isOnPole) && this.pounceCharge === 0) {
      this.vel.y = -this.stats.jumpForce;
      if (this.isOnPole) {
        this.vel.x = this.facing * this.stats.speed * 1.5;
        this.isOnPole = false;
      }
      this.isGrounded = false;
    }

    // Apply Position Step
    this.pos.x += this.vel.x;
    this.pos.y += this.vel.y;

    // Tile Collision Resolution
    this.handleTileCollision(room);

    // Update Step Cycle for procedural walking legs
    if (this.isGrounded && Math.abs(this.vel.x) > 0.3) {
      this.stepCycle += Math.abs(this.vel.x) * 0.15;
    }

    // Procedural IK Rig solver
    this.solveIKRig(room);
  }

  handleTileCollision(room: LevelRoom) {
    const radius = 10;
    const tileSize = room.tileSize;

    // Check surrounding tiles
    const minGx = Math.max(0, Math.floor((this.pos.x - radius) / tileSize));
    const maxGx = Math.min(room.width - 1, Math.floor((this.pos.x + radius) / tileSize));
    const minGy = Math.max(0, Math.floor((this.pos.y - radius * 2) / tileSize));
    const maxGy = Math.min(room.height - 1, Math.floor((this.pos.y + radius) / tileSize));

    this.isGrounded = false;

    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (room.tiles[gy][gx] === 1) {
          // Solid tile
          const tileLeft = gx * tileSize;
          const tileRight = (gx + 1) * tileSize;
          const tileTop = gy * tileSize;
          const tileBottom = (gy + 1) * tileSize;

          // Closest point on AABB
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

            if (ny < -0.5) {
              this.isGrounded = true;
              this.vel.y = 0;
            } else if (ny > 0.5) {
              this.vel.y = Math.max(0, this.vel.y);
            }
            if (Math.abs(nx) > 0.5) {
              this.vel.x = 0;
            }
          }
        }
      }
    }
  }

  solveIKRig(room: LevelRoom) {
    const breathOffset = Math.sin(this.breathPhase) * 1.5;

    // Head, Chest, Hips Spine Chain
    const targetHips = { ...this.pos };
    const targetChest = {
      x: this.pos.x + this.vel.x * 1.2 + (this.isCrawling ? this.facing * 12 : 0),
      y: this.pos.y - (this.isCrawling ? 6 : 16) + breathOffset,
    };
    const targetHead = {
      x: targetChest.x + this.facing * (this.isCrawling ? 14 : 6) + this.vel.x * 0.8,
      y: targetChest.y - (this.isCrawling ? 4 : 12) + breathOffset * 0.5,
    };

    // Smooth lerp spine joints
    this.hips.x += (targetHips.x - this.hips.x) * 0.4;
    this.hips.y += (targetHips.y - this.hips.y) * 0.4;

    this.chest.x += (targetChest.x - this.chest.x) * 0.35;
    this.chest.y += (targetChest.y - this.chest.y) * 0.35;

    this.head.x += (targetHead.x - this.head.x) * 0.3;
    this.head.y += (targetHead.y - this.head.y) * 0.3;

    // Tail FABRIK physics solver
    const segmentLengths = [10, 9, 8, 7, 6];
    const tailOrigin = { x: this.hips.x - this.facing * 4, y: this.hips.y + 4 };

    // Dynamic tail target trailing behind movement
    const tailTarget = {
      x: tailOrigin.x - this.facing * 35 - this.vel.x * 3,
      y: tailOrigin.y + (this.isGrounded ? 8 : 20) - this.vel.y * 2 + Math.cos(this.breathPhase) * 3,
    };

    this.tailChain = solveFABRIK(this.tailChain, segmentLengths, tailTarget, tailOrigin, 3);

    // Procedural Feet Stepping
    const footDistance = 12;
    const leftStepOffset = Math.sin(this.stepCycle) * footDistance;
    const rightStepOffset = Math.sin(this.stepCycle + Math.PI) * footDistance;

    const baseFootY = this.hips.y + (this.isCrawling ? 4 : 10);

    // Raycast down for foot plant targets
    const leftRay = raycastTileMap(
      { x: this.hips.x - 6 + leftStepOffset, y: baseFootY - 10 },
      { x: 0, y: 1 },
      20,
      room.tiles,
      room.tileSize
    );
    const rightRay = raycastTileMap(
      { x: this.hips.x + 6 + rightStepOffset, y: baseFootY - 10 },
      { x: 0, y: 1 },
      20,
      room.tiles,
      room.tileSize
    );

    this.leftFootTarget = leftRay.hit ? leftRay.point : { x: this.hips.x - 6 + leftStepOffset, y: baseFootY };
    this.rightFootTarget = rightRay.hit ? rightRay.point : { x: this.hips.x + 6 + rightStepOffset, y: baseFootY };

    this.leftFoot.x += (this.leftFootTarget.x - this.leftFoot.x) * 0.4;
    this.leftFoot.y += (this.leftFootTarget.y - this.leftFoot.y) * 0.4;

    this.rightFoot.x += (this.rightFootTarget.x - this.rightFoot.x) * 0.4;
    this.rightFoot.y += (this.rightFootTarget.y - this.rightFoot.y) * 0.4;

    // Procedural Hands (holding items / reaching towards walls or poles)
    if (this.isOnPole) {
      this.leftHand = { x: this.chest.x - 6, y: this.chest.y - 12 };
      this.rightHand = { x: this.chest.x + 6, y: this.chest.y - 12 };
    } else {
      this.leftHand = {
        x: this.chest.x + (this.facing === -1 ? -12 : -4) + (this.leftHandItem ? -4 : 0),
        y: this.chest.y + 4 + (this.leftHandItem ? -6 : 0),
      };
      this.rightHand = {
        x: this.chest.x + (this.facing === 1 ? 12 : 4) + (this.rightHandItem ? 4 : 0),
        y: this.chest.y + 4 + (this.rightHandItem ? -6 : 0),
      };
    }
  }

  draw(ctx: CanvasRenderingContext2D, debugIK: boolean = false) {
    ctx.save();

    // Color definitions
    const bodyColor = this.stats.color;
    const tailColor = this.stats.tailColor;

    // Draw Tail (Polygonal strip smoothly tapering)
    ctx.fillStyle = tailColor;
    ctx.beginPath();
    ctx.moveTo(this.hips.x, this.hips.y);

    for (let i = 0; i < this.tailChain.length; i++) {
      const node = this.tailChain[i];
      const radius = Math.max(1.5, 7 - i * 1.2);
      ctx.lineTo(node.x, node.y);
    }
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tailColor;
    ctx.stroke();

    // Draw Hips Body Blob
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(this.hips.x, this.hips.y, 9, 0, Math.PI * 2);
    ctx.fill();

    // Draw Chest Body Blob
    ctx.beginPath();
    ctx.arc(this.chest.x, this.chest.y, 10, 0, Math.PI * 2);
    ctx.fill();

    // Connect Chest & Hips torso
    ctx.beginPath();
    ctx.moveTo(this.hips.x - 8, this.hips.y);
    ctx.lineTo(this.chest.x - 9, this.chest.y);
    ctx.lineTo(this.chest.x + 9, this.chest.y);
    ctx.lineTo(this.hips.x + 8, this.hips.y);
    ctx.closePath();
    ctx.fill();

    // Draw Head Blob
    ctx.beginPath();
    ctx.arc(this.head.x, this.head.y, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Draw Eyes (Two dark dots)
    ctx.fillStyle = this.stats.eyeColor;
    const eyeOffsetX = this.facing * 3;
    ctx.beginPath();
    ctx.arc(this.head.x + eyeOffsetX - 2, this.head.y - 1, 1.8, 0, Math.PI * 2);
    ctx.arc(this.head.x + eyeOffsetX + 2, this.head.y - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Draw 2-Segment IK Limbs (Feet & Hands)
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';

    // Left Foot
    const leftKnee = solve2SegmentIK(this.hips, this.leftFoot, 8, 8, this.facing === 1).joint;
    ctx.beginPath();
    ctx.moveTo(this.hips.x - 3, this.hips.y);
    ctx.lineTo(leftKnee.x, leftKnee.y);
    ctx.lineTo(this.leftFoot.x, this.leftFoot.y);
    ctx.stroke();

    // Right Foot
    const rightKnee = solve2SegmentIK(this.hips, this.rightFoot, 8, 8, this.facing === 1).joint;
    ctx.beginPath();
    ctx.moveTo(this.hips.x + 3, this.hips.y);
    ctx.lineTo(rightKnee.x, rightKnee.y);
    ctx.lineTo(this.rightFoot.x, this.rightFoot.y);
    ctx.stroke();

    // Left Hand
    const leftElbow = solve2SegmentIK(this.chest, this.leftHand, 7, 7, false).joint;
    ctx.beginPath();
    ctx.moveTo(this.chest.x - 4, this.chest.y);
    ctx.lineTo(leftElbow.x, leftElbow.y);
    ctx.lineTo(this.leftHand.x, this.leftHand.y);
    ctx.stroke();

    // Right Hand
    const rightElbow = solve2SegmentIK(this.chest, this.rightHand, 7, 7, true).joint;
    ctx.beginPath();
    ctx.moveTo(this.chest.x + 4, this.chest.y);
    ctx.lineTo(rightElbow.x, rightElbow.y);
    ctx.lineTo(this.rightHand.x, this.rightHand.y);
    ctx.stroke();

    // Debug IK overlay line visualizer
    if (debugIK) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#00ff88';

      // Spine bones
      ctx.beginPath();
      ctx.moveTo(this.head.x, this.head.y);
      ctx.lineTo(this.chest.x, this.chest.y);
      ctx.lineTo(this.hips.x, this.hips.y);
      ctx.stroke();

      // Tail bones
      ctx.strokeStyle = '#ff0055';
      ctx.beginPath();
      ctx.moveTo(this.hips.x, this.hips.y);
      for (const t of this.tailChain) {
        ctx.lineTo(t.x, t.y);
      }
      ctx.stroke();

      // Joint nodes
      ctx.fillStyle = '#ffff00';
      for (const pt of [this.head, this.chest, this.hips, ...this.tailChain, this.leftFoot, this.rightFoot, this.leftHand, this.rightHand]) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}
