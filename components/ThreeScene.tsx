import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { ParticleConfig, ParticleShape, HandGesture } from "../types";

interface ThreeSceneProps {
  config: ParticleConfig;
}

export const ThreeScene: React.FC<ThreeSceneProps> = ({ config }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);
  const frameIdRef = useRef<number>(0);

  // Store target positions for the current shape
  const targetPositionsRef = useRef<Float32Array | null>(null);

  // Store config in ref to avoid restarting animation loop
  const configRef = useRef(config);

  // Helper to generate shapes
  const generateShapePositions = (
    shape: ParticleShape,
    count: number
  ): Float32Array => {
    const positions = new Float32Array(count * 3);
    const n = 1000; // factor

    for (let i = 0; i < count; i++) {
      let x = 0,
        y = 0,
        z = 0;
      const i3 = i * 3;

      if (shape === ParticleShape.SPHERE) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        const r = 2 + Math.random() * 0.5;
        x = r * Math.sin(phi) * Math.cos(theta);
        y = r * Math.sin(phi) * Math.sin(theta);
        z = r * Math.cos(phi);
      } else if (shape === ParticleShape.CUBE) {
        const side = 4;
        x = (Math.random() - 0.5) * side;
        y = (Math.random() - 0.5) * side;
        z = (Math.random() - 0.5) * side;
      } else if (shape === ParticleShape.TORUS) {
        const R = 2.5;
        const r = 0.8;
        const u = Math.random() * Math.PI * 2;
        const v = Math.random() * Math.PI * 2;
        x = (R + r * Math.cos(v)) * Math.cos(u);
        y = (R + r * Math.cos(v)) * Math.sin(u);
        z = r * Math.sin(v);
      } else if (shape === ParticleShape.DNA) {
        const t = (i / count) * Math.PI * 10;
        x = Math.cos(t) * 1.5;
        z = Math.sin(t) * 1.5;
        y = (i / count) * 10 - 5;
        // Add random scatter to make it look like particles
        x += (Math.random() - 0.5) * 0.5;
        y += (Math.random() - 0.5) * 0.5;
        z += (Math.random() - 0.5) * 0.5;
      } else if (shape === ParticleShape.GALAXY) {
        const armCount = 3;
        const radius = Math.random() * 5;
        const spinAngle = radius * 2; // Spiral tightness
        const branchAngle = (i % armCount) * ((2 * Math.PI) / armCount);

        const randomX =
          Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.5;
        const randomY =
          Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.5;
        const randomZ =
          Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.5;

        x = Math.cos(branchAngle + spinAngle) * radius + randomX;
        y = randomY; // Flat galaxy
        z = Math.sin(branchAngle + spinAngle) * radius + randomZ;
      }

      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
    }
    return positions;
  };

  // Initialization
  useEffect(() => {
    if (!mountRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.05); // Atmospheric fog
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.z = 8;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Initial Particles
    const particleCount = config.particleCount;
    const geometry = new THREE.BufferGeometry();

    // Generate initial shape positions
    const initialPositions = generateShapePositions(
      config.shape,
      particleCount
    );

    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(initialPositions, 3)
    );

    // Custom shader material for better visual control
    const material = new THREE.PointsMaterial({
      size: 0.05,
      color: new THREE.Color(config.color),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);
    particlesRef.current = particles;

    // Handle Resize
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", handleResize);

    // Initial target generation
    targetPositionsRef.current = generateShapePositions(
      config.shape,
      config.particleCount
    );

    return () => {
      window.removeEventListener("resize", handleResize);
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
      geometry.dispose();
      material.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  // Handle Config Changes (Shape & Color)
  useEffect(() => {
    // Update ref immediately
    configRef.current = config;

    if (particlesRef.current) {
      const material = particlesRef.current.material as THREE.PointsMaterial;
      material.color.set(config.color);

      // Regenerate targets if shape changes
      targetPositionsRef.current = generateShapePositions(
        config.shape,
        config.particleCount
      );
    }
  }, [config]);
  useEffect(() => {
    if (
      !sceneRef.current ||
      !cameraRef.current ||
      !rendererRef.current ||
      !particlesRef.current
    )
      return;

    let time = 0;

    const animate = () => {
      frameIdRef.current = requestAnimationFrame(animate);
      time += 0.01;

      const particles = particlesRef.current!;
      const positions = particles.geometry.attributes.position
        .array as Float32Array;
      const targets = targetPositionsRef.current!;
      const gesture = configRef.current.gesture; // Use ref instead of config prop

      // Rotation based on neutral state
      if (gesture === HandGesture.NEUTRAL) {
        particles.rotation.y += 0.002;
        particles.rotation.z += 0.001;
      } else {
        // Slow down rotation when interacting
        particles.rotation.y += 0.0005;
      }

      const count = configRef.current.particleCount; // Use ref

      // Physics params
      let lerpFactor = 0.05;
      let expansionForce = 0;

      if (gesture === HandGesture.OPEN) {
        // Explode / Disperse
        lerpFactor = 0.01; // Slower return to shape
        expansionForce = 0.05;
      } else if (gesture === HandGesture.CLOSED) {
        // Contract / Tighten
        lerpFactor = 0.1; // Fast return to shape
      }

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const iy = i * 3 + 1;
        const iz = i * 3 + 2;

        let tx = targets[ix];
        let ty = targets[iy];
        let tz = targets[iz];

        if (gesture === HandGesture.OPEN) {
          // Add noise/expansion
          tx += (Math.random() - 0.5) * 5;
          ty += (Math.random() - 0.5) * 5;
          tz += (Math.random() - 0.5) * 5;
        } else if (gesture === HandGesture.CLOSED) {
          // Super tight, maybe even shrink the target shape
          tx *= 0.5;
          ty *= 0.5;
          tz *= 0.5;
        }

        // Lerp current position to target
        positions[ix] += (tx - positions[ix]) * lerpFactor;
        positions[iy] += (ty - positions[iy]) * lerpFactor;
        positions[iz] += (tz - positions[iz]) * lerpFactor;

        // Add subtle noise for "aliveness" always
        positions[ix] += Math.sin(time + i) * 0.005;
        positions[iy] += Math.cos(time + i) * 0.005;
      }

      particles.geometry.attributes.position.needsUpdate = true;
      rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
    };

    animate();

    return () => cancelAnimationFrame(frameIdRef.current);
  }, []); // Empty deps - runs once and continuously

  return <div ref={mountRef} className="absolute inset-0 z-0 bg-black" />;
};
