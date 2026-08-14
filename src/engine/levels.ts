import { LevelRoom, TileType, RegionId, Vector2 } from '../types';

export interface LevelMap {
  id: string;
  seed: number;
  regionId: RegionId;
  regionName: string;
  bgColor: string;
  tileColor: string;
  accentColor: string;
  pipeColor: string;
  rooms: LevelRoom[];
  startRoomId: string;
}

// Simple seedable pseudo-random generator
class PRNG {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed;
  }
  next(): number {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
}

export function generateMap(seed: number = Math.floor(Math.random() * 100000), regionId: RegionId = 'outskirts'): LevelMap {
  const prng = new PRNG(seed);
  const tileSize = 32;

  let regionName = 'Outskirts Ruins';
  let bgColor = '#181a20';
  let tileColor = '#3a3f4d';
  let accentColor = '#5e687e';
  let pipeColor = '#8a5d3b';

  if (regionId === 'industrial') {
    regionName = 'Industrial Complex';
    bgColor = '#14171a';
    tileColor = '#2d333b';
    accentColor = '#e59866';
    pipeColor = '#d35400';
  } else if (regionId === 'drainage') {
    regionName = 'Drainage System';
    bgColor = '#0f1f1d';
    tileColor = '#1f3835';
    accentColor = '#16a085';
    pipeColor = '#27ae60';
  } else if (regionId === 'canopy') {
    regionName = 'Chimney Canopy';
    bgColor = '#1c1b29';
    tileColor = '#34324a';
    accentColor = '#9b59b6';
    pipeColor = '#e74c3c';
  }

  const roomCount = 5;
  const rooms: LevelRoom[] = [];

  for (let i = 0; i < roomCount; i++) {
    const roomId = `room_${i}`;
    const width = prng.int(28, 38); // 28 to 38 tiles wide (~900-1200px)
    const height = prng.int(18, 24); // 18 to 24 tiles high (~570-760px)

    // Grid initialized to empty (0)
    const tiles: TileType[][] = Array.from({ length: height }, () => Array(width).fill(0));

    // Outer boundary walls
    for (let x = 0; x < width; x++) {
      tiles[0][x] = 1; // Top ceiling
      tiles[height - 1][x] = 1; // Floor
    }
    for (let y = 0; y < height; y++) {
      tiles[y][0] = 1; // Left wall
      tiles[y][width - 1] = 1; // Right wall
    }

    // Carve door pipes on left and right walls
    const leftPipeY = prng.int(4, height - 5);
    const rightPipeY = prng.int(4, height - 5);
    tiles[leftPipeY][0] = 0;
    tiles[leftPipeY - 1][0] = 0;
    tiles[rightPipeY][width - 1] = 0;
    tiles[rightPipeY - 1][width - 1] = 0;

    // Generate platforms and structural terrain
    const numPlatforms = prng.int(4, 8);
    for (let p = 0; p < numPlatforms; p++) {
      const platW = prng.int(4, 10);
      const platX = prng.int(2, width - platW - 2);
      const platY = prng.int(4, height - 4);

      for (let px = 0; px < platW; px++) {
        if (platX + px < width - 1) {
          tiles[platY][platX + px] = 1;
        }
      }
    }

    // Generate climbable poles (vertical and horizontal lines)
    const poles: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const numPoles = prng.int(5, 9);
    for (let poleIdx = 0; poleIdx < numPoles; poleIdx++) {
      const isVertical = prng.next() > 0.3;
      if (isVertical) {
        const px = prng.int(3, width - 4);
        const py1 = prng.int(2, height - 10);
        const py2 = Math.min(height - 2, py1 + prng.int(6, 12));
        poles.push({ x1: px * tileSize + 16, y1: py1 * tileSize, x2: px * tileSize + 16, y2: py2 * tileSize });
      } else {
        const py = prng.int(3, height - 4);
        const px1 = prng.int(3, width - 10);
        const px2 = Math.min(width - 3, px1 + prng.int(6, 12));
        poles.push({ x1: px1 * tileSize, y1: py * tileSize + 16, x2: px2 * tileSize, y2: py * tileSize + 16 });
      }
    }

    // Water level in lower rooms / drainage
    let waterLevel: number | undefined = undefined;
    if (regionId === 'drainage' || (i === 2 && prng.next() > 0.4)) {
      waterLevel = (height - prng.int(3, 6)) * tileSize;
    }

    // Shelter chamber in Room 0 (Start) and Room 4 (End)
    let shelter: LevelRoom['shelter'] = undefined;
    if (i === 0 || i === roomCount - 1) {
      const sx = i === 0 ? 3 : width - 8;
      const sy = height - 5;
      shelter = {
        x: sx * tileSize,
        y: sy * tileSize,
        width: 4 * tileSize,
        height: 3 * tileSize,
        doorClosed: false,
      };
      // Clear floor inside shelter
      for (let bx = sx; bx < sx + 4; bx++) {
        for (let by = sy; by < sy + 3; by++) {
          tiles[by][bx] = 0;
        }
        tiles[sy + 3][bx] = 1; // Solid floor for shelter
      }
    }

    // Burrow Dens (Lizard subterranean homes)
    const burrowDens: LevelRoom['burrowDens'] = [
      {
        x: prng.int(4, width - 6) * tileSize,
        y: (height - 3) * tileSize,
        width: 3 * tileSize,
        height: 2 * tileSize,
      },
    ];

    // Sky Shafts (Open sky tops for Vultures)
    const skyShafts: LevelRoom['skyShafts'] = [];
    if (i === 1 || i === 3 || regionId === 'canopy') {
      const skyX = prng.int(6, width - 10);
      skyShafts.push({
        x: skyX * tileSize,
        y: 0,
        width: 6 * tileSize,
        height: 3 * tileSize,
      });
      // Clear ceiling tiles for open sky access
      for (let sx = skyX; sx < skyX + 6; sx++) {
        tiles[0][sx] = 0;
      }
    }

    // Spawns (Food, Spears, Rocks, Batflies, Lizards, Vultures, Slugcat Squads)
    const spawns: LevelRoom['spawns'] = [];

    // Player spawn in Room 0
    if (i === 0) {
      spawns.push({ type: 'slugcat', x: 4 * tileSize + 16, y: (height - 4) * tileSize });
    }

    // Nomadic Sentient Slugcat Squad (Appears as rare challenge group in room 1, 2, or 3)
    if (i === 1 || i === 3) {
      spawns.push({
        type: 'slugcat_squad',
        x: prng.int(6, width - 6) * tileSize,
        y: (height - 4) * tileSize,
      });
    }

    // Vulture spawn in open sky rooms
    if (skyShafts.length > 0 || i === 2) {
      spawns.push({
        type: 'vulture',
        x: prng.int(8, width - 8) * tileSize,
        y: 2 * tileSize,
      });
    }

    // Items
    const numFruits = prng.int(3, 6);
    for (let f = 0; f < numFruits; f++) {
      const fx = prng.int(2, width - 3) * tileSize + 16;
      const fy = prng.int(3, height - 4) * tileSize;
      spawns.push({ type: 'fruit', x: fx, y: fy });
    }

    const numSpears = prng.int(2, 4);
    for (let s = 0; s < numSpears; s++) {
      const sx = prng.int(2, width - 3) * tileSize + 16;
      const sy = prng.int(3, height - 4) * tileSize;
      spawns.push({ type: 'spear', x: sx, y: sy });
    }

    const numRocks = prng.int(2, 4);
    for (let r = 0; r < numRocks; r++) {
      const rx = prng.int(2, width - 3) * tileSize + 16;
      const ry = prng.int(3, height - 4) * tileSize;
      spawns.push({ type: 'rock', x: rx, y: ry });
    }

    // Batflies
    const numBatflies = prng.int(3, 7);
    for (let b = 0; b < numBatflies; b++) {
      spawns.push({
        type: 'batfly',
        x: prng.int(3, width - 4) * tileSize,
        y: prng.int(3, height - 6) * tileSize,
      });
    }

    // Lizards (Escalating threat based on room index)
    if (i > 0) {
      const lizardTypes: ('lizard_green' | 'lizard_pink' | 'lizard_blue' | 'lizard_white')[] = [
        'lizard_green',
        'lizard_pink',
        'lizard_blue',
        'lizard_white',
      ];
      const lizardType = lizardTypes[Math.min(i - 1, lizardTypes.length - 1)];
      spawns.push({
        type: lizardType,
        x: prng.int(10, width - 5) * tileSize,
        y: prng.int(4, height - 5) * tileSize,
      });

      if (i >= 3) {
        // Extra lizard in later rooms
        spawns.push({
          type: 'lizard_pink',
          x: prng.int(5, 12) * tileSize,
          y: prng.int(4, height - 5) * tileSize,
        });
      }
    }

    // Room pipe connections
    const connections: LevelRoom['connections'] = [];
    if (i > 0) {
      connections.push({
        direction: 'left',
        targetRoomId: `room_${i - 1}`,
        spawnPos: { x: (width - 2) * tileSize, y: rightPipeY * tileSize },
      });
    }
    if (i < roomCount - 1) {
      connections.push({
        direction: 'right',
        targetRoomId: `room_${i + 1}`,
        spawnPos: { x: 2 * tileSize, y: leftPipeY * tileSize },
      });
    }

    // Background aesthetic props
    const backgroundProps: LevelRoom['backgroundProps'] = [];
    for (let bp = 0; bp < 6; bp++) {
      const types: ('pipe_bg' | 'machinery' | 'foliage' | 'support_beam')[] = ['pipe_bg', 'machinery', 'foliage', 'support_beam'];
      backgroundProps.push({
        type: types[prng.int(0, types.length - 1)],
        x: prng.int(2, width - 2) * tileSize,
        y: prng.int(2, height - 2) * tileSize,
        scale: prng.range(0.8, 1.5),
      });
    }

    rooms.push({
      id: roomId,
      name: `Chamber ${i + 1}`,
      regionId,
      width,
      height,
      tileSize,
      tiles,
      poles,
      waterLevel,
      shelter,
      burrowDens,
      skyShafts,
      spawns,
      connections,
      backgroundProps,
    });
  }

  return {
    id: `map_${seed}`,
    seed,
    regionId,
    regionName,
    bgColor,
    tileColor,
    accentColor,
    pipeColor,
    rooms,
    startRoomId: 'room_0',
  };
}
