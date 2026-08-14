import React, { useState, useEffect, useRef } from 'react';
import { GameState, SlugcatType, PlayableSpecies, RegionId, LevelRoom, Vector2 } from './types';
import { generateMap, LevelMap } from './engine/levels';
import { Slugcat, SLUGCAT_CONFIGS } from './entities/Slugcat';
import { Lizard } from './entities/Lizard';
import { Vulture } from './entities/Vulture';
import { MirosBird } from './entities/MirosBird';
import { SlugcatSquad } from './entities/SlugcatSquad';
import { Batfly } from './entities/Batfly';
import { ItemEntity } from './entities/ItemEntity';
import { WaterSimulation } from './engine/physics';
import { soundEngine } from './engine/audio';
import { Menu } from './components/Menu';
import { HUD } from './components/HUD';
import { ControlsGuideModal } from './components/ControlsGuideModal';
import { HibernationModal } from './components/HibernationModal';
import { GameOverModal } from './components/GameOverModal';

export default function App() {
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [causeOfDeath, setCauseOfDeath] = useState<string>('');

  // Active game config
  const [map, setMap] = useState<LevelMap | null>(null);
  const [currentRoom, setCurrentRoom] = useState<LevelRoom | null>(null);

  const [gameState, setGameState] = useState<GameState>({
    mode: 'story',
    currentRoomId: 'room_0',
    karma: 1,
    maxKarma: 5,
    foodPips: 0,
    maxFoodPips: 7,
    pipsNeededToSave: 4,
    cycleTimeRemaining: 200,
    cycleTotalDuration: 200,
    rainIntensity: 0,
    isRaining: false,
    isSheltered: false,
    isDead: false,
    cycleCount: 1,
    playableSpecies: 'lizard',
    slugcatType: 'survivor',
    score: 0,
    paused: false,
    debugIK: false,
    showHitboxes: false,
    godMode: false,
    infiniteRainTime: false,
  });

  // Entities & Simulation Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Player species instances
  const playerSpeciesRef = useRef<PlayableSpecies>('lizard');
  const playerSlugcatRef = useRef<Slugcat | null>(null);
  const playerLizardRef = useRef<Lizard | null>(null);
  const playerVultureRef = useRef<Vulture | null>(null);
  const playerMirosBirdRef = useRef<MirosBird | null>(null);

  // AI Creature lists
  const aiLizardsRef = useRef<Lizard[]>([]);
  const aiVulturesRef = useRef<Vulture[]>([]);
  const slugcatSquadsRef = useRef<SlugcatSquad[]>([]);
  const batfliesRef = useRef<Batfly[]>([]);
  const itemsRef = useRef<ItemEntity[]>([]);
  const waterSimRef = useRef<WaterSimulation | null>(null);

  // Key state tracking
  const keysRef = useRef<{ left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean; throw: boolean; pickup: boolean }>({
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    throw: false,
    pickup: false,
  });

  const pickupHoldTimer = useRef<number>(0);

  // Get active player position across whichever species is active
  const getPlayerPos = (): Vector2 => {
    const sp = playerSpeciesRef.current;
    if (sp === 'lizard' && playerLizardRef.current) return playerLizardRef.current.pos;
    if (sp === 'vulture' && playerVultureRef.current) return playerVultureRef.current.pos;
    if (sp === 'miros_bird' && playerMirosBirdRef.current) return playerMirosBirdRef.current.pos;
    if (sp === 'slugcat' && playerSlugcatRef.current) return playerSlugcatRef.current.pos;
    return { x: 120, y: 300 };
  };

  // Initialize Game
  const handleStartGame = (species: PlayableSpecies, slugcatType: SlugcatType, regionId: RegionId, seed: number) => {
    const newMap = generateMap(seed, regionId);
    const startRoom = newMap.rooms[0];
    playerSpeciesRef.current = species;

    setMap(newMap);
    setCurrentRoom(startRoom);

    const pipsMax = species === 'lizard' ? 6 : species === 'vulture' ? 8 : 10;
    const pipsToSave = species === 'lizard' ? 4 : species === 'vulture' ? 5 : 7;

    setGameState({
      mode: 'story',
      currentRoomId: startRoom.id,
      karma: 1,
      maxKarma: 5,
      foodPips: 0,
      maxFoodPips: pipsMax,
      pipsNeededToSave: pipsToSave,
      cycleTimeRemaining: 220,
      cycleTotalDuration: 220,
      rainIntensity: 0,
      isRaining: false,
      isSheltered: false,
      isDead: false,
      cycleCount: 1,
      playableSpecies: species,
      slugcatType,
      score: 0,
      paused: false,
      debugIK: false,
      showHitboxes: false,
      godMode: false,
      infiniteRainTime: false,
    });

    const pSpawn = startRoom.spawns.find((s) => s.type === 'slugcat') || { x: 120, y: 300 };

    // Reset player species
    playerSlugcatRef.current = null;
    playerLizardRef.current = null;
    playerVultureRef.current = null;
    playerMirosBirdRef.current = null;

    if (species === 'lizard') {
      playerLizardRef.current = new Lizard('player_liz', pSpawn.x, pSpawn.y, 'green');
    } else if (species === 'vulture') {
      playerVultureRef.current = new Vulture('player_vult', pSpawn.x, pSpawn.y - 120);
    } else if (species === 'miros_bird') {
      playerMirosBirdRef.current = new MirosBird('player_miros', pSpawn.x, pSpawn.y);
    } else {
      playerSlugcatRef.current = new Slugcat(pSpawn.x, pSpawn.y, slugcatType);
    }

    loadRoomEntities(startRoom);
    setScreen('playing');
  };

  const loadRoomEntities = (room: LevelRoom) => {
    const lizards: Lizard[] = [];
    const vultures: Vulture[] = [];
    const squads: SlugcatSquad[] = [];
    const batflies: Batfly[] = [];
    const items: ItemEntity[] = [];

    let entId = 1;

    for (const sp of room.spawns) {
      if (sp.type.startsWith('lizard_')) {
        const lizType = sp.type.replace('lizard_', '') as any;
        lizards.push(new Lizard(`liz_${entId++}`, sp.x, sp.y, lizType));
      } else if (sp.type === 'vulture') {
        vultures.push(new Vulture(`vult_${entId++}`, sp.x, sp.y));
      } else if (sp.type === 'slugcat_squad') {
        squads.push(new SlugcatSquad(sp.x, sp.y, 3));
      } else if (sp.type === 'batfly') {
        batflies.push(new Batfly(`bat_${entId++}`, sp.x, sp.y));
      } else if (sp.type === 'fruit' || sp.type === 'spear' || sp.type === 'rock') {
        items.push(new ItemEntity(`item_${entId++}`, sp.type, sp.x, sp.y));
      }
    }

    aiLizardsRef.current = lizards;
    aiVulturesRef.current = vultures;
    slugcatSquadsRef.current = squads;
    batfliesRef.current = batflies;
    itemsRef.current = items;

    if (room.waterLevel !== undefined) {
      waterSimRef.current = new WaterSimulation(room.width * room.tileSize, room.waterLevel, 12);
    } else {
      waterSimRef.current = null;
    }
  };

  const switchRoom = (targetRoomId: string, spawnPos: Vector2) => {
    if (!map) return;
    const room = map.rooms.find((r) => r.id === targetRoomId);
    if (!room) return;

    setCurrentRoom(room);
    setGameState((prev) => ({ ...prev, currentRoomId: room.id }));

    const sp = playerSpeciesRef.current;
    if (sp === 'lizard' && playerLizardRef.current) playerLizardRef.current.pos = { ...spawnPos };
    if (sp === 'vulture' && playerVultureRef.current) playerVultureRef.current.pos = { ...spawnPos };
    if (sp === 'miros_bird' && playerMirosBirdRef.current) playerMirosBirdRef.current.pos = { ...spawnPos };
    if (sp === 'slugcat' && playerSlugcatRef.current) playerSlugcatRef.current.pos = { ...spawnPos };

    loadRoomEntities(room);
  };

  // Keyboard Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyA' || code === 'ArrowLeft') keysRef.current.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') keysRef.current.right = true;
      if (code === 'KeyW' || code === 'ArrowUp') keysRef.current.up = true;
      if (code === 'KeyS' || code === 'ArrowDown') keysRef.current.down = true;
      if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') keysRef.current.jump = true;

      if (code === 'KeyJ' || code === 'KeyX') {
        keysRef.current.throw = true;
        handleActionKey();
      }

      if (code === 'KeyK' || code === 'KeyZ') {
        keysRef.current.pickup = true;
        handleBiteEatKey();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyA' || code === 'ArrowLeft') keysRef.current.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') keysRef.current.right = false;
      if (code === 'KeyW' || code === 'ArrowUp') keysRef.current.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') keysRef.current.down = false;
      if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') keysRef.current.jump = false;
      if (code === 'KeyJ' || code === 'KeyX') keysRef.current.throw = false;
      if (code === 'KeyK' || code === 'KeyZ') keysRef.current.pickup = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [currentRoom]);

  // Primary Species Action (Beak snap / Tongue snap / Throw)
  const handleActionKey = () => {
    const sp = playerSpeciesRef.current;
    soundEngine.playThrowSound();

    if (sp === 'slugcat' && playerSlugcatRef.current) {
      const slug = playerSlugcatRef.current;
      let itemToThrow: ItemEntity | null = null;
      if (slug.rightHandItem) {
        itemToThrow = itemsRef.current.find((i) => i.id === slug.rightHandItem?.id) || null;
        slug.rightHandItem = null;
      } else if (slug.leftHandItem) {
        itemToThrow = itemsRef.current.find((i) => i.id === slug.leftHandItem?.id) || null;
        slug.leftHandItem = null;
      }

      if (itemToThrow) {
        const throwDir = { x: slug.facing, y: keysRef.current.up ? -0.5 : keysRef.current.down ? 0.5 : 0 };
        itemToThrow.throw(slug.chest, throwDir, 20);
      }
    }
  };

  // Secondary Species Action (Bite / Eat)
  const handleBiteEatKey = () => {
    const pPos = getPlayerPos();

    // Check prey nearby for Lizard or Vulture or Miros Bird bite
    for (const bat of batfliesRef.current) {
      if (!bat.isDead && Math.hypot(pPos.x - bat.pos.x, pPos.y - bat.pos.y) < 36) {
        bat.isDead = true;
        soundEngine.playEatSound();
        setGameState((prev) => ({ ...prev, foodPips: Math.min(prev.maxFoodPips, prev.foodPips + 1) }));
        return;
      }
    }

    for (const item of itemsRef.current) {
      if (item.type === 'fruit' && Math.hypot(pPos.x - item.pos.x, pPos.y - item.pos.y) < 32) {
        soundEngine.playEatSound();
        setGameState((prev) => ({ ...prev, foodPips: Math.min(prev.maxFoodPips, prev.foodPips + 1) }));
        itemsRef.current = itemsRef.current.filter((i) => i.id !== item.id);
        return;
      }
    }
  };

  // Main Loop
  useEffect(() => {
    if (screen !== 'playing') return;

    let animId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      if (!gameState.paused && currentRoom) {
        // Cycle Timer & Rain Intensity
        setGameState((prev) => {
          if (prev.isDead || prev.isSheltered) return prev;

          const newTime = Math.max(0, prev.cycleTimeRemaining - dt);
          const isRaining = newTime <= 0;
          const rainIntensity = isRaining ? Math.min(1.0, prev.rainIntensity + dt * 0.1) : 0;

          if (isRaining) {
            soundEngine.setRainIntensity(rainIntensity);
          }

          return {
            ...prev,
            cycleTimeRemaining: newTime,
            isRaining,
            rainIntensity,
          };
        });

        const pPos = getPlayerPos();
        const sp = playerSpeciesRef.current;

        // Player Update
        if (sp === 'lizard' && playerLizardRef.current) {
          playerLizardRef.current.update(
            { x: playerLizardRef.current.pos.x + (keysRef.current.right ? 100 : keysRef.current.left ? -100 : 0), y: playerLizardRef.current.pos.y },
            currentRoom,
            dt
          );
        } else if (sp === 'vulture' && playerVultureRef.current) {
          playerVultureRef.current.update(
            {
              left: keysRef.current.left,
              right: keysRef.current.right,
              up: keysRef.current.up,
              down: keysRef.current.down,
              flap: keysRef.current.jump,
              attack: keysRef.current.throw,
            },
            currentRoom,
            dt
          );
        } else if (sp === 'miros_bird' && playerMirosBirdRef.current) {
          playerMirosBirdRef.current.update(
            {
              left: keysRef.current.left,
              right: keysRef.current.right,
              up: keysRef.current.up,
              down: keysRef.current.down,
              sprint: keysRef.current.jump,
              attack: keysRef.current.throw,
            },
            currentRoom,
            dt
          );
        } else if (sp === 'slugcat' && playerSlugcatRef.current) {
          playerSlugcatRef.current.update(keysRef.current, currentRoom, dt);
        }

        // Room Transitions
        if (pPos.x < 15) {
          const conn = currentRoom.connections.find((c) => c.direction === 'left');
          if (conn) switchRoom(conn.targetRoomId, conn.spawnPos);
        } else if (pPos.x > currentRoom.width * currentRoom.tileSize - 15) {
          const conn = currentRoom.connections.find((c) => c.direction === 'right');
          if (conn) switchRoom(conn.targetRoomId, conn.spawnPos);
        }

        // Hibernation / Burrow / Sky Shaft Resting check
        if (gameState.foodPips >= gameState.pipsNeededToSave && !gameState.isSheltered) {
          if (currentRoom.shelter) {
            const sh = currentRoom.shelter;
            if (pPos.x >= sh.x && pPos.x <= sh.x + sh.width && pPos.y >= sh.y && pPos.y <= sh.y + sh.height) {
              setGameState((prev) => ({ ...prev, isSheltered: true }));
              sh.doorClosed = true;
            }
          }
          if (sp === 'lizard' && currentRoom.burrowDens) {
            for (const b of currentRoom.burrowDens) {
              if (pPos.x >= b.x && pPos.x <= b.x + b.width && pPos.y >= b.y && pPos.y <= b.y + b.height) {
                setGameState((prev) => ({ ...prev, isSheltered: true }));
              }
            }
          }
          if (sp === 'vulture' && currentRoom.skyShafts) {
            for (const s of currentRoom.skyShafts) {
              if (pPos.x >= s.x && pPos.x <= s.x + s.width && pPos.y <= s.y + s.height) {
                setGameState((prev) => ({ ...prev, isSheltered: true }));
              }
            }
          }
        }

        // Rain storm damage check
        if (gameState.isRaining && gameState.rainIntensity > 0.85 && !currentRoom.shelter) {
          setGameState((prev) => ({ ...prev, isDead: true }));
          setCauseOfDeath('Drowned and crushed by torrential rain storm!');
        }

        // AI Lizards (with Lizard vs Lizard Territorial Fights!)
        aiLizardsRef.current.forEach((liz) => {
          const lizRes = liz.update(pPos, currentRoom, dt, aiLizardsRef.current);
          if (lizRes.bitPlayer) {
            setGameState((prev) => ({ ...prev, isDead: true }));
            setCauseOfDeath(`Killed by wild ${liz.config.name}!`);
          }
        });

        // AI Vultures
        aiVulturesRef.current.forEach((vult) => {
          vult.update({ left: false, right: false, up: false, down: false, flap: Math.random() < 0.2, attack: false }, currentRoom, dt);
        });

        // AI Sentient Nomadic Slugcat Squads
        slugcatSquadsRef.current.forEach((squad) => {
          squad.update(pPos, sp, currentRoom, itemsRef.current, dt, (spearPos, spearVel, damage) => {
            // Spawn thrown spear from AI Slugcat
            const thrownSpear = new ItemEntity(`ai_spear_${Date.now()}`, 'spear', spearPos.x, spearPos.y);
            thrownSpear.vel = spearVel;
            itemsRef.current.push(thrownSpear);

            // Check if spear hits player
            const dist = Math.hypot(pPos.x - spearPos.x, pPos.y - spearPos.y);
            if (dist < 35) {
              soundEngine.playLizardHiss();
              setGameState((prev) => ({ ...prev, isDead: true }));
              setCauseOfDeath('Impaled by a Sentient Nomadic Slugcat Squad spear!');
            }
          });
        });

        // Batflies
        batfliesRef.current.forEach((bat) => bat.update(pPos, currentRoom, dt));

        // Items update & Spear collisions
        itemsRef.current.forEach((item) => {
          item.update(currentRoom, dt);
        });

        // Water simulation
        if (waterSimRef.current) {
          waterSimRef.current.update();
        }
      }

      renderCanvas();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [screen, currentRoom, gameState.paused, gameState.isRaining]);

  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !currentRoom) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    const W = canvas.width;
    const H = canvas.height;
    const pPos = getPlayerPos();

    const roomW = currentRoom.width * currentRoom.tileSize;
    const roomH = currentRoom.height * currentRoom.tileSize;

    const offsetX = Math.max(0, Math.min(roomW - W, pPos.x - W / 2));
    const offsetY = Math.max(0, Math.min(roomH - H, pPos.y - H / 2));

    ctx.save();
    ctx.fillStyle = map?.bgColor || '#14171a';
    ctx.fillRect(0, 0, W, H);

    ctx.translate(-offsetX, -offsetY);

    // Background Props
    if (currentRoom.backgroundProps) {
      ctx.fillStyle = '#232730';
      ctx.strokeStyle = '#2c313c';
      ctx.lineWidth = 4;
      for (const prop of currentRoom.backgroundProps) {
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 20 * prop.scale, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Sky Shaft Openings (Top clouds)
    if (currentRoom.skyShafts) {
      for (const sky of currentRoom.skyShafts) {
        ctx.fillStyle = 'rgba(120, 140, 180, 0.25)';
        ctx.fillRect(sky.x, sky.y, sky.width, sky.height);
        ctx.strokeStyle = '#708090';
        ctx.strokeRect(sky.x, sky.y, sky.width, sky.height);
      }
    }

    // Burrow Dens (Subterranean entrances)
    if (currentRoom.burrowDens) {
      for (const b of currentRoom.burrowDens) {
        ctx.fillStyle = '#090a0f';
        ctx.fillRect(b.x, b.y, b.width, b.height);
        ctx.strokeStyle = '#27ae60';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, b.y, b.width, b.height);
      }
    }

    // Poles
    ctx.strokeStyle = map?.pipeColor || '#8a5d3b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const pole of currentRoom.poles) {
      ctx.beginPath();
      ctx.moveTo(pole.x1, pole.y1);
      ctx.lineTo(pole.x2, pole.y2);
      ctx.stroke();
    }

    // Shelter
    if (currentRoom.shelter) {
      const sh = currentRoom.shelter;
      ctx.fillStyle = '#111318';
      ctx.fillRect(sh.x, sh.y, sh.width, sh.height);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.strokeRect(sh.x, sh.y, sh.width, sh.height);
      if (sh.doorClosed) {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(sh.x, sh.y, sh.width, 16);
      }
    }

    // Level Tiles
    const tileSize = currentRoom.tileSize;
    ctx.fillStyle = map?.tileColor || '#2d333b';
    ctx.strokeStyle = '#1a1d24';
    ctx.lineWidth = 1;

    for (let gy = 0; gy < currentRoom.height; gy++) {
      for (let gx = 0; gx < currentRoom.width; gx++) {
        if (currentRoom.tiles[gy][gx] === 1) {
          ctx.fillRect(gx * tileSize, gy * tileSize, tileSize, tileSize);
          ctx.strokeRect(gx * tileSize, gy * tileSize, tileSize, tileSize);
        }
      }
    }

    // Batflies
    batfliesRef.current.forEach((bat) => bat.draw(ctx));

    // Items
    itemsRef.current.forEach((item) => item.draw(ctx));

    // AI Lizards
    aiLizardsRef.current.forEach((liz) => liz.draw(ctx, gameState.debugIK));

    // AI Vultures
    aiVulturesRef.current.forEach((vult) => vult.draw(ctx, gameState.debugIK));

    // AI Sentient Nomadic Slugcat Squads
    slugcatSquadsRef.current.forEach((squad) => squad.draw(ctx, gameState.debugIK));

    // Player Entity
    const sp = playerSpeciesRef.current;
    if (sp === 'lizard' && playerLizardRef.current) playerLizardRef.current.draw(ctx, gameState.debugIK);
    if (sp === 'vulture' && playerVultureRef.current) playerVultureRef.current.draw(ctx, gameState.debugIK);
    if (sp === 'miros_bird' && playerMirosBirdRef.current) playerMirosBirdRef.current.draw(ctx, gameState.debugIK);
    if (sp === 'slugcat' && playerSlugcatRef.current) playerSlugcatRef.current.draw(ctx, gameState.debugIK);

    // Water Surface
    if (waterSimRef.current && currentRoom.waterLevel) {
      ctx.fillStyle = 'rgba(22, 160, 133, 0.5)';
      ctx.beginPath();
      ctx.moveTo(0, roomH);
      const sim = waterSimRef.current;
      for (let i = 0; i < sim.heights.length; i++) {
        const wx = i * sim.spacing;
        const wy = sim.yLevel + sim.heights[i];
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(roomW, roomH);
      ctx.closePath();
      ctx.fill();
    }

    // Torrential Rain Overlay
    if (gameState.isRaining) {
      ctx.fillStyle = `rgba(180, 210, 240, ${gameState.rainIntensity * 0.4})`;
      for (let r = 0; r < 120; r++) {
        const rx = offsetX + Math.random() * W;
        const ry = offsetY + Math.random() * H;
        ctx.fillRect(rx, ry, 2, 18);
      }
    }

    ctx.restore();
  };

  const handleNextCycle = () => {
    if (!map) return;
    const startRoom = map.rooms[0];

    setGameState((prev) => ({
      ...prev,
      cycleCount: prev.cycleCount + 1,
      karma: Math.min(prev.maxKarma, prev.karma + 1),
      foodPips: 0,
      cycleTimeRemaining: 220,
      rainIntensity: 0,
      isRaining: false,
      isSheltered: false,
      isDead: false,
    }));

    setCurrentRoom(startRoom);
    loadRoomEntities(startRoom);
  };

  const handleRetryCycle = () => {
    if (!map || !currentRoom) return;

    setGameState((prev) => ({
      ...prev,
      isDead: false,
      cycleTimeRemaining: 220,
      rainIntensity: 0,
      isRaining: false,
    }));

    loadRoomEntities(currentRoom);
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-sans select-none">
      {screen === 'menu' && <Menu onStartGame={handleStartGame} />}

      {screen === 'playing' && (
        <>
          <canvas ref={canvasRef} className="block w-full h-full bg-slate-950" />

          <HUD
            gameState={gameState}
            leftHandItem={playerSlugcatRef.current?.leftHandItem || null}
            rightHandItem={playerSlugcatRef.current?.rightHandItem || null}
            backItem={playerSlugcatRef.current?.backItem || null}
            mirosHeat={playerMirosBirdRef.current?.heatMeter}
            mirosOverheated={playerMirosBirdRef.current?.isOverheated}
            vultureStamina={playerVultureRef.current?.stamina}
            vultureHasMask={playerVultureRef.current?.hasMask}
            onTogglePause={() => setGameState((p) => ({ ...p, paused: !p.paused }))}
            onOpenControls={() => setShowGuide(true)}
            onRestart={handleRetryCycle}
            regionName={map?.regionName || 'Unknown Region'}
          />

          <ControlsGuideModal isOpen={showGuide} onClose={() => setShowGuide(false)} />

          {gameState.isSheltered && (
            <HibernationModal
              gameState={gameState}
              onNextCycle={handleNextCycle}
              onMainMenu={() => setScreen('menu')}
            />
          )}

          {gameState.isDead && (
            <GameOverModal
              gameState={gameState}
              causeOfDeath={causeOfDeath}
              onRetry={handleRetryCycle}
              onMainMenu={() => setScreen('menu')}
            />
          )}
        </>
      )}
    </div>
  );
}
