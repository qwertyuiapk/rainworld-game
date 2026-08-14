export type RegionId = 'outskirts' | 'industrial' | 'drainage' | 'canopy';

export type SlugcatType = 'survivor' | 'monk' | 'hunter' | 'rivulet';

export type PlayableSpecies = 'lizard' | 'vulture' | 'miros_bird';

export interface Vector2 {
  x: number;
  y: number;
}

export interface VerletNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
  vx: number;
  vy: number;
  radius: number;
  pinned?: boolean;
}

export interface DistanceConstraint {
  nodeA: number;
  nodeB: number;
  distance: number;
  stiffness: number;
}

export interface IKChain {
  nodes: Vector2[];
  lengths: number[];
}

export type TileType = 0 | 1 | 2 | 3; // 0: Empty, 1: Solid, 2: Pole Vertical, 3: Pole Horizontal

export interface LevelPipe {
  id: string;
  from: Vector2; // Grid coords
  to: Vector2;
  targetRoomId: string;
  targetPipeId: string;
}

export interface LevelRoom {
  id: string;
  name: string;
  regionId: RegionId;
  width: number; // Tiles
  height: number; // Tiles
  tileSize: number;
  tiles: TileType[][]; // [y][x]
  poles: { x1: number; y1: number; x2: number; y2: number }[];
  waterLevel?: number; // y coordinate in pixels
  shelter?: {
    x: number;
    y: number;
    width: number;
    height: number;
    doorClosed: boolean;
  };
  burrowDens?: {
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
  skyShafts?: {
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
  spawns: {
    type: 'slugcat' | 'lizard_green' | 'lizard_pink' | 'lizard_blue' | 'lizard_white' | 'batfly' | 'poleplant' | 'fruit' | 'spear' | 'rock' | 'vulture' | 'slugcat_squad';
    x: number;
    y: number;
  }[];
  connections: {
    direction: 'left' | 'right' | 'top' | 'bottom';
    targetRoomId: string;
    spawnPos: Vector2;
  }[];
  backgroundProps?: {
    type: 'pipe_bg' | 'machinery' | 'foliage' | 'support_beam' | 'burrow_entrance' | 'sky_cloud';
    x: number;
    y: number;
    scale: number;
  }[];
}

export type ItemType = 'spear' | 'rock' | 'fruit' | 'batfly_dead';

export interface Item {
  id: string;
  type: ItemType;
  pos: Vector2;
  vel: Vector2;
  angle: number;
  angularVel: number;
  stuckInWall?: boolean;
  stuckNormal?: Vector2;
  heldByPlayer?: boolean;
  heldByCreatureId?: string;
  handSlot?: 'left' | 'right';
  foodValue?: number;
}

export type LizardType = 'green' | 'pink' | 'blue' | 'white';

export interface LizardConfig {
  type: LizardType;
  name: string;
  color: string;
  headColor: string;
  eyeColor: string;
  scale: number;
  speed: number;
  health: number;
  canClimbPoles: boolean;
  canClimbWalls: boolean;
  hasCamouflage: boolean;
  tongueRange: number;
  aggroDistance: number;
}

export interface GameState {
  mode: 'story' | 'arena' | 'bestiary';
  currentRoomId: string;
  karma: number; // 1 to 5
  maxKarma: number;
  foodPips: number;
  maxFoodPips: number;
  pipsNeededToSave: number;
  cycleTimeRemaining: number; // seconds
  cycleTotalDuration: number;
  rainIntensity: number; // 0 to 1
  isRaining: boolean;
  isSheltered: boolean;
  isDead: boolean;
  cycleCount: number;
  playableSpecies: PlayableSpecies;
  slugcatType: SlugcatType;
  score: number;
  paused: boolean;
  debugIK: boolean;
  showHitboxes: boolean;
  godMode: boolean;
  infiniteRainTime: boolean;
}

export interface ControlSettings {
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  jump: string[];
  throwItem: string[];
  pickupEat: string[];
  map: string[];
}
