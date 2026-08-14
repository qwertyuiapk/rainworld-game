import React from 'react';
import { X, Crosshair, Shield, Zap, Sparkles } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const ControlsGuideModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-mono select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 text-slate-200 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-slate-800 pb-4 mb-5">
          <Sparkles className="w-6 h-6 text-amber-400" />
          <h2 className="text-xl font-bold uppercase tracking-wider text-slate-100 font-serif">
            Rain World Guide & Procedural IK Physics
          </h2>
        </div>

        {/* Controls Grid */}
        <div className="space-y-6 text-sm">
          <div>
            <h3 className="text-xs font-bold uppercase text-amber-400 tracking-wider mb-3">
              1. Keyboard Controls
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 flex justify-between">
                <span className="text-slate-400">Move Left / Right</span>
                <span className="font-bold text-slate-200">[ A / D ] or [ ← / → ]</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 flex justify-between">
                <span className="text-slate-400">Climb Pole / Jump</span>
                <span className="font-bold text-slate-200">[ W ] or [ ↑ ]</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 flex justify-between">
                <span className="text-slate-400">Crawl / Pounce Charge</span>
                <span className="font-bold text-slate-200">[ S ] or [ ↓ ]</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 flex justify-between">
                <span className="text-slate-400">Super Pounce Jump</span>
                <span className="font-bold text-slate-200">Hold [ S ] + [ W ]</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 flex justify-between">
                <span className="text-slate-400">Throw Spear / Rock</span>
                <span className="font-bold text-slate-200">[ J ] or [ X ]</span>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 flex justify-between">
                <span className="text-slate-400">Pick Up / Eat Food</span>
                <span className="font-bold text-slate-200">[ K ] or [ Z ]</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase text-amber-400 tracking-wider mb-2">
              2. Procedural Animation Mechanics
            </h3>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300">
              <li>
                <strong className="text-slate-100">Inverse Kinematics (IK) Limbs:</strong> Creature arms and 4-legged lizard stepping automatically adapt to terrain angles using 2-segment trigonometry.
              </li>
              <li>
                <strong className="text-slate-100">Verlet Tail Physics & FABRIK:</strong> Multi-segment spine nodes dynamically bend, twist, and lag behind physics movement.
              </li>
              <li>
                <strong className="text-slate-100">Spear Wall Pinning:</strong> Thrown spears that strike solid walls embed permanently, forming climbable poles to reach high areas!
              </li>
              <li>
                <strong className="text-slate-100">Lizard Species AI:</strong> Pink & Blue Lizards can climb vertical poles. White Lizards blend into background camouflage.
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase text-amber-400 tracking-wider mb-2">
              3. Ecosystem Survival Cycle
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Hunt Batflies or Blue Fruit to fill your food pips before the rain timer runs out! Once you reach the required food threshold, enter the shelter chamber to hibernate safely into the next cycle. Torrential rain will flood the chamber if you stay out too long!
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold rounded-xl transition cursor-pointer"
        >
          GOT IT
        </button>
      </div>
    </div>
  );
};
