import React from 'react';
import { ParticleShape, HandGesture } from '../types';
import { Camera, Maximize, Circle, Box, Aperture, Activity, Loader2, Hand, X } from 'lucide-react';

interface UIControlsProps {
  onStart: () => void;
  onStop: () => void;
  isConnected: boolean;
  gesture: HandGesture;
  selectedShape: ParticleShape;
  onSelectShape: (shape: ParticleShape) => void;
  selectedColor: string;
  onSelectColor: (color: string) => void;
}

const ShapeIcon = ({ shape }: { shape: ParticleShape }) => {
  switch (shape) {
    case ParticleShape.SPHERE: return <Circle size={18} />;
    case ParticleShape.CUBE: return <Box size={18} />;
    case ParticleShape.TORUS: return <div className="w-4 h-4 border-2 border-current rounded-full" />;
    case ParticleShape.DNA: return <Activity size={18} />;
    case ParticleShape.GALAXY: return <Aperture size={18} />;
    default: return <Circle size={18} />;
  }
};

export const UIControls: React.FC<UIControlsProps> = ({
  onStart,
  onStop,
  isConnected,
  gesture,
  selectedShape,
  onSelectShape,
  selectedColor,
  onSelectColor
}) => {
  
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-6">
      {/* Header */}
      <div className="flex justify-between items-start pointer-events-auto">
        <div>
          <h1 className="text-white text-3xl font-light tracking-tighter mb-1">NEBULA</h1>
          <p className="text-gray-400 text-xs uppercase tracking-widest">Interactive Particle System</p>
        </div>
        
        <button 
            onClick={toggleFullscreen}
            className="text-white/70 hover:text-white transition-colors bg-white/10 p-2 rounded-full backdrop-blur-sm"
            title="Toggle Fullscreen"
        >
            <Maximize size={20} />
        </button>
      </div>

      {/* Connection & Gesture Status (Top Center) */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-auto">
        {!isConnected ? (
          <button 
            onClick={onStart}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full transition-all shadow-lg shadow-blue-900/20 font-medium text-sm"
          >
            <Camera size={16} />
            Start Camera Control
          </button>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <button 
              onClick={onStop}
              className="flex items-center gap-2 px-4 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/30 rounded-full transition-all text-xs backdrop-blur-md"
            >
              <X size={14} />
              Stop Camera
            </button>
            <div className={`
              flex items-center gap-2 px-4 py-2 rounded-full backdrop-blur-md border transition-all duration-300
              ${gesture === HandGesture.OPEN ? 'bg-green-500/20 border-green-500/50 text-green-200' : 
                gesture === HandGesture.CLOSED ? 'bg-purple-500/20 border-purple-500/50 text-purple-200' : 
                'bg-gray-800/60 border-gray-700 text-gray-400'}
            `}>
               {gesture === HandGesture.NEUTRAL && <Loader2 size={16} className="animate-spin" />}
               {gesture === HandGesture.OPEN && <Hand size={16} />}
               {gesture === HandGesture.CLOSED && <div className="w-4 h-4 bg-current rounded-full" />}
               <span className="text-sm font-semibold tracking-wide">
                 {gesture === HandGesture.NEUTRAL ? 'NEUTRAL / NO HAND' : gesture}
               </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="flex flex-col md:flex-row gap-4 items-end md:items-center justify-between pointer-events-auto">
        
        {/* Shape Selectors */}
        <div className="flex gap-2 p-2 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl">
          {Object.values(ParticleShape).map((shape) => (
            <button
              key={shape}
              onClick={() => onSelectShape(shape)}
              className={`
                p-3 rounded-xl transition-all duration-200 flex flex-col items-center gap-1 min-w-[70px]
                ${selectedShape === shape ? 'bg-white/20 text-white shadow-lg' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}
              `}
              title={shape}
            >
              <ShapeIcon shape={shape} />
              <span className="text-[10px] font-medium">{shape}</span>
            </button>
          ))}
        </div>

        {/* Color Picker */}
        <div className="flex items-center gap-3 p-2 px-4 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl">
            <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">Tone</span>
            <div className="relative group">
                <input 
                    type="color" 
                    value={selectedColor}
                    onChange={(e) => onSelectColor(e.target.value)}
                    className="w-8 h-8 opacity-0 absolute inset-0 cursor-pointer"
                />
                <div 
                    className="w-8 h-8 rounded-full border-2 border-white/20 shadow-inner"
                    style={{ backgroundColor: selectedColor }}
                />
            </div>
        </div>
      </div>
      
      {/* Instructions */}
      {!isConnected && (
         <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none opacity-60">
            <h2 className="text-white text-xl font-light mb-2">Gesture Control</h2>
            <p className="text-gray-400 text-sm max-w-md">
                Allow camera access to interact. <br/>
                Open hand to <span className="text-blue-400">Expand</span>. Close hand to <span className="text-purple-400">Condense</span>.
            </p>
         </div>
      )}
    </div>
  );
};
