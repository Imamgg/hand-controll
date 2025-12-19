import { Hands, Results } from "@mediapipe/hands";
import { Camera } from "@mediapipe/camera_utils";
import { HandGesture, ParticleShape } from "../types";

interface ShapeCallback {
  (shape: ParticleShape): void;
}

interface GestureCallback {
  (gesture: HandGesture): void;
}

interface StatusCallback {
  (status: boolean): void;
}

export class HandDetectionService {
  private hands: Hands | null = null;
  private camera: Camera | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private canvasElement: HTMLCanvasElement | null = null;
  private onShape: ShapeCallback;
  private onGesture: GestureCallback;
  private onConnectionChange: StatusCallback;
  private lastFingerCount: number = 0;
  private lastGesture: HandGesture = HandGesture.NEUTRAL;

  constructor(
    onShape: ShapeCallback,
    onGesture: GestureCallback,
    onConnectionChange: StatusCallback
  ) {
    this.onShape = onShape;
    this.onGesture = onGesture;
    this.onConnectionChange = onConnectionChange;
  }

  public async connect() {
    try {
      // Create video element
      this.videoElement = document.createElement("video");
      this.videoElement.style.position = "fixed";
      this.videoElement.style.bottom = "20px";
      this.videoElement.style.right = "20px";
      this.videoElement.style.width = "160px";
      this.videoElement.style.height = "120px";
      this.videoElement.style.borderRadius = "12px";
      this.videoElement.style.objectFit = "cover";
      this.videoElement.style.zIndex = "50";
      this.videoElement.style.border = "2px solid rgba(255,255,255,0.2)";
      this.videoElement.style.transform = "scaleX(-1)";
      document.body.appendChild(this.videoElement);

      // Create canvas for overlay
      this.canvasElement = document.createElement("canvas");
      this.canvasElement.style.position = "fixed";
      this.canvasElement.style.bottom = "20px";
      this.canvasElement.style.right = "20px";
      this.canvasElement.style.width = "160px";
      this.canvasElement.style.height = "120px";
      this.canvasElement.style.borderRadius = "12px";
      this.canvasElement.style.zIndex = "51";
      this.canvasElement.style.transform = "scaleX(-1)";
      this.canvasElement.style.pointerEvents = "none";
      document.body.appendChild(this.canvasElement);

      // Initialize MediaPipe Hands
      this.hands = new Hands({
        locateFile: (file) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        },
      });

      this.hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      this.hands.onResults((results) => this.onResults(results));

      // Initialize camera
      this.camera = new Camera(this.videoElement, {
        onFrame: async () => {
          if (this.hands && this.videoElement) {
            await this.hands.send({ image: this.videoElement });
          }
        },
        width: 640,
        height: 480,
      });

      await this.camera.start();
      this.onConnectionChange(true);
      console.log("MediaPipe Hand Detection Started");
    } catch (error) {
      console.error("Failed to start hand detection:", error);
      this.cleanup();
      throw error;
    }
  }

  private onResults(results: Results) {
    if (!this.canvasElement) return;

    const canvasCtx = this.canvasElement.getContext("2d");
    if (!canvasCtx) return;

    // Clear canvas
    this.canvasElement.width = results.image.width;
    this.canvasElement.height = results.image.height;
    canvasCtx.clearRect(
      0,
      0,
      this.canvasElement.width,
      this.canvasElement.height
    );

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const landmarks = results.multiHandLandmarks[0];

      // Count raised fingers
      const fingerCount = this.countFingers(landmarks);

      // Detect gesture (open/closed)
      const gesture = this.detectGesture(landmarks, fingerCount);

      // Update shape if finger count changed
      if (fingerCount !== this.lastFingerCount) {
        this.lastFingerCount = fingerCount;
        const shape = this.getShapeFromFingerCount(fingerCount);
        console.log(`Fingers: ${fingerCount} -> Shape: ${shape}`);
        this.onShape(shape);
      }

      // Update gesture if changed
      if (gesture !== this.lastGesture) {
        this.lastGesture = gesture;
        console.log(`Gesture: ${gesture}`);
        this.onGesture(gesture);
      }

      // Draw hand landmarks
      this.drawLandmarks(canvasCtx, landmarks);

      // Display finger count
      canvasCtx.fillStyle = "#00ffff";
      canvasCtx.font = "bold 24px Arial";
      canvasCtx.fillText(`${fingerCount} fingers`, 10, 30);
    } else {
      // No hand detected
      if (this.lastGesture !== HandGesture.NEUTRAL) {
        this.lastGesture = HandGesture.NEUTRAL;
        this.onGesture(HandGesture.NEUTRAL);
      }
    }
  }

  private countFingers(landmarks: any[]): number {
    let count = 0;

    // Thumb: Check if tip (4) is to the right of IP joint (3) for right hand
    // or to the left for left hand
    const thumbTip = landmarks[4];
    const thumbIp = landmarks[3];
    const thumbMcp = landmarks[2];

    // Simple thumb detection based on y-position
    if (thumbTip.y < thumbMcp.y) {
      count++;
    }

    // Index finger (tip: 8, pip: 6)
    if (landmarks[8].y < landmarks[6].y) {
      count++;
    }

    // Middle finger (tip: 12, pip: 10)
    if (landmarks[12].y < landmarks[10].y) {
      count++;
    }

    // Ring finger (tip: 16, pip: 14)
    if (landmarks[16].y < landmarks[14].y) {
      count++;
    }

    // Pinky finger (tip: 20, pip: 18)
    if (landmarks[20].y < landmarks[18].y) {
      count++;
    }

    return count;
  }

  private detectGesture(landmarks: any[], fingerCount: number): HandGesture {
    // Closed fist: 0 or 1 finger
    if (fingerCount <= 1) {
      return HandGesture.CLOSED;
    }

    // Open hand: 4 or 5 fingers
    if (fingerCount >= 4) {
      // Check if fingers are spread (distance between fingertips)
      const indexTip = landmarks[8];
      const pinkyTip = landmarks[20];
      const distance = Math.sqrt(
        Math.pow(indexTip.x - pinkyTip.x, 2) +
          Math.pow(indexTip.y - pinkyTip.y, 2)
      );

      if (distance > 0.2) {
        return HandGesture.OPEN;
      }
    }

    return HandGesture.NEUTRAL;
  }

  private getShapeFromFingerCount(count: number): ParticleShape {
    switch (count) {
      case 1:
        return ParticleShape.SPHERE;
      case 2:
        return ParticleShape.CUBE;
      case 3:
        return ParticleShape.TORUS;
      case 4:
        return ParticleShape.DNA;
      case 5:
        return ParticleShape.GALAXY;
      default:
        return ParticleShape.SPHERE;
    }
  }

  private drawLandmarks(ctx: CanvasRenderingContext2D, landmarks: any[]) {
    // Draw connections
    const connections = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4], // Thumb
      [0, 5],
      [5, 6],
      [6, 7],
      [7, 8], // Index
      [0, 9],
      [9, 10],
      [10, 11],
      [11, 12], // Middle
      [0, 13],
      [13, 14],
      [14, 15],
      [15, 16], // Ring
      [0, 17],
      [17, 18],
      [18, 19],
      [19, 20], // Pinky
      [5, 9],
      [9, 13],
      [13, 17], // Palm
    ];

    ctx.strokeStyle = "#00ffff";
    ctx.lineWidth = 2;

    connections.forEach(([start, end]) => {
      const startPoint = landmarks[start];
      const endPoint = landmarks[end];
      ctx.beginPath();
      ctx.moveTo(
        startPoint.x * ctx.canvas.width,
        startPoint.y * ctx.canvas.height
      );
      ctx.lineTo(endPoint.x * ctx.canvas.width, endPoint.y * ctx.canvas.height);
      ctx.stroke();
    });

    // Draw landmarks
    landmarks.forEach((landmark) => {
      ctx.fillStyle = "#ff00ff";
      ctx.beginPath();
      ctx.arc(
        landmark.x * ctx.canvas.width,
        landmark.y * ctx.canvas.height,
        3,
        0,
        2 * Math.PI
      );
      ctx.fill();
    });
  }

  public disconnect() {
    this.cleanup();
  }

  private cleanup() {
    if (this.camera) {
      this.camera.stop();
      this.camera = null;
    }

    if (this.hands) {
      this.hands.close();
      this.hands = null;
    }

    if (this.videoElement) {
      document.body.removeChild(this.videoElement);
      this.videoElement = null;
    }

    if (this.canvasElement) {
      document.body.removeChild(this.canvasElement);
      this.canvasElement = null;
    }

    this.onConnectionChange(false);
    console.log("Hand detection stopped");
  }
}
