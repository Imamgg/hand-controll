import React, { useState, useCallback, useRef, useEffect } from "react";
import { ThreeScene } from "./components/ThreeScene";
import { UIControls } from "./components/UIControls";
import { HandDetectionService } from "./services/handDetectionService";
import { HandGesture, ParticleConfig, ParticleShape } from "./types";

const App: React.FC = () => {
  const [gesture, setGesture] = useState<HandGesture>(HandGesture.NEUTRAL);
  const [isConnected, setIsConnected] = useState(false);
  const [config, setConfig] = useState<ParticleConfig>({
    color: "#00ffff",
    shape: ParticleShape.SPHERE,
    gesture: HandGesture.NEUTRAL,
    particleCount: 15000,
  });

  const geminiServiceRef = useRef<HandDetectionService | null>(null);

  // Initialize service on mount (but don't connect yet)
  useEffect(() => {
    geminiServiceRef.current = new HandDetectionService(
      (newShape) => {
        setConfig((prev) => ({ ...prev, shape: newShape }));
      },
      (newGesture) => {
        setGesture(newGesture);
        setConfig((prev) => ({ ...prev, gesture: newGesture }));
      },
      (connected) => {
        setIsConnected(connected);
      }
    );

    return () => {
      if (geminiServiceRef.current) {
        geminiServiceRef.current.disconnect();
      }
    };
  }, []);

  const handleStart = useCallback(async () => {
    if (geminiServiceRef.current) {
      try {
        await geminiServiceRef.current.connect();
      } catch (e) {
        alert("Failed to connect to Gemini API. Please check your API Key.");
      }
    }
  }, []);

  const handleStop = useCallback(async () => {
    if (geminiServiceRef.current) {
      await geminiServiceRef.current.disconnect();
      setGesture(HandGesture.NEUTRAL);
      setConfig((prev) => ({ ...prev, gesture: HandGesture.NEUTRAL }));
    }
  }, []);

  const handleSelectShape = (shape: ParticleShape) => {
    setConfig((prev) => ({ ...prev, shape }));
  };

  const handleSelectColor = (color: string) => {
    setConfig((prev) => ({ ...prev, color }));
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden">
      <ThreeScene config={config} />

      <UIControls
        onStart={handleStart}
        onStop={handleStop}
        isConnected={isConnected}
        gesture={gesture}
        selectedShape={config.shape}
        onSelectShape={handleSelectShape}
        selectedColor={config.color}
        onSelectColor={handleSelectColor}
      />
    </div>
  );
};

export default App;
