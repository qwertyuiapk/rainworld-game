import { Vector2, LizardConfig, LizardType, LevelRoom } from '../types';
import { solve2SegmentIK, solveFABRIK, raycastTileMap } from '../engine/physics';

export const LIZARD_SPECIES: Record<LizardType, LizardConfig> = {
  green: {
    type: 'green',
    name: 'Green Lizard',
    color: '#27ae60',
    headColor: '#1e8449',
    eyeColor: '#f1c40f',
    scale: 1.35,
    speed: 1.8,
    health: 120,
    canClimbPoles: false,
    canClimbWalls: false,
    hasCamouflage: false,
    tongueRange: 0,
    aggroDistance: 240,
  },
  pink: {
    type: 'pink',
    name: 'Pink Lizard',
    color: '#e84393',
    headColor: '#fd79a8',
    eyeColor: '#55efc4',
    scale: 1.0,
    speed: 2.3,
    health: 80,
    canClimbPoles: true,
    canClimbWalls: false,
    hasCamouflage: false,
    tongueRange: 0,
    aggroDistance: 280,
  },
  blue: {
    type: 'blue',
    name: 'Blue Lizard',
    color: '#0984e3',
    headColor: '#74b9ff',
    eyeColor: '#e17055',
    scale: 0.85,
    speed: 2.6,
    health: 60,
    canClimbPoles: true,
    canClimbWalls: true,
    hasCamouflage: false,
    tongueRange: 140,
    aggroDistance: 300,
  },
  white: {
    type: 'white',
    name: 'White Lizard',
    color: '#dfe6e9',
    headColor: '#b2bec3',
    eyeColor: '#d63031',
    scale: 0.95,
    speed: 2.4,
    health: 75,
    canClimbPoles: true,
    canClimbWalls: true,
    hasCamouflage: true,
    tongueRange: 180,
    aggroDistance: 320,
  },
};

export class Lizard {
  id: string;
  type: LizardType;
  config: LizardConfig;

  pos: Vector2;
  vel: Vector2 = { x: 0, y: 0 };
  facing: 1 | -1 = 1;
  health: number;
  isStunned: boolean = false;
  stunTimer: number = 0;
  isDead: boolean = false;

  // Territory & Social state
  territoryCenter: Vector2;
  territoryRadius: number = 220;
  territoryWarningTimer: number = 0; // Frill flaring timer
  reactionDelayTimer: number = 0; // Warning pause before full chase
  frillFlashing: boolean = false;
  territoryRivalId: string | null = null;

  // AI state
  state: 'idle' | 'stalk' | 'chase' | 'attack' | 'territory_fight' | 'retreat' = 'idle';
  targetPos: Vector2 | null = null;
  stealthAlpha: number = 1.0; // For White Lizard camo

  // Tongue state
  tongueActive: boolean = false;
  tonguePos: Vector2 = { x: 0, y: 0 };
  tongueTarget: Vector2 = { x: 0, y: 0 };
  tongueProgress: number = 0; // 0 to 1

  // Multi-segment Spine (Head -> Neck -> Torso 1 -> Torso 2 -> Tail 1..5)
  spineNodes: Vector2[];
  jawOpen: number = 0; // 0 (closed) to 1 (wide open)

  // 4 Legs IK (Front-Left, Front-Right, Back-Left, Back-Right)
  feet: Vector2[];
  footTargets: Vector2[];
  legStepCycle: number = 0;

  constructor(id: string, x: number, y: number, type: LizardType = 'green') {
    this.id = id;
    this.type = type;
    this.config = LIZARD_SPECIES[type];
    this.pos = { x, y };
    this.territoryCenter = { x, y };
    this.health = this.config.health;

    // Build 9-node spine chain
    this.spineNodes = [];
    for (let i = 0; i < 9; i++) {
      this.spineNodes.push({ x: x - i * 12 * this.config.scale, y });
    }

    // 4 Feet
    const s = this.config.scale;
    this.feet = [
      { x: x + 15 * s, y: y + 15 * s }, // Front Right
      { x: x + 15 * s, y: y - 15 * s }, // Front Left
      { x: x - 15 * s, y: y + 15 * s }, // Back Right
      { x: x - 15 * s, y: y - 15 * s }, // Back Left
    ];
    this.footTargets = this.feet.map((f) => ({ ...f }));
  }

  update(
    playerPos: Vector2,
    room: LevelRoom,
    dt: number,
    otherLizards: Lizard[] = []
  ): { bitPlayer: boolean; grabbedPlayerPos?: Vector2 } {
    let result = { bitPlayer: false };

    if (this.isDead) {
      this.vel.y += 20 * dt;
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.solveIKSpine(room);
      return result;
    }

    if (this.territoryWarningTimer > 0) {
      this.territoryWarningTimer -= dt;
      this.frillFlashing = true;
    } else {
      this.frillFlashing = false;
    }

    // Handle Stun
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.isStunned = true;
      this.vel.x *= 0.8;
      this.vel.y += 20 * dt;
      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;
      this.solveIKSpine(room);
      return result;
    } else {
      this.isStunned = false;
    }

    // Camouflage blending for White Lizard
    if (this.config.hasCamouflage) {
      const distToPlayer = Math.hypot(playerPos.x - this.pos.x, playerPos.y - this.pos.y);
      if (distToPlayer < 120 || this.state === 'chase' || this.state === 'territory_fight') {
        this.stealthAlpha += (1.0 - this.stealthAlpha) * 0.1; // Visible
      } else {
        this.stealthAlpha += (0.15 - this.stealthAlpha) * 0.05; // Invisible camo
      }
    }

    // Check Rival Lizard Territorial Intrusions
    let rivalLizard: Lizard | null = null;
    let minDistToRival = Infinity;

    for (const liz of otherLizards) {
      if (liz.id === this.id || liz.isDead) continue;
      const distToRival = Math.hypot(liz.pos.x - this.pos.x, liz.pos.y - this.pos.y);

      // Dist in our territory?
      const rivalDistToMyTerritory = Math.hypot(liz.pos.x - this.territoryCenter.x, liz.pos.y - this.territoryCenter.y);
      if (rivalDistToMyTerritory < this.territoryRadius && distToRival < minDistToRival) {
        minDistToRival = distToRival;
        rivalLizard = liz;
      }
    }

    // Distance to player
    const dx = playerPos.x - this.pos.x;
    const dy = playerPos.y - this.pos.y;
    const distToPlayer = Math.hypot(dx, dy);

    // AI State Machine (Prioritizes Territorial Fights with Rival Lizards!)
    if (rivalLizard && minDistToRival < 160) {
      this.state = 'territory_fight';
      this.territoryRivalId = rivalLizard.id;
      this.territoryWarningTimer = 1.5; // Flare frills!
      this.jawOpen = Math.min(1.0, this.jawOpen + dt * 3);

      const rdx = rivalLizard.pos.x - this.pos.x;
      this.facing = rdx > 0 ? 1 : -1;
      this.vel.x += (Math.sign(rdx) * this.config.speed * 0.8 - this.vel.x) * 0.2;

      // Territorial Bite / Snap against rival lizard
      if (minDistToRival < 30) {
        rivalLizard.takeDamage(12 * dt, { x: this.facing * 3, y: -2 });
      }
    } else if (distToPlayer < 35 * this.config.scale) {
      this.state = 'attack';
      this.jawOpen = Math.min(1.0, this.jawOpen + dt * 3);
      if (distToPlayer < 22 * this.config.scale) {
        result.bitPlayer = true;
      }
    } else if (distToPlayer < this.config.aggroDistance) {
      if (this.state === 'idle') {
        // Trigger 1.2s warning pause (gives player decision time!)
        this.reactionDelayTimer = 1.2;
        this.territoryWarningTimer = 1.2;
      }

      if (this.reactionDelayTimer > 0) {
        this.reactionDelayTimer -= dt;
        this.state = 'stalk';
        this.facing = dx > 0 ? 1 : -1;
      } else {
        this.state = 'chase';
        this.jawOpen = Math.max(0.1, this.jawOpen - dt * 2);
        this.facing = dx > 0 ? 1 : -1;
      }
    } else {
      this.state = 'idle';
      this.jawOpen = 0;
      this.reactionDelayTimer = 0;
    }

    // Movement direction logic
    const moveSpeedMult = this.state === 'stalk' ? 0.25 : this.state === 'chase' || this.state === 'territory_fight' ? 0.75 : 0.4;
    const speed = this.config.speed * moveSpeedMult;
    if (this.state === 'chase' || this.state === 'attack' || this.state === 'stalk') {
      this.vel.x += (Math.sign(dx) * speed - this.vel.x) * 0.18;
      if (dy < -30 && this.config.canClimbWalls) {
        this.vel.y += (-speed - this.vel.y) * 0.18;
      }
    } else if (this.state === 'idle') {
      this.vel.x *= 0.85;
    }

    // Gravity & friction
    if (!this.config.canClimbWalls) {
      this.vel.y += 20 * dt;
    } else {
      this.vel.y *= 0.85;
    }

    this.pos.x += this.vel.x;
    this.pos.y += this.vel.y;

    // Tile collision resolution
    this.handleTileCollision(room);

    // Tongue attack logic (Blue & White Lizard - telegraphed tongue)
    if (this.config.tongueRange > 0 && this.state === 'chase' && distToPlayer < this.config.tongueRange) {
      if (!this.tongueActive && Math.random() < 0.015) {
        this.tongueActive = true;
        this.tongueProgress = 0;
        this.tongueTarget = { ...playerPos };
      }
    }

    if (this.tongueActive) {
      this.tongueProgress += dt * 1.2; // Slower, readable tongue extension
      if (this.tongueProgress >= 1.0) {
        this.tongueActive = false;
      } else {
        const head = this.spineNodes[0];
        this.tonguePos = {
          x: head.x + (this.tongueTarget.x - head.x) * Math.sin(this.tongueProgress * Math.PI),
          y: head.y + (this.tongueTarget.y - head.y) * Math.sin(this.tongueProgress * Math.PI),
        };
      }
    }

    // Solve Spine & 4 Leg IK
    this.solveIKSpine(room);

    return result;
  }

  takeDamage(amount: number, spearDir: Vector2) {
    this.health -= amount;
    this.stunTimer = 1.2;
    this.vel.x += spearDir.x * 6;
    this.vel.y += spearDir.y * 6;
    if (this.health <= 0) {
      this.isDead = true;
    }
  }

  handleTileCollision(room: LevelRoom) {
    const tileSize = room.tileSize;
    const radius = 14 * this.config.scale;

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

            if (ny < -0.5) {
              this.vel.y = 0;
            }
          }
        }
      }
    }
  }

  solveIKSpine(room: LevelRoom) {
    const s = this.config.scale;
    const segLen = 11 * s;

    // Head position
    this.spineNodes[0] = { x: this.pos.x, y: this.pos.y };

    // Spine FABRIK
    for (let i = 1; i < this.spineNodes.length; i++) {
      const prev = this.spineNodes[i - 1];
      const curr = this.spineNodes[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      this.spineNodes[i] = {
        x: prev.x + (dx / dist) * segLen,
        y: prev.y + (dy / dist) * segLen,
      };
    }

    // Step 4 legs procedural IK
    if (Math.abs(this.vel.x) > 0.2) {
      this.legStepCycle += Math.abs(this.vel.x) * 0.12;
    }

    const frontBody = this.spineNodes[2];
    const backBody = this.spineNodes[5];

    const legReach = 22 * s;
    const offsets = [
      { x: 14 * s, y: 12 * s }, // FL
      { x: 14 * s, y: -12 * s }, // FR
      { x: -14 * s, y: 12 * s }, // BL
      { x: -14 * s, y: -12 * s }, // BR
    ];

    for (let i = 0; i < 4; i++) {
      const bodyRef = i < 2 ? frontBody : backBody;
      const stepPhase = Math.sin(this.legStepCycle + (i % 2 === 0 ? 0 : Math.PI)) * 14 * s;

      const targetX = bodyRef.x + offsets[i].x * this.facing + stepPhase;
      const targetY = bodyRef.y + offsets[i].y;

      const ray = raycastTileMap({ x: targetX, y: targetY - 15 }, { x: 0, y: 1 }, 30, room.tiles, room.tileSize);

      this.footTargets[i] = ray.hit ? ray.point : { x: targetX, y: targetY };
      this.feet[i].x += (this.footTargets[i].x - this.feet[i].x) * 0.35;
      this.feet[i].y += (this.footTargets[i].y - this.feet[i].y) * 0.35;
    }
  }

  draw(ctx: CanvasRenderingContext2D, debugIK: boolean = false) {
    ctx.save();
    ctx.globalAlpha = this.stealthAlpha;

    const s = this.config.scale;
    const head = this.spineNodes[0];

    // Draw Tongue
    if (this.tongueActive) {
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(head.x, head.y);
      ctx.lineTo(this.tonguePos.x, this.tonguePos.y);
      ctx.stroke();

      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(this.tonguePos.x, this.tonguePos.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Spine Body (Tapered polygons along spine)
    for (let i = this.spineNodes.length - 1; i >= 0; i--) {
      const node = this.spineNodes[i];
      const radius = Math.max(3, (14 - i * 1.1) * s);

      ctx.fillStyle = i < 3 ? this.config.headColor : this.config.color;
      ctx.beginPath();
      ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Head Crest Frills (Flares during territory warning/fight)
    if (this.frillFlashing || this.state === 'territory_fight' || this.state === 'attack') {
      ctx.fillStyle = this.config.eyeColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;

      for (let f = -2; f <= 2; f++) {
        const frillAngle = (f * 0.35) - (this.facing * 0.2);
        const fx = head.x + Math.cos(frillAngle) * (-10 * s * this.facing);
        const fy = head.y - 12 * s + Math.sin(frillAngle) * 8 * s;

        ctx.beginPath();
        ctx.arc(fx, fy, (4 + Math.abs(f) * 1.2) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Draw Jaw / Mouth
    ctx.fillStyle = '#2c3e50';
    ctx.beginPath();
    ctx.arc(head.x + this.facing * 4, head.y, 10 * s * (1 + this.jawOpen * 0.3), 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = this.config.eyeColor;
    ctx.beginPath();
    ctx.arc(head.x + this.facing * 6, head.y - 4 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();

    // 4 Legs IK
    ctx.strokeStyle = this.config.headColor;
    ctx.lineWidth = 4 * s;
    ctx.lineCap = 'round';

    for (let i = 0; i < 4; i++) {
      const bodyRef = i < 2 ? this.spineNodes[2] : this.spineNodes[5];
      const foot = this.feet[i];
      const knee = solve2SegmentIK(bodyRef, foot, 12 * s, 12 * s, i % 2 === 0).joint;

      ctx.beginPath();
      ctx.moveTo(bodyRef.x, bodyRef.y);
      ctx.lineTo(knee.x, knee.y);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
    }

    if (debugIK) {
      ctx.strokeStyle = '#00ffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.spineNodes[0].x, this.spineNodes[0].y);
      for (const n of this.spineNodes) ctx.lineTo(n.x, n.y);
      ctx.stroke();
    }

    ctx.restore();
  }
}
