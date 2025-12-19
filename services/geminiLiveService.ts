import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  FunctionDeclaration,
  Type,
} from "@google/genai";
import { HandGesture, ParticleShape } from "../types";

// Configuration for video streaming
const FRAME_RATE = 5; // Frames per second
const JPEG_QUALITY = 0.8;

interface GestureCallback {
  (gesture: HandGesture): void;
}

interface ShapeCallback {
  (shape: ParticleShape): void;
}

interface StatusCallback {
  (status: boolean): void;
}

export class GeminiLiveService {
  private ai: GoogleGenAI;
  private sessionPromise: Promise<any> | null = null;
  private frameIntervalId: number | null = null;
  private onGesture: GestureCallback;
  private onShape: ShapeCallback;
  private onConnectionChange: StatusCallback;

  // Video Elements
  private videoEl: HTMLVideoElement | null = null;
  private canvasEl: HTMLCanvasElement | null = null;

  // Audio Streaming Elements
  private audioContext: AudioContext | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private mediaStream: MediaStream | null = null;
  private audioSource: MediaStreamAudioSourceNode | null = null;

  constructor(
    onGesture: GestureCallback,
    onShape: ShapeCallback,
    onConnectionChange: StatusCallback
  ) {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    this.onGesture = onGesture;
    this.onShape = onShape;
    this.onConnectionChange = onConnectionChange;
  }

  public async connect() {
    // Define the tool for the model to call
    const updateGestureTool: FunctionDeclaration = {
      name: "updateGesture",
      parameters: {
        type: Type.OBJECT,
        description: "Updates the current hand gesture state.",
        properties: {
          gesture: {
            type: Type.STRING,
            enum: ["OPEN", "CLOSED", "NEUTRAL"],
            description: "The detected hand gesture.",
          },
        },
        required: ["gesture"],
      },
    };

    const updateFingerCountTool: FunctionDeclaration = {
      name: "updateFingerCount",
      parameters: {
        type: Type.OBJECT,
        description:
          "Updates the particle shape based on the number of fingers raised.",
        properties: {
          fingerCount: {
            type: Type.NUMBER,
            description:
              "The number of fingers raised (1-5). 1 finger = SPHERE, 2 = CUBE, 3 = TORUS, 4 = DNA, 5 = GALAXY",
          },
        },
        required: ["fingerCount"],
      },
    };

    try {
      // 1. Acquire Media Stream (Audio + Video) before connecting
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: true,
      });

      this.sessionPromise = this.ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-09-2025",
        callbacks: {
          onopen: () => {
            console.log("Gemini Live Session Opened");
            this.onConnectionChange(true);
            this.startStreaming();
          },
          onmessage: async (message: LiveServerMessage) => {
            // Log raw message for debugging if needed
            // console.log('Message:', message);

            if (message.toolCall) {
              const responses = [];
              for (const fc of message.toolCall.functionCalls) {
                if (fc.name === "updateGesture") {
                  const gestureStr = (fc.args as any).gesture;
                  const gesture =
                    HandGesture[gestureStr as keyof typeof HandGesture] ||
                    HandGesture.NEUTRAL;

                  console.log("Gesture Detected:", gesture); // Debug log
                  this.onGesture(gesture);

                  responses.push({
                    id: fc.id,
                    name: fc.name,
                    response: { result: "ok" },
                  });
                }

                if (fc.name === "updateFingerCount") {
                  const fingerCount = (fc.args as any).fingerCount;
                  let shape: ParticleShape;

                  switch (fingerCount) {
                    case 1:
                      shape = ParticleShape.SPHERE;
                      break;
                    case 2:
                      shape = ParticleShape.CUBE;
                      break;
                    case 3:
                      shape = ParticleShape.TORUS;
                      break;
                    case 4:
                      shape = ParticleShape.DNA;
                      break;
                    case 5:
                      shape = ParticleShape.GALAXY;
                      break;
                    default:
                      shape = ParticleShape.SPHERE;
                  }

                  console.log(
                    `Finger Count Detected: ${fingerCount} -> Shape: ${shape}`
                  );
                  this.onShape(shape);

                  responses.push({
                    id: fc.id,
                    name: fc.name,
                    response: { result: "ok" },
                  });
                }
              }

              if (responses.length > 0) {
                this.sessionPromise?.then((session) => {
                  session.sendToolResponse({
                    functionResponses: responses,
                  });
                });
              }
            }
          },
          onclose: () => {
            console.log("Gemini Live Session Closed");
            this.cleanup();
          },
          onerror: (err) => {
            console.error("Gemini Live Session Error", err);
            this.cleanup();
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          tools: [
            {
              functionDeclarations: [updateGestureTool, updateFingerCountTool],
            },
          ],
          // CRITICAL UPDATE: More aggressive system instruction
          systemInstruction: `
            You are a high-speed video analysis engine. Your ONLY purpose is to detect hand gestures and finger counts in the video stream.
            
            RULES:
            1. Continuously watch the video frames.
            2. Count how many fingers are raised and call updateFingerCount(fingerCount) IMMEDIATELY:
               - 1 finger = SPHERE shape
               - 2 fingers = CUBE shape
               - 3 fingers = TORUS shape
               - 4 fingers = DNA shape
               - 5 fingers = GALAXY shape
            3. Also detect hand state:
               - OPEN HAND (all fingers spread out) = call updateGesture('OPEN')
               - CLOSED FIST = call updateGesture('CLOSED')
               - Relaxed/neutral or out of frame = call updateGesture('NEUTRAL')
            
            IMPORTANT:
            - Do NOT wait for the user to speak. 
            - Do NOT output audio or speech.
            - Call updateFingerCount EVERY TIME the finger count changes.
            - Call updateGesture when the hand state changes.
            - Be extremely responsive and accurate.
          `,
        },
      });

      await this.sessionPromise;
    } catch (error) {
      console.error("Failed to connect to Gemini Live:", error);
      this.cleanup();
      throw error;
    }
  }

  public async disconnect() {
    this.cleanup();
    this.sessionPromise = null;
  }

  private async startStreaming() {
    if (!this.mediaStream) return;

    // --- Audio Streaming Setup ---
    this.audioContext = new (window.AudioContext ||
      (window as any).webkitAudioContext)({ sampleRate: 16000 });

    if (this.audioContext.state === "suspended") {
      await this.audioContext.resume();
    }

    this.audioSource = this.audioContext.createMediaStreamSource(
      this.mediaStream
    );
    this.scriptProcessor = this.audioContext.createScriptProcessor(4096, 1, 1);

    this.scriptProcessor.onaudioprocess = (e) => {
      if (!this.sessionPromise) return;

      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createBlob(
        inputData,
        this.audioContext?.sampleRate || 16000
      );

      this.sessionPromise.then((session) => {
        session.sendRealtimeInput({ media: pcmBlob });
      });
    };

    this.audioSource.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.audioContext.destination);

    // --- Video Streaming Setup ---
    if (!this.videoEl) {
      this.videoEl = document.createElement("video");
      this.videoEl.muted = true;
      this.videoEl.playsInline = true;

      // VISIBLE PREVIEW FOR USER
      this.videoEl.style.position = "fixed";
      this.videoEl.style.bottom = "20px";
      this.videoEl.style.right = "20px";
      this.videoEl.style.width = "160px";
      this.videoEl.style.height = "120px";
      this.videoEl.style.borderRadius = "12px";
      this.videoEl.style.objectFit = "cover";
      this.videoEl.style.zIndex = "50";
      this.videoEl.style.border = "2px solid rgba(255,255,255,0.2)";
      this.videoEl.style.transform = "scaleX(-1)"; // Mirror effect

      document.body.appendChild(this.videoEl);
    } else {
      this.videoEl.style.display = "block";
    }

    if (!this.canvasEl) {
      this.canvasEl = document.createElement("canvas");
      this.canvasEl.style.display = "none";
      document.body.appendChild(this.canvasEl);
    }

    this.videoEl.srcObject = this.mediaStream;
    this.videoEl.play().catch((e) => console.error("Video play error:", e));

    this.frameIntervalId = window.setInterval(() => {
      if (!this.videoEl || !this.canvasEl || !this.sessionPromise) return;

      const ctx = this.canvasEl.getContext("2d");
      if (!ctx) return;

      // Draw standard resolution for the model
      this.canvasEl.width = this.videoEl.videoWidth;
      this.canvasEl.height = this.videoEl.videoHeight;
      ctx.drawImage(this.videoEl, 0, 0);

      const base64Data = this.canvasEl
        .toDataURL("image/jpeg", JPEG_QUALITY)
        .split(",")[1];

      this.sessionPromise.then((session) => {
        session.sendRealtimeInput({
          media: {
            mimeType: "image/jpeg",
            data: base64Data,
          },
        });
      });
    }, 1000 / FRAME_RATE);
  }

  private cleanup() {
    this.onConnectionChange(false);

    if (this.frameIntervalId) {
      clearInterval(this.frameIntervalId);
      this.frameIntervalId = null;
    }

    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
      this.scriptProcessor = null;
    }
    if (this.audioSource) {
      this.audioSource.disconnect();
      this.audioSource = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    if (this.videoEl) {
      this.videoEl.srcObject = null;
      this.videoEl.style.display = "none"; // Hide preview on disconnect
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
  }
}

// --- Audio Helper Functions ---

function createBlob(data: Float32Array, sampleRate: number) {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: `audio/pcm;rate=${sampleRate}`,
  };
}

function encode(bytes: Uint8Array) {
  let binary = "";
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
