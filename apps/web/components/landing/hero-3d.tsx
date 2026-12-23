"use client";

import { Float, MeshDistortMaterial } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import * as React from "react";
import type { Mesh } from "three";
import { cn } from "@/lib/utils";

function DistortedIcosahedron() {
  const meshRef = React.useRef<Mesh>(null);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.12;
      meshRef.current.rotation.y += delta * 0.18;
    }
  });

  return (
    <Float speed={1.4} rotationIntensity={0.6} floatIntensity={0.8}>
      <mesh ref={meshRef} scale={1.6}>
        <icosahedronGeometry args={[1, 12]} />
        <MeshDistortMaterial
          color="#7c3aed"
          emissive="#db2777"
          emissiveIntensity={0.25}
          roughness={0.18}
          metalness={0.6}
          distort={0.4}
          speed={1.8}
        />
      </mesh>
    </Float>
  );
}

function Scene() {
  return (
    <>
      <ambientLight intensity={0.6} />
      <pointLight position={[5, 5, 5]} intensity={120} color="#a78bfa" />
      <pointLight position={[-5, -3, 2]} intensity={90} color="#06b6d4" />
      <pointLight position={[0, 4, -4]} intensity={70} color="#f0abfc" />
      <DistortedIcosahedron />
    </>
  );
}

export interface Hero3DProps {
  className?: string;
  /** Fallback shown while the WebGL scene loads. */
  fallback?: React.ReactNode;
}

/**
 * WebGL hero scene: a slowly rotating, distorted icosahedron in brand colors.
 * Client-only ("use client"); degrades gracefully via a Suspense fallback.
 */
export function Hero3D({ className, fallback }: Hero3DProps) {
  return (
    <div className={cn("relative h-full w-full", className)}>
      <React.Suspense
        fallback={
          fallback ?? (
            <div className="absolute inset-0 grid place-items-center">
              <div className="size-40 animate-pulse rounded-full bg-primary/30 blur-3xl" />
            </div>
          )
        }
      >
        <Canvas
          camera={{ position: [0, 0, 5], fov: 45 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
          className="!absolute inset-0"
        >
          <Scene />
        </Canvas>
      </React.Suspense>
    </div>
  );
}

export default Hero3D;
