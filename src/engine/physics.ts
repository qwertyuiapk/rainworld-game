import { Vector2, VerletNode, DistanceConstraint } from '../types';

/**
 * 2D Inverse Kinematics (IK) solver using law of cosines for 2-joint limb (Hip -> Knee -> Foot)
 */
export function solve2SegmentIK(
  origin: Vector2,
  target: Vector2,
  l1: number,
  l2: number,
  bendPositive: boolean = true
): { joint: Vector2; end: Vector2 } {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);

  // Clamp target distance to maximum reach
  const maxReach = l1 + l2 - 0.001;
  const clampedDist = Math.min(Math.max(dist, 0.001), maxReach);

  const angleToTarget = Math.atan2(dy, dx);

  // Law of cosines: c^2 = a^2 + b^2 - 2ab cos(C)
  const cosAngle1 = (l1 * l1 + clampedDist * clampedDist - l2 * l2) / (2 * l1 * clampedDist);
  const clampedCos1 = Math.max(-1, Math.min(1, cosAngle1));
  const angle1 = Math.acos(clampedCos1);

  const jointAngle = angleToTarget + (bendPositive ? angle1 : -angle1);

  const joint: Vector2 = {
    x: origin.x + Math.cos(jointAngle) * l1,
    y: origin.y + Math.sin(jointAngle) * l1,
  };

  // If clamped, end is towards target at max reach, otherwise exact target
  let end: Vector2 = { x: target.x, y: target.y };
  if (dist > maxReach) {
    end = {
      x: origin.x + Math.cos(angleToTarget) * maxReach,
      y: origin.y + Math.sin(angleToTarget) * maxReach,
    };
  }

  return { joint, end };
}

/**
 * FABRIK (Forward And Backward Reaching Inverse Kinematics) for multi-joint chains (e.g. tentacles/tails)
 */
export function solveFABRIK(
  joints: Vector2[],
  lengths: number[],
  target: Vector2,
  origin: Vector2,
  iterations: number = 4
): Vector2[] {
  const n = joints.length;
  if (n === 0) return joints;

  const result = joints.map((j) => ({ ...j }));
  const totalLength = lengths.reduce((a, b) => a + b, 0);

  const distToTarget = Math.hypot(target.x - origin.x, target.y - origin.y);

  // Unreachable
  if (distToTarget > totalLength) {
    let dir = {
      x: (target.x - origin.x) / distToTarget,
      y: (target.y - origin.y) / distToTarget,
    };
    result[0] = { ...origin };
    for (let i = 0; i < n - 1; i++) {
      result[i + 1] = {
        x: result[i].x + dir.x * lengths[i],
        y: result[i].y + dir.y * lengths[i],
      };
    }
    return result;
  }

  // Reachable: Iterative backward & forward pass
  for (let iter = 0; iter < iterations; iter++) {
    // Backward pass (End effector to root)
    result[n - 1] = { ...target };
    for (let i = n - 2; i >= 0; i--) {
      const dx = result[i].x - result[i + 1].x;
      const dy = result[i].y - result[i + 1].y;
      const d = Math.hypot(dx, dy) || 0.001;
      const lambda = lengths[i] / d;
      result[i] = {
        x: result[i + 1].x + dx * lambda,
        y: result[i + 1].y + dy * lambda,
      };
    }

    // Forward pass (Root to end effector)
    result[0] = { ...origin };
    for (let i = 0; i < n - 1; i++) {
      const dx = result[i + 1].x - result[i].x;
      const dy = result[i + 1].y - result[i].y;
      const d = Math.hypot(dx, dy) || 0.001;
      const lambda = lengths[i] / d;
      result[i + 1] = {
        x: result[i].x + dx * lambda,
        y: result[i].y + dy * lambda,
      };
    }
  }

  return result;
}

/**
 * Step Verlet physics nodes
 */
export function updateVerletNodes(
  nodes: VerletNode[],
  gravity: Vector2,
  friction: number = 0.98,
  dt: number = 1 / 60
) {
  for (const node of nodes) {
    if (node.pinned) continue;

    const vx = (node.x - node.oldX) * friction;
    const vy = (node.y - node.oldY) * friction;

    node.oldX = node.x;
    node.oldY = node.y;

    node.x += vx + gravity.x * dt * dt;
    node.y += vy + gravity.y * dt * dt;

    node.vx = vx;
    node.vy = vy;
  }
}

/**
 * Solve distance constraints between verlet nodes
 */
export function solveConstraints(
  nodes: VerletNode[],
  constraints: DistanceConstraint[],
  iterations: number = 5
) {
  for (let iter = 0; iter < iterations; iter++) {
    for (const c of constraints) {
      const nodeA = nodes[c.nodeA];
      const nodeB = nodes[c.nodeB];

      const dx = nodeB.x - nodeA.x;
      const dy = nodeB.y - nodeA.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const delta = (dist - c.distance) / dist;

      const factor = 0.5 * c.stiffness * delta;

      if (!nodeA.pinned) {
        nodeA.x += dx * factor;
        nodeA.y += dy * factor;
      }
      if (!nodeB.pinned) {
        nodeB.x -= dx * factor;
        nodeB.y -= dy * factor;
      }
    }
  }
}

/**
 * Tile map raycast utility for floor/wall/ceiling checking
 */
export function raycastTileMap(
  origin: Vector2,
  dir: Vector2,
  maxDist: number,
  tiles: number[][],
  tileSize: number
): { hit: boolean; point: Vector2; distance: number; normal: Vector2 } {
  const normDirLength = Math.hypot(dir.x, dir.y) || 1;
  const nx = dir.x / normDirLength;
  const ny = dir.y / normDirLength;

  let step = 4; // Check every 4 pixels
  for (let d = 0; d <= maxDist; d += step) {
    const px = origin.x + nx * d;
    const py = origin.y + ny * d;

    const gx = Math.floor(px / tileSize);
    const gy = Math.floor(py / tileSize);

    if (gy >= 0 && gy < tiles.length && gx >= 0 && gx < tiles[0].length) {
      if (tiles[gy][gx] === 1) {
        // Solid tile hit
        // Calculate collision normal based on tile edges
        const cellLeft = gx * tileSize;
        const cellRight = (gx + 1) * tileSize;
        const cellTop = gy * tileSize;
        const cellBottom = (gy + 1) * tileSize;

        let normal = { x: 0, y: -1 };
        const dLeft = Math.abs(px - cellLeft);
        const dRight = Math.abs(px - cellRight);
        const dTop = Math.abs(py - cellTop);
        const dBottom = Math.abs(py - cellBottom);

        const minDist = Math.min(dLeft, dRight, dTop, dBottom);
        if (minDist === dTop) normal = { x: 0, y: -1 };
        else if (minDist === dBottom) normal = { x: 0, y: 1 };
        else if (minDist === dLeft) normal = { x: -1, y: 0 };
        else if (minDist === dRight) normal = { x: 1, y: 0 };

        return {
          hit: true,
          point: { x: px, y: py },
          distance: d,
          normal,
        };
      }
    }
  }

  return {
    hit: false,
    point: { x: origin.x + nx * maxDist, y: origin.y + ny * maxDist },
    distance: maxDist,
    normal: { x: 0, y: -1 },
  };
}

/**
 * Dynamic 1D Water Wave Simulation grid
 */
export class WaterSimulation {
  heights: number[];
  velocities: number[];
  yLevel: number; // World Y
  spacing: number;
  length: number;
  k: number = 0.025; // Spring constant
  dampening: number = 0.025; // Friction
  spread: number = 0.25; // Wave propagation speed

  constructor(width: number, yLevel: number, spacing: number = 10) {
    this.length = Math.ceil(width / spacing) + 1;
    this.yLevel = yLevel;
    this.spacing = spacing;
    this.heights = new Array(this.length).fill(0);
    this.velocities = new Array(this.length).fill(0);
  }

  splash(x: number, speed: number) {
    const index = Math.floor(x / this.spacing);
    if (index >= 0 && index < this.length) {
      this.velocities[index] += speed;
      if (index > 0) this.velocities[index - 1] += speed * 0.5;
      if (index < this.length - 1) this.velocities[index + 1] += speed * 0.5;
    }
  }

  update() {
    for (let i = 0; i < this.length; i++) {
      const x = this.heights[i];
      const accel = -this.k * x - this.dampening * this.velocities[i];
      this.velocities[i] += accel;
      this.heights[i] += this.velocities[i];
    }

    const leftDeltas = new Array(this.length).fill(0);
    const rightDeltas = new Array(this.length).fill(0);

    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < this.length; i++) {
        if (i > 0) {
          leftDeltas[i] = this.spread * (this.heights[i] - this.heights[i - 1]);
          this.velocities[i - 1] += leftDeltas[i];
        }
        if (i < this.length - 1) {
          rightDeltas[i] = this.spread * (this.heights[i] - this.heights[i + 1]);
          this.velocities[i + 1] += rightDeltas[i];
        }
      }

      for (let i = 0; i < this.length; i++) {
        if (i > 0) this.heights[i - 1] += leftDeltas[i];
        if (i < this.length - 1) this.heights[i + 1] += rightDeltas[i];
      }
    }
  }
}
