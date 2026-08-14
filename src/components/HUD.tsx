import React from 'react';
import { GameState, Item } from '../types';
import { SLUGCAT_CONFIGS } from '../entities/Slugcat';
import { Pause, Play, HelpCircle, Volume2, VolumeX, RotateCcw } from 'lucide-react';

interface HUDProps {
  gameState: GameState;
  leftHandItem: Item | null;
  rightHandItem: Item | null;
  backItem: Item | null;
  mirosHeat?: number;
  mirosOverheated?: boolean;
  vultureStamina?: number;
  vultureHasMask?: boolean;
  onTogglePause: () => void;
  onOpenControls: () => void;
  onRestart: () => void;
  regionName: string;
}

export const HUD: React.FC<HUDProps> = ({
  gameState,
  leftHandItem,
  rightHandItem,
  backItem,
  mirosHeat = 0,
  mirosOverheated = false,
  vultureStamina = 100,
  vultureHasMask = true,
  onTogglePause,
  onOpenControls,
  onRestart,
  regionName,
}) => {
  // Calculate Rain Cycle progress (1.0 to 0.0)
  const cycleRatio = Math.max(0, gameState.cycleTimeRemaining / gameState.cycleTotalDuration);
  const minutes = Math.floor(gameState.cycleTimeRemaining / 60);
  const seconds = Math.floor(gameState.cycleTimeRemaining % 60);

  const speciesName =
    gameState.playableSpecies === 'lizard'
      ? 'Green Lizard (Easy)'
      : gameState.playableSpecies === 'vulture'
      ? 'Apex Vulture (Medium)'
      : 'Miros Cyber-Bird (Hard)';

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-6 font-mono select-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between">
        {/* Left: Karma Symbol & Food Pips */}
        <div className="flex items-center gap-4 bg-slate-900/80 backdrop-blur-md border border-slate-800 p-3 rounded-2xl pointer-events-auto shadow-xl">
          {/* Karma Symbol Icon */}
          <div className="relative w-12 h-12 flex items-center justify-center bg-slate-950 border border-amber-500/40 rounded-full text-amber-400 font-bold text-xs shadow-inner">
            <span className="font-serif">Karma {gameState.karma}</span>
            <svg className="absolute inset-0 w-full h-full p-1 -rotate-90" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#334155" strokeWidth="2" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeDasharray={`${(gameState.karma / gameState.maxKarma) * 97} 100`}
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Food Pip Trackers */}
          <div className="flex flex-col gap-1">
            <div className="text-[10px] text-slate-400 uppercase tracking-widest">
              Prey Pips ({gameState.foodPips} / {gameState.maxFoodPips})
            </div>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: gameState.maxFoodPips }).map((_, i) => {
                const isFilled = i < gameState.foodPips;
                const isThreshold = i === gameState.pipsNeededToSave - 1;

                return (
                  <div
                    key={i}
                    className={`relative w-4 h-4 rounded-full border transition-all duration-300 ${
                      isFilled
                        ? 'bg-amber-400 border-amber-300 shadow-md shadow-amber-500/50 scale-105'
                        : 'bg-slate-950 border-slate-700'
                    }`}
                  >
                    {isThreshold && (
                      <div className="absolute -right-1 top-0 bottom-0 w-0.5 bg-slate-400 opacity-60" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center: Species Biological Gauge (Heat / Flight Stamina) */}
        <div className="flex flex-col items-center bg-slate-900/80 backdrop-blur-md border border-slate-800 px-6 py-2.5 rounded-2xl pointer-events-auto shadow-xl">
          {gameState.playableSpecies === 'miros_bird' && (
            <div className="flex flex-col items-center gap-1 min-w-[160px]">
              <div className="flex items-center justify-between w-full text-[10px] font-bold">
                <span className={mirosOverheated ? 'text-red-500 animate-pulse' : 'text-amber-400'}>
                  {mirosOverheated ? '🔥 OVERHEATED - VENTING STEAM' : 'CORE TEMPERATURE'}
                </span>
                <span className="text-slate-300">{Math.round(mirosHeat)}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-950 border border-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    mirosOverheated
                      ? 'bg-red-600 animate-pulse'
                      : mirosHeat > 70
                      ? 'bg-orange-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, mirosHeat)}%` }}
                />
              </div>
            </div>
          )}

          {gameState.playableSpecies === 'vulture' && (
            <div className="flex flex-col items-center gap-1 min-w-[160px]">
              <div className="flex items-center justify-between w-full text-[10px] font-bold">
                <span className="text-amber-400">FLIGHT WING STAMINA</span>
                <span className="text-slate-300">{Math.round(vultureStamina)}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-950 border border-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    vultureStamina < 25 ? 'bg-red-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.min(100, vultureStamina)}%` }}
                />
              </div>
              <div className="text-[9px] text-slate-400">
                MASK STATUS: {vultureHasMask ? 'INTACT (PROTECTED)' : 'DESTROYED (VULNERABLE)'}
              </div>
            </div>
          )}

          {gameState.playableSpecies === 'lizard' && (
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
                SUBTERRANEAN BURROW HUNTER
              </span>
              <span className="text-[10px] text-slate-400">
                Wall Crawl • Sticky Tongue • Territory Frill Flash
              </span>
            </div>
          )}

          {/* Cycle Timer */}
          <div className="flex items-center gap-2 mt-1 pt-1 border-t border-slate-800/80 w-full justify-center">
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                gameState.isRaining
                  ? 'bg-red-500 animate-ping'
                  : cycleRatio < 0.25
                  ? 'bg-amber-500 animate-pulse'
                  : 'bg-emerald-500'
              }`}
            />
            <span className="text-[11px] text-slate-300 font-bold tracking-widest">
              RAIN IN: {minutes}:{seconds < 10 ? `0${seconds}` : seconds}
            </span>
          </div>
        </div>

        {/* Right: Quick Controls & Options */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onOpenControls}
            className="p-3 bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition cursor-pointer shadow-lg"
            title="Controls Guide"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
          <button
            onClick={onRestart}
            className="p-3 bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition cursor-pointer shadow-lg"
            title="Restart Map"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            onClick={onTogglePause}
            className="p-3 bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition cursor-pointer shadow-lg"
            title="Pause Game"
          >
            {gameState.paused ? <Play className="w-5 h-5 text-emerald-400" /> : <Pause className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Bottom Bar: Region Title */}
      <div className="flex items-end justify-between">
        <div className="text-left">
          <h2 className="text-lg font-bold text-slate-200 uppercase tracking-widest font-serif drop-shadow">
            {regionName}
          </h2>
          <p className="text-xs text-slate-500 font-mono">
            Cycle #{gameState.cycleCount} • {speciesName}
          </p>
        </div>
      </div>
    </div>
  );
};
