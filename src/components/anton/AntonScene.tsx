import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ACESFilmicToneMapping,
  AnimationMixer,
  CanvasTexture,
  Group,
  LoopOnce,
  LoopRepeat,
  MathUtils,
  Mesh,
  PMREMGenerator,
  Quaternion,
  Vector3,
  type AnimationAction,
  type AnimationClip,
} from 'three';
import { CLIPS, QUICKDRAW_SHOT_MS, type Performance, type ScreenPoint } from './character';

export interface AntonSceneProps {
  performance: Performance;
  aimTarget?: ScreenPoint | null;
  onShotTrigger?: (muzzleScreenPos: ScreenPoint) => void;
  sampleTime?: number;
  onReady: () => void;
  onError: () => void;
}

function findClip(clips: AnimationClip[], state: Performance['state']): AnimationClip | undefined {
  const desired = CLIPS[state];
  const exact = clips.find((c) => c.name === desired);
  if (exact) return exact;
  // Safe fallback if an older GLB with 'Greeting' is temporarily cached during dev.
  if (state === 'wave') {
    const legacy = clips.find((c) => c.name === 'Greeting' || c.name.toLowerCase() === 'wave');
    if (legacy) return legacy;
  }
  return clips.find((c) => c.name.toLowerCase() === desired.toLowerCase());
}

function GroundShadow() {
  const texture = useMemo(() => {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.48);
      grad.addColorStop(0, 'rgba(34, 26, 17, 0.34)');
      grad.addColorStop(0.45, 'rgba(34, 26, 17, 0.16)');
      grad.addColorStop(0.78, 'rgba(34, 26, 17, 0.04)');
      grad.addColorStop(1, 'rgba(34, 26, 17, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0.02]} renderOrder={-1}>
      <circleGeometry args={[0.56, 48]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} opacity={0.92} />
    </mesh>
  );
}

function Model({ performance, aimTarget, onShotTrigger, onReady, sampleTime }: AntonSceneProps) {
  const gltf = useGLTF('/anton/anton-editorial.glb');
  const scene = useMemo(() => clone(gltf.scene), [gltf.scene]);
  const mixer = useMemo(() => new AnimationMixer(scene), [scene]);
  const rootRef = useRef<Group>(null);

  const head = useMemo(() => scene.getObjectByName('head'), [scene]);
  const eyes = useMemo(
    () =>
      ['eye_L', 'eye_R'].flatMap((name) => {
        const object = scene.getObjectByName(name);
        return object ? [{ object, rest: object.quaternion.clone() }] : [];
      }),
    [scene],
  );
  const morphMeshes = useMemo(() => {
    const meshes: Mesh[] = [];
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        meshes.push(mesh);
      }
    });
    return meshes;
  }, [scene]);

  const onShotTriggerRef = useRef(onShotTrigger);
  onShotTriggerRef.current = onShotTrigger;
  const aimTargetRef = useRef(aimTarget);
  aimTargetRef.current = aimTarget;

  const eyeGaze = useRef(0);
  const gaze = useRef(new Quaternion());
  const pointer = useRef({ x: 0, y: 0, last: 0 });
  const elapsed = useRef(0);
  const nextBlink = useRef(3.2 + Math.random() * 2.4);
  const blinkStarted = useRef(-10);
  const expressions = useRef({ Attentive: 0, Thoughtful: 0, Smile: 0 });
  const currentAction = useRef<AnimationAction | null>(null);
  const shotFiredForId = useRef(-1);

  const targetQuat = useMemo(() => new Quaternion(), []);
  const yawAxis = useMemo(() => new Vector3(0, 1, 0), []);
  const headWorld = useMemo(() => new Quaternion(), []);
  const pitchQuat = useMemo(() => new Quaternion(), []);
  const pitchAxis = useMemo(() => new Vector3(), []);
  const eyeWorld = useMemo(() => new Quaternion(), []);
  const eyeAxis = useMemo(() => new Vector3(), []);
  const eyeTurn = useMemo(() => new Quaternion(), []);
  const muzzleWorld = useMemo(() => new Vector3(), []);

  const { gl, camera, invalidate } = useThree();

  useEffect(() => {
    const observe = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const anchorX = rect.left + rect.width * 0.5;
        const anchorY = rect.top + rect.height * 0.34;
        const nx = MathUtils.clamp((event.clientX - anchorX) / Math.max(window.innerWidth * 0.45, 240), -1, 1);
        const ny = MathUtils.clamp((event.clientY - anchorY) / Math.max(window.innerHeight * 0.45, 220), -1, 1);
        pointer.current = { x: nx, y: ny, last: Date.now() };
      } else {
        pointer.current = {
          x: (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2,
          y: (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2,
          last: Date.now(),
        };
      }
    };
    document.addEventListener('pointermove', observe, { passive: true });
    return () => document.removeEventListener('pointermove', observe);
  }, [gl]);

  useEffect(() => {
    scene.traverse((o) => {
      if ((o as Mesh).isMesh) o.frustumCulled = false;
    });
    onReady();
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
    };
  }, [scene, mixer, onReady]);

  useEffect(() => {
    const clip = findClip(gltf.animations, performance.state);
    if (!clip) return;
    const next = mixer.clipAction(clip);
    if (sampleTime !== undefined) {
      mixer.stopAllAction();
    } else if (currentAction.current && currentAction.current !== next) {
      currentAction.current.fadeOut(0.22);
    }
    currentAction.current = next;
    next.reset().setLoop(performance.state === 'idle' ? LoopRepeat : LoopOnce, Infinity);
    next.clampWhenFinished = true;
    if (sampleTime === undefined) next.fadeIn(0.22);
    next.play();
    invalidate();
  }, [performance, mixer, gltf.animations, invalidate, sampleTime]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);

    if (sampleTime === undefined) {
      mixer.update(Math.min(rawDt, 0.5));
    } else {
      mixer.setTime(sampleTime);
    }

    // Compute aiming yaw during quickdraw; relax smoothly back to rest otherwise.
    let desiredBodyYaw = 0;
    let aimHeadYaw = 0;
    let aimHeadPitch = 0;
    const aim = aimTargetRef.current;

    if (performance.state === 'quickdraw' && aim && sampleTime === undefined) {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const anchorX = rect.left + rect.width * 0.5;
        const anchorY = rect.top + rect.height * 0.42;
        const dx = aim.x - anchorX;
        const dy = aim.y - anchorY;
        // Negative Y rotation turns Anton's +Z front toward screen-left (-X).
        desiredBodyYaw = MathUtils.clamp(Math.atan2(dx, 420) * 0.85, -0.68, 0.52);
        aimHeadYaw = MathUtils.clamp(dx / Math.max(window.innerWidth, 1) * 0.28, -0.22, 0.22);
        aimHeadPitch = MathUtils.clamp(dy / Math.max(window.innerHeight, 1) * 0.16, -0.14, 0.1);
      }
    }

    if (rootRef.current) {
      rootRef.current.rotation.y = MathUtils.damp(
        rootRef.current.rotation.y,
        desiredBodyYaw,
        performance.state === 'quickdraw' ? 9 : 5,
        dt,
      );
    }

    // Layered head & eye gaze
    if (head) {
      yawAxis.set(0, 1, 0).applyQuaternion(head.getWorldQuaternion(headWorld).invert());
      pitchAxis.set(1, 0, 0).applyQuaternion(headWorld);
    }

    const idleAttentive = performance.state === 'idle' && Date.now() - pointer.current.last < 6500;
    const desiredHeadYaw =
      performance.state === 'quickdraw'
        ? aimHeadYaw
        : idleAttentive
          ? MathUtils.clamp(pointer.current.x * 0.16, -0.16, 0.16)
          : 0;
    const desiredHeadPitch =
      performance.state === 'quickdraw'
        ? aimHeadPitch
        : idleAttentive
          ? MathUtils.clamp(pointer.current.y * 0.065, -0.065, 0.065)
          : 0;

    targetQuat.setFromAxisAngle(yawAxis, desiredHeadYaw);
    pitchQuat.setFromAxisAngle(pitchAxis, desiredHeadPitch);
    targetQuat.multiply(pitchQuat);
    gaze.current.slerp(targetQuat, 1 - Math.exp(-dt * (performance.state === 'quickdraw' ? 9 : 4.5)));
    if (head) head.quaternion.multiply(gaze.current);

    const desiredEyeYaw =
      performance.state === 'quickdraw'
        ? MathUtils.clamp(aimHeadYaw * 0.3, -0.055, 0.055)
        : idleAttentive
          ? MathUtils.clamp(pointer.current.x * 0.05, -0.05, 0.05)
          : 0;
    eyeGaze.current = MathUtils.damp(eyeGaze.current, desiredEyeYaw, 12, dt);

    for (const { object: eye, rest } of eyes) {
      // Optimizers strip constant eye tracks, so always reset rest quaternion before multiplying.
      eye.quaternion.copy(rest);
      eyeAxis.set(0, 1, 0).applyQuaternion(eye.getWorldQuaternion(eyeWorld).invert());
      eyeTurn.setFromAxisAngle(eyeAxis, eyeGaze.current);
      eye.quaternion.multiply(eyeTurn);
    }

    // Fire quickdraw shot FX once per performance id when mixer crosses QUICKDRAW_SHOT_MS.
    if (
      sampleTime === undefined &&
      performance.state === 'quickdraw' &&
      shotFiredForId.current !== performance.id &&
      currentAction.current &&
      currentAction.current.time >= QUICKDRAW_SHOT_MS / 1000
    ) {
      shotFiredForId.current = performance.id;
      const rect = gl.domElement.getBoundingClientRect();
      let screenPos: ScreenPoint = {
        x: rect.left + rect.width * 0.42,
        y: rect.top + rect.height * 0.44,
      };

      const muzzleNode =
        scene.getObjectByName('revolver_muzzle') ?? scene.getObjectByName('revolver_control');

      if (muzzleNode && rect.width > 0 && rect.height > 0) {
        scene.updateWorldMatrix(true, true);
        muzzleNode.getWorldPosition(muzzleWorld);
        muzzleWorld.project(camera);
        const px = rect.left + ((muzzleWorld.x + 1) * 0.5) * rect.width;
        const py = rect.top + ((1 - muzzleWorld.y) * 0.5) * rect.height;
        if (Number.isFinite(px) && Number.isFinite(py)) {
          screenPos = { x: px, y: py };
        }
      }

      onShotTriggerRef.current?.(screenPos);
    }

    // Random blink every 3–6 seconds + clean expression morph blending.
    elapsed.current += dt;
    if (elapsed.current > nextBlink.current) {
      blinkStarted.current = elapsed.current;
      nextBlink.current = elapsed.current + 3 + Math.random() * 3;
    }
    const blink = Math.max(0, 1 - Math.abs(elapsed.current - blinkStarted.current - 0.11) / 0.11);

    const desired = {
      Attentive: performance.state === 'quickdraw' ? 0.78 : performance.state === 'wave' ? 0.25 : 0,
      Thoughtful: 0,
      Smile: performance.state === 'wave' ? 0.58 : 0,
    };

    for (const name of ['Attentive', 'Thoughtful', 'Smile'] as const) {
      expressions.current[name] = MathUtils.damp(expressions.current[name], desired[name], 6, dt);
    }

    for (const mesh of morphMeshes) {
      const dict = mesh.morphTargetDictionary!;
      const infl = mesh.morphTargetInfluences!;
      for (const name of ['Attentive', 'Thoughtful', 'Smile'] as const) {
        const idx = dict[name];
        if (idx !== undefined) infl[idx] = expressions.current[name];
      }
      const blinkIdx = dict.Blink;
      if (blinkIdx !== undefined && sampleTime === undefined) {
        infl[blinkIdx] = blink;
      }
    }
  });

  return (
    <group>
      <GroundShadow />
      <group ref={rootRef}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

function StudioLight() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const map = generator.fromScene(room, 0.04);
    scene.environment = map.texture;
    scene.environmentIntensity = 0.95;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = null;
      map.dispose();
    };
  }, [gl, scene]);
  return null;
}

function ContextLossGuard({ onError }: { onError: () => void }) {
  const { gl } = useThree();
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event: Event) => {
      event.preventDefault();
      onErrorRef.current();
    };
    canvas.addEventListener('webglcontextlost', handleLost);
    return () => canvas.removeEventListener('webglcontextlost', handleLost);
  }, [gl]);

  return null;
}

export default function AntonScene(props: AntonSceneProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [1.3, 1.48, 4.05], fov: 26 }}
      gl={{
        antialias: true,
        alpha: true,
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 0.72, 0);
      }}
      fallback={null}
    >
      <ContextLossGuard onError={props.onError} />
      <StudioLight />
      <ambientLight intensity={0.42} color="#fff7ea" />
      <hemisphereLight args={['#fff6e5', '#7f715d', 0.85]} />
      <directionalLight position={[2.8, 4.4, 3.8]} intensity={2.25} color="#fff0d6" />
      <directionalLight position={[-3.2, 2.2, 2.4]} intensity={0.95} color="#d6e5f5" />
      <directionalLight position={[-2.2, 3.4, -3.2]} intensity={1.45} color="#ffd9ad" />
      <Suspense fallback={null}>
        <Model {...props} />
      </Suspense>
    </Canvas>
  );
}
