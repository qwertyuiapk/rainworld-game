import React from 'react';
import { GameState } from '../types';
import { Skull, RotateCcw, Home } from 'lucide-react';

interface Props {
  gameState: GameState;
  causeOfDeath: string;
  onRetry: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<Props> = ({ causeOfDeath, onRetry, onMainMenu }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 font-mono select-none">
      <div className="bg-slate-900 border border-red-900/50 rounded-3xl max-w-md w-full p-8 text-slate-100 shadow-2xl text-center relative overflow-hidden">
        {/* Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-red-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-red-950/80 border border-red-700/50 flex items-center justify-center text-red-500 mb-4 shadow-lg shadow-red-950/80">
            <Skull className="w-8 h-8" />
          </div>

          <h2 className="text-3xl font-extrabold uppercase tracking-widest font-serif mb-1 text-red-400">
            CYCLE LOST
          </h2>
          <p className="text-xs text-slate-400 font-mono tracking-wider mb-6">
            {causeOfDeath || 'Claimed by the unrelenting ecosystem.'}
          </p>

          <button
            onClick={onRetry}
            className="w-full py-4 bg-red-600 hover:bg-red-500 text-slate-100 font-bold text-lg rounded-2xl shadow-xl shadow-red-950/60 flex items-center justify-center gap-3 transition hover:scale-[1.02] cursor-pointer mb-3"
          >
            <RotateCcw className="w-5 h-5" />
            RETRY CYCLE
          </button>

          <button
            onClick={onMainMenu}
            className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-2xl transition cursor-pointer flex items-center justify-center gap-2 text-sm"
          >
            <Home className="w-4 h-4" />
            CREATURE MENU
          </button>
        </div>
      </div>
    </div>
  );
};
