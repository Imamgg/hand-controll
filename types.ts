export enum ParticleShape {
  SPHERE = "SPHERE",
  CUBE = "CUBE",
  TORUS = "TORUS",
  DNA = "DNA",
  GALAXY = "GALAXY",
}

export enum HandGesture {
  OPEN = "OPEN",
  CLOSED = "CLOSED",
  NEUTRAL = "NEUTRAL",
}

export interface ParticleConfig {
  color: string;
  shape: ParticleShape;
  gesture: HandGesture;
  particleCount: number;
}

export interface LiveConnectionState {
  isConnected: boolean;
  isStreaming: boolean;
  error: string | null;
}

export interface FingerCountResult {
  count: number;
  shape: ParticleShape;
}
