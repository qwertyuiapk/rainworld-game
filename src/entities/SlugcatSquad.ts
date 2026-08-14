import { Vector2, LevelRoom, Item } from '../types';
import { Slugcat, SLUGCAT_CONFIGS } from './Slugcat';

export interface SlugcatEmote {
  text: string;
  type: 'warning' | 'target' | 'protect' | 'social' | 'food';
  timer: number; // Seconds to show
}

export class AISlugcatMember {
  slugcat: Slugcat;
  id: string;
  isLeader: boolean;
  role: 'leader' | 'scout' | 'guard';
  targetPos: Vector2 | null = null;

  // AI Tactical timers & subtle posture signals
  throwCooldown: number = 0;
  windupTimer: number = 0; // Windup stance before throwing spear
  decisionTimer: number = 0; // Decision pacing timer to stop jittering
  currentMoveDir: number = 0; // -1 (left), 0 (hold), 1 (right)
  isTargetingPlayer: boolean = false;
  eyeGlintColor: string = '#ffffff';
  hasSpear: boolean = true;
  hasRock: boolean = true;

  constructor(id: string, x: number, y: number, type: 'hunter' | 'survivor' | 'monk', isLeader: boolean = false) {
    this.id = id;
    this.slugcat = new Slugcat(x, y, type);
    this.isLeader = isLeader;
    this.role = isLeader ? 'leader' : Math.random() < 0.5 ? 'scout' : 'guard';
  }

  update(
    squadMembers: AISlugcatMember[],
    predatorPos: Vector2,
    predatorType: string,
    room: LevelRoom,
    items: Item[],
    dt: number,
    onThrowSpear: (pos: Vector2, vel: Vector2, damage: number) => void
  ) {
    if (this.slugcat.isDead) return;

    if (this.throwCooldown > 0) {
      this.throwCooldown -= dt;
    }

    if (this.windupTimer > 0) {
      this.windupTimer -= dt;
    }

    // Distance to player predator
    const dx = predatorPos.x - this.slugcat.pos.x;
    const dy = predatorPos.y - this.slugcat.pos.y;
    const distToPredator = Math.hypot(dx, dy);

    let inputs = {
      left: false,
      right: false,
      up: false,
      down: false,
      jump: false,
      throw: false,
      pickup: false,
    };

    // Paced Decision Tree (re-evaluates movement direction every 0.45s to avoid jittering)
    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = 0.45 + Math.random() * 0.2;

      if (distToPredator < 300) {
        if (distToPredator < 100) {
          // Retreat slowly away from player
          this.currentMoveDir = dx > 0 ? -1 : 1;
        } else if (distToPredator > 220) {
          // Slowly approach
          this.currentMoveDir = dx > 0 ? 1 : -1;
        } else {
          // Hold position calmly and observe
          this.currentMoveDir = 0;
        }
      } else {
        this.currentMoveDir = Math.random() < 0.3 ? (Math.random() < 0.5 ? -1 : 1) : 0;
      }
    }

    // Apply smooth movement inputs
    if (this.currentMoveDir === -1) inputs.left = true;
    if (this.currentMoveDir === 1) inputs.right = true;

    // Target lock & subtle posture signals
    if (distToPredator < 300) {
      this.isTargetingPlayer = true;
      this.eyeGlintColor = distToPredator < 140 ? '#e74c3c' : '#f39c12';
      this.slugcat.facing = dx > 0 ? 1 : -1; // Lock facing direction smoothly

      // Tactical Windup & Spear Throwing (Generous 1.4s windup for player reaction time!)
      if (distToPredator < 240 && this.throwCooldown <= 0 && this.hasSpear) {
        if (this.windupTimer <= 0) {
          // Start 1.4s windup stance (clear visual warning cue for player!)
          this.windupTimer = 1.4;
        } else if (this.windupTimer < 0.08) {
          // Release throw!
          this.throwCooldown = 5.0 + Math.random() * 2.0;

          const throwDirX = dx / distToPredator;
          const throwDirY = (dy - 15) / distToPredator; // Arc slightly up

          const spearSpeed = 8.5; // Slower, highly dodgeable spear speed
          onThrowSpear(
            { x: this.slugcat.pos.x, y: this.slugcat.pos.y - 10 },
            { x: throwDirX * spearSpeed, y: throwDirY * spearSpeed },
            this.slugcat.stats.spearDamage * 30
          );

          this.hasSpear = false;
        }
      }
    } else {
      this.isTargetingPlayer = false;
      this.eyeGlintColor = '#ffffff';
    }

    // Pass controls into Slugcat update
    this.slugcat.update(inputs, room, dt);
  }

  draw(ctx: CanvasRenderingContext2D, debugIK: boolean = false) {
    this.slugcat.draw(ctx, debugIK);

    if (this.slugcat.isDead) return;

    ctx.save();

    // Subtle Eye Motion & Glint (Signals intent to player!)
    const headX = this.slugcat.head.x;
    const headY = this.slugcat.head.y;

    if (this.isTargetingPlayer) {
      // Flashing alert pupil glint
      ctx.fillStyle = this.eyeGlintColor;
      ctx.beginPath();
      ctx.arc(headX + this.slugcat.facing * 3, headY - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Windup Trajectory Line (Faint visual warning cue)
      if (this.windupTimer > 0 && this.hasSpear) {
        ctx.strokeStyle = `rgba(231, 76, 60, ${1.0 - this.windupTimer * 1.5})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);

        ctx.beginPath();
        ctx.moveTo(headX, headY);
        ctx.lineTo(headX + this.slugcat.facing * 140, headY - 15);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Draw Spear in Hand if armed
    if (this.hasSpear) {
      ctx.strokeStyle = '#d35400';
      ctx.lineWidth = 2.5;
      ctx.beginPath();

      // Pull back hand during windup
      const pullBack = this.windupTimer > 0 ? -6 : 0;
      const handX = this.slugcat.rightHand.x + pullBack * this.slugcat.facing;
      const handY = this.slugcat.rightHand.y;

      ctx.moveTo(handX - 12 * this.slugcat.facing, handY);
      ctx.lineTo(handX + 18 * this.slugcat.facing, handY);
      ctx.stroke();

      // Spear tip
      ctx.fillStyle = '#ecf0f1';
      ctx.beginPath();
      ctx.arc(handX + 18 * this.slugcat.facing, handY, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export class SlugcatSquad {
  members: AISlugcatMember[] = [];
  squadName: string;

  constructor(x: number, y: number, squadSize: number = 3) {
    this.squadName = 'Nomadic Tribe #' + Math.floor(Math.random() * 900 + 100);

    // Leader: Hunter
    this.members.push(new AISlugcatMember('lead', x, y, 'hunter', true));

    // Companions: Survivor / Monk
    for (let i = 1; i < squadSize; i++) {
      const type = Math.random() < 0.5 ? 'survivor' : 'monk';
      this.members.push(new AISlugcatMember(`member_${i}`, x + (i * 25 - 20), y, type, false));
    }
  }

  update(
    predatorPos: Vector2,
    predatorType: string,
    room: LevelRoom,
    items: Item[],
    dt: number,
    onThrowSpear: (pos: Vector2, vel: Vector2, damage: number) => void
  ) {
    for (const m of this.members) {
      m.update(this.members, predatorPos, predatorType, room, items, dt, onThrowSpear);
    }
  }

  draw(ctx: CanvasRenderingContext2D, debugIK: boolean = false) {
    for (const m of this.members) {
      m.draw(ctx, debugIK);
    }
  }
}
