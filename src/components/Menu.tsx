import React, { useState } from 'react';
import { PlayableSpecies, SlugcatType, RegionId } from '../types';
import { Shield, Zap, Flame, Compass, Play, RefreshCw, Feather, Crosshair, Sparkles } from 'lucide-react';
import { soundEngine } from '../engine/audio';

interface MenuProps {
  onStartGame: (species: PlayableSpecies, slugcatType: SlugcatType, region: RegionId, seed: number) => void;
}

export const Menu: React.FC<MenuProps> = ({ onStartGame }) => {
  const [selectedSpecies, setSelectedSpecies] = useState<PlayableSpecies>('lizard');
  const [selectedSlugcat, setSelectedSlugcat] = useState<SlugcatType>('survivor');
  const [selectedRegion, setSelectedRegion] = useState<RegionId>('outskirts');
  const [seed, setSeed] = useState<number>(Math.floor(Math.random() * 899999 + 100000));

  const speciesList: {
    id: PlayableSpecies;
    name: string;
    difficulty: string;
    tag: string;
    tagColor: string;
    color: string;
    icon: React.ReactNode;
    description: string;
    specialAbility: string;
    homeType: string;
    foodPips: number;
  }[] = [
    {
      id: 'lizard',
      name: 'The Lizard',
      difficulty: 'EASY',
      tag: 'SUBTERRANEAN HUNTER',
      tagColor: 'bg-emerald-900/60 text-emerald-300 border-emerald-600',
      color: '#27ae60',
      icon: <Crosshair className="w-5 h-5 text-emerald-400" />,
      description: 'Crawls walls, climbs poles, snaps sticky tongue, and engages rival lizards in territorial head-crest frill fights. Retreats into subterranean burrow dens during rains.',
      specialAbility: 'Sticky Tongue, Jaw Bite & Territory Frill Flash',
      homeType: 'Subterranean Burrow Dens',
      foodPips: 4,
    },
    {
      id: 'vulture',
      name: 'The Vulture',
      difficulty: 'MEDIUM',
      tag: 'APEX SKY PREDATOR',
      tagColor: 'bg-amber-900/60 text-amber-300 border-amber-600',
      color: '#e67e22',
      icon: <Feather className="w-5 h-5 text-amber-400" />,
      description: 'Sails through open sky shafts on giant procedural feather wings. Flapping wings consumes flight stamina; drops down to skewer prey with harpoon beak thrusts.',
      specialAbility: 'Harpoon Beak, Wing Stamina & Chitin Mask',
      homeType: 'Sky Shaft Cloud Roosts',
      foodPips: 5,
    },
    {
      id: 'miros_bird',
      name: 'The Miros Bird',
      difficulty: 'HARD',
      tag: 'SCISSOR CYBER-RUNNER',
      tagColor: 'bg-red-900/60 text-red-300 border-red-600',
      color: '#e74c3c',
      icon: <Zap className="w-5 h-5 text-red-400" />,
      description: 'Hyper-fast metallic runner hunting in pack herds. Sprinting and scissor attacks build heat; reaching 100% heat causes steam venting overheat stun.',
      specialAbility: 'Scissor Snaps, Pack Herds & Heat Management',
      homeType: 'Subterranean Caverns',
      foodPips: 7,
    },
  ];

  const handleLaunch = () => {
    soundEngine.init();
    onStartGame(selectedSpecies, selectedSlugcat, selectedRegion, seed);
  };

  const handleRerollSeed = () => {
    setSeed(Math.floor(Math.random() * 899999 + 100000));
  };

  const currentConfig = speciesList.find((s) => s.id === selectedSpecies)!;

  return (
    <div className="relative w-full h-screen bg-[#0b0d12] text-slate-100 flex flex-col justify-between overflow-hidden font-sans select-none">
      <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-700 via-slate-900 to-black" />

      {/* Header */}
      <header className="relative z-10 pt-6 pb-2 text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-widest text-slate-100 uppercase font-serif drop-shadow-md">
          RAIN WORLD: SPECIES ECOSYSTEM
        </h1>
        <p className="text-xs md:text-sm text-slate-400 tracking-wider mt-1 font-mono uppercase">
          Playable Species • Hidden Sky & Burrow Lives • Sentient Nomad Slugcat Squads
        </p>
      </header>

      {/* Main Selection */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto">
        {/* Left: Playable Species Grid */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest font-mono mb-1">
            Select Your Playable Species:
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {speciesList.map((spec) => {
              const isSelected = selectedSpecies === spec.id;
              return (
                <button
                  key={spec.id}
                  onClick={() => setSelectedSpecies(spec.id)}
                  className={`relative p-4 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between h-40 cursor-pointer overflow-hidden ${
                    isSelected
                      ? 'bg-slate-800/90 border-slate-300 shadow-xl shadow-slate-950/80 ring-2 ring-slate-400 scale-[1.02]'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-600 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="absolute top-0 left-0 right-0 h-1.5" style={{ backgroundColor: spec.color }} />

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        {spec.icon}
                        <span className="font-bold text-base text-slate-100">{spec.name}</span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-300">
                          {spec.difficulty}
                        </span>
                      </div>
                      <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded border ${spec.tagColor}`}>
                        {spec.tag}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">{spec.description}</p>
                  </div>

                  <div className="font-mono text-[11px] text-slate-300 mt-1">
                    Ability: <span className="font-bold text-slate-100">{spec.specialAbility}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Species & Region Configuration */}
        <div className="lg:col-span-5 bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div>
                <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">Playable Species</span>
                <h3 className="text-2xl font-bold" style={{ color: currentConfig.color }}>
                  {currentConfig.name}
                </h3>
              </div>
              <div
                className="w-12 h-12 rounded-full border-2 border-slate-700 flex items-center justify-center shadow-inner"
                style={{ backgroundColor: currentConfig.color }}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-slate-900" />
              </div>
            </div>

            {/* Spec Details */}
            <div className="grid grid-cols-2 gap-3 text-xs font-mono mb-5">
              <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                <span className="text-slate-500 block mb-0.5">Primary Home</span>
                <span className="text-sm font-bold text-slate-200">{currentConfig.homeType}</span>
              </div>
              <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                <span className="text-slate-500 block mb-0.5">Special Action</span>
                <span className="text-sm font-bold text-slate-200">{currentConfig.specialAbility}</span>
              </div>
            </div>

            {/* Region Biome Picker */}
            <div className="mb-5">
              <label className="text-xs font-mono text-slate-400 block mb-2">Select Starting Region:</label>
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                {(
                  [
                    { id: 'outskirts', label: 'Outskirts Ruins' },
                    { id: 'industrial', label: 'Industrial Complex' },
                    { id: 'drainage', label: 'Drainage Floods' },
                    { id: 'canopy', label: 'Chimney Canopy' },
                  ] as { id: RegionId; label: string }[]
                ).map((reg) => (
                  <button
                    key={reg.id}
                    onClick={() => setSelectedRegion(reg.id)}
                    className={`py-2 px-3 rounded-lg border text-left cursor-pointer transition ${
                      selectedRegion === reg.id
                        ? 'bg-slate-800 border-slate-400 text-slate-100 font-bold'
                        : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {reg.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Seed Randomizer */}
            <div className="flex items-center justify-between bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-xs font-mono mb-5">
              <div>
                <span className="text-slate-500 block">World Map Seed</span>
                <span className="text-slate-200 font-bold">#{seed}</span>
              </div>
              <button
                onClick={handleRerollSeed}
                className="p-2 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded-md transition"
                title="Generate New Seed"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Launch Button */}
          <button
            onClick={handleLaunch}
            className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-lg rounded-xl shadow-lg shadow-emerald-950/60 flex items-center justify-center gap-3 transition-all duration-200 hover:scale-[1.02] cursor-pointer"
          >
            <Play className="w-6 h-6 fill-current" />
            DROP IN AS {currentConfig.name.toUpperCase()}
          </button>
        </div>
      </main>

      {/* Footer controls hint */}
      <footer className="relative z-10 py-3 text-center font-mono text-xs text-slate-500 border-t border-slate-900">
        Controls: [A/D] Walk/Fly • [W] Soar/Climb • [S] Crawl/Dive • [J] Snap Beak/Tongue/Throw • [K] Bite/Eat • [Space] Map
      </footer>
    </div>
  );
};
