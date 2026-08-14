import React from 'react';
import { GameState } from '../types';
import { SLUGCAT_CONFIGS } from '../entities/Slugcat';
import { Moon, ArrowRight, ShieldCheck } from 'lucide-react';
import { soundEngine } from '../engine/audio';

interface Props {
  gameState: GameState;
  onNextCycle: () => void;
  onMainMenu: () => void;
}

export const HibernationModal: React.FC<Props> = ({ gameState, onNextCycle, onMainMenu }) => {
  const cfg = SLUGCAT_CONFIGS[gameState.slugcatType];

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 font-mono select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-8 text-slate-100 shadow-2xl text-center relative overflow-hidden">
        {/* Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 mb-4 shadow-lg shadow-amber-950/50">
            <Moon className="w-8 h-8" />
          </div>

          <h2 className="text-3xl font-extrabold uppercase tracking-widest font-serif mb-1 text-amber-300">
            HIBERNATION SAFE
          </h2>
          <p className="text-xs text-slate-400 font-mono tracking-wider mb-6">
            Cycle #{gameState.cycleCount} Completed
          </p>

          {/* Karma Increase Badge */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 w-full mb-6 flex items-center justify-around">
            <div className="text-left">
              <span className="text-[10px] text-slate-500 uppercase block">Karma Level</span>
              <span className="text-2xl font-bold text-amber-400">Level {gameState.karma}</span>
            </div>
            <ShieldCheck className="w-8 h-8 text-amber-400" />
          </div>

          {/* Stats summary */}
          <div className="grid grid-cols-2 gap-3 w-full text-xs mb-6">
            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
              <span className="text-slate-500 block mb-1">Food Consumed</span>
              <span className="text-base font-bold text-slate-200">{gameState.foodPips} Pips</span>
            </div>
            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
              <span className="text-slate-500 block mb-1">Creature Rig</span>
              <span className="text-base font-bold text-slate-200">{cfg.name}</span>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playHibernationChime();
              onNextCycle();
            }}
            className="w-full py-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-lg rounded-2xl shadow-xl shadow-amber-950/60 flex items-center justify-center gap-3 transition hover:scale-[1.02] cursor-pointer mb-3"
          >
            START CYCLE #{gameState.cycleCount + 1}
            <ArrowRight className="w-5 h-5" />
          </button>

          <button
            onClick={onMainMenu}
            className="text-xs text-slate-500 hover:text-slate-300 transition py-2"
          >
            Return to Creature Select
          </button>
        </div>
      </div>
    </div>
  );
};
