import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  DURATIONS,
  WAVE_MESSAGES,
  type CharacterState,
  type Performance,
  type ScreenPoint,
} from './character';
import type { SceneStatus } from './AntonFigure';
import type { CursorShotEvent } from './CursorShotFX';

export type DeleteState = 'alive' | 'deleting' | 'removed';

const DRAG_DISTANCE_PX = 8;
const DRAG_HOLD_MS = 180;
const DELETE_RADIUS_PX = 78;
const RETURN_DELAY_MS = 3000;
const RETURN_GLIDE_MS = 680;
const DELETE_ANIM_MS = 450;
const DELETE_ZONE_BOTTOM_OFFSET_PX = 56; // bottom: 28px + half of 56px circle height

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

interface DragSession {
  pointerId: number;
  startX: number;
  startY: number;
  startOffX: number;
  startOffY: number;
  homeLeft: number;
  homeTop: number;
  width: number;
  height: number;
  activated: boolean;
}

function clamp(value: number, min: number, max: number) {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.max(lo, Math.min(hi, value));
}

export function useAnton(open: boolean, onOpenChat: () => void) {
  const desktop = useMedia('(min-width: 768px)');
  const reducedMotion = useMedia('(prefers-reduced-motion: reduce)');
  const [visible, setVisible] = useState(() => !document.hidden);
  const [sceneStatus, setSceneStatus] = useState<SceneStatus>('static');
  const [performance, setPerformance] = useState<Performance>({ state: 'idle', id: 0 });

  // Wave + speech-bubble state (stops permanently once chat is clicked in this visit)
  const [greeted, setGreeted] = useState(false);
  const [speechText, setSpeechText] = useState<string | null>(null);

  // Drag / return / session-only delete state (never persisted to localStorage)
  const [offset, setOffset] = useState<ScreenPoint>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const [isOverDelete, setIsOverDelete] = useState(false);
  const [deleteState, setDeleteState] = useState<DeleteState>('alive');
  const [deleteTargetPos, setDeleteTargetPos] = useState<ScreenPoint | null>(null);

  // Quick-draw aim & shot FX state
  const [aimTarget, setAimTarget] = useState<ScreenPoint | null>(null);
  const [activeShot, setActiveShot] = useState<CursorShotEvent | null>(null);

  // DOM refs for drag bounds & bottom-center delete target
  const stageRef = useRef<HTMLDivElement>(null);
  const deleteZoneRef = useRef<HTMLDivElement>(null);

  // Live mirrors in refs to avoid stale closures in timers / pointer handlers
  const openRef = useRef(open);
  openRef.current = open;
  const onOpenChatRef = useRef(onOpenChat);
  onOpenChatRef.current = onOpenChat;
  const performanceRef = useRef(performance);
  performanceRef.current = performance;
  const offsetRef = useRef(offset);
  offsetRef.current = offset;
  const isDraggingRef = useRef(isDragging);
  isDraggingRef.current = isDragging;
  const isReturningRef = useRef(isReturning);
  isReturningRef.current = isReturning;
  const isOverDeleteRef = useRef(isOverDelete);
  isOverDeleteRef.current = isOverDelete;
  const deleteStateRef = useRef(deleteState);
  deleteStateRef.current = deleteState;
  const aimTargetRef = useRef(aimTarget);
  aimTargetRef.current = aimTarget;

  // Timers & session refs
  const perfTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const returnTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const returnEndTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const deleteTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dragRef = useRef<DragSession | null>(null);

  const waveStepRef = useRef(0);
  const hasWavedOnceRef = useRef(false);
  const hasShotOnceRef = useRef(false);
  const shotIdRef = useRef(0);

  const pointerRef = useRef({ x: 0, y: 0, inside: false });
  const pointerOverAntonRef = useRef(false);

  const animate = useCallback((state: CharacterState) => {
    clearTimeout(perfTimerRef.current);
    setPerformance((prev) => {
      const next: Performance = { state, id: prev.id + 1 };
      performanceRef.current = next;
      return next;
    });

    if (state !== 'idle') {
      perfTimerRef.current = setTimeout(() => {
        if (state === 'quickdraw') {
          aimTargetRef.current = null;
          setAimTarget(null);
        }
        setPerformance((prev) => {
          const next: Performance = { state: 'idle', id: prev.id + 1 };
          performanceRef.current = next;
          return next;
        });
      }, DURATIONS[state]);
    }
  }, []);

  const markGreeted = useCallback(() => {
    setGreeted(true);
    setSpeechText(null);
  }, []);

  // Clean up all timers on unmount.
  useEffect(() => {
    return () => {
      clearTimeout(perfTimerRef.current);
      clearTimeout(holdTimerRef.current);
      clearTimeout(returnTimerRef.current);
      clearTimeout(returnEndTimerRef.current);
      clearTimeout(deleteTimerRef.current);
    };
  }, []);

  // Track page visibility.
  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Opening chat permanently ends the wave greeting loop and calms any active gesture.
  useEffect(() => {
    if (!open) return;
    setGreeted(true);
    setSpeechText(null);
    aimTargetRef.current = null;
    setAimTarget(null);
    if (performanceRef.current.state !== 'idle') {
      animate('idle');
    }
  }, [open, animate]);

  // Cancel any active wave/quickdraw when dragging or deleting begins.
  useEffect(() => {
    if (!isDragging && deleteState === 'alive') return;
    setSpeechText(null);
    aimTargetRef.current = null;
    setAimTarget(null);
    if (performanceRef.current.state !== 'idle') {
      animate('idle');
    }
  }, [isDragging, deleteState, animate]);

  // If viewport resizes while Anton is offset, smoothly bring him home so he never strands off-screen.
  useEffect(() => {
    const onResize = () => {
      if (isDraggingRef.current || deleteStateRef.current !== 'alive') return;
      if (offsetRef.current.x !== 0 || offsetRef.current.y !== 0) {
        clearTimeout(returnTimerRef.current);
        clearTimeout(returnEndTimerRef.current);
        setIsReturning(true);
        setOffset({ x: 0, y: 0 });
        returnEndTimerRef.current = setTimeout(() => setIsReturning(false), RETURN_GLIDE_MS);
      }
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Track live mouse coordinates for random Quick-Draw targeting.
  useEffect(() => {
    if (!desktop || reducedMotion || deleteState !== 'alive') return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      pointerRef.current = { x: e.clientX, y: e.clientY, inside: true };
      pointerOverAntonRef.current =
        e.target instanceof Element ? Boolean(e.target.closest('.anton-stage')) : false;
    };

    const onLeave = () => {
      pointerRef.current.inside = false;
      pointerOverAntonRef.current = false;
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [desktop, reducedMotion, deleteState]);

  // Wave + speech-bubble loop: "Hi" -> "My name is Anton" -> "Ask me" -> repeat (until clicked).
  useEffect(() => {
    if (
      greeted ||
      open ||
      isDragging ||
      isReturning ||
      deleteState !== 'alive' ||
      !visible ||
      !desktop ||
      reducedMotion ||
      sceneStatus !== 'ready'
    ) {
      setSpeechText(null);
      return;
    }

    let nextTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const runBeat = () => {
      if (cancelled) return;
      if (performanceRef.current.state !== 'idle') {
        nextTimer = setTimeout(runBeat, 2000);
        return;
      }

      hasWavedOnceRef.current = true;
      const step = waveStepRef.current;
      const message = WAVE_MESSAGES[step];
      waveStepRef.current = (step + 1) % WAVE_MESSAGES.length;

      animate('wave');
      setSpeechText(message);

      hideTimer = setTimeout(() => {
        if (cancelled) return;
        setSpeechText(null);
        const pauseMs = step === WAVE_MESSAGES.length - 1 ? 8000 : 5000;
        nextTimer = setTimeout(runBeat, pauseMs);
      }, 3400);
    };

    const initialDelay = hasWavedOnceRef.current ? 4500 : 1500;
    nextTimer = setTimeout(runBeat, initialDelay);

    return () => {
      cancelled = true;
      clearTimeout(nextTimer);
      clearTimeout(hideTimer);
      setSpeechText(null);
    };
  }, [greeted, open, isDragging, isReturning, deleteState, visible, desktop, reducedMotion, sceneStatus, animate]);

  // Random Quick-Draw scheduler targeting the live mouse cursor (silent, visual-only).
  useEffect(() => {
    if (!desktop || reducedMotion || !visible || deleteState !== 'alive' || sceneStatus !== 'ready') {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = (delayMs: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (cancelled) return;

        const ptr = pointerRef.current;
        const inViewport =
          ptr.inside &&
          ptr.x > 16 &&
          ptr.x < window.innerWidth - 16 &&
          ptr.y > 16 &&
          ptr.y < window.innerHeight - 16;

        const canShoot =
          !openRef.current &&
          !isDraggingRef.current &&
          !isReturningRef.current &&
          deleteStateRef.current === 'alive' &&
          !document.hidden &&
          inViewport &&
          !pointerOverAntonRef.current &&
          performanceRef.current.state === 'idle';

        if (!canShoot) {
          schedule(3000 + Math.random() * 800);
          return;
        }

        hasShotOnceRef.current = true;
        const lockedTarget: ScreenPoint = { x: ptr.x, y: ptr.y };
        aimTargetRef.current = lockedTarget;
        setAimTarget(lockedTarget);
        setSpeechText(null);
        animate('quickdraw');

        schedule(25000 + Math.random() * 20000);
      }, delayMs);
    };

    const initialDelay = hasShotOnceRef.current
      ? 25000 + Math.random() * 20000
      : 12000 + Math.random() * 8000;
    schedule(initialDelay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [desktop, reducedMotion, visible, deleteState, sceneStatus, animate]);

  const triggerShotFX = useCallback((muzzleScreenPos: ScreenPoint) => {
    const target = aimTargetRef.current;
    if (
      !target ||
      openRef.current ||
      isDraggingRef.current ||
      deleteStateRef.current !== 'alive'
    ) {
      return;
    }
    shotIdRef.current += 1;
    setActiveShot({
      id: shotIdRef.current,
      from: muzzleScreenPos,
      to: target,
    });
  }, []);

  const clearShotFX = useCallback((id: number) => {
    setActiveShot((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  const getDeleteZoneCenter = useCallback((): ScreenPoint => {
    const el = deleteZoneRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return {
          x: r.left + r.width / 2,
          y: window.innerHeight - DELETE_ZONE_BOTTOM_OFFSET_PX,
        };
      }
    }
    return {
      x: window.innerWidth / 2,
      y: window.innerHeight - DELETE_ZONE_BOTTOM_OFFSET_PX,
    };
  }, []);

  const onStagePointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || openRef.current || deleteStateRef.current !== 'alive') return;
    const stage = stageRef.current;
    if (!stage) return;

    clearTimeout(returnTimerRef.current);
    clearTimeout(returnEndTimerRef.current);
    clearTimeout(holdTimerRef.current);
    setIsReturning(false);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events or unsupported environments can proceed without capture.
    }

    const rect = stage.getBoundingClientRect();
    const curOff = offsetRef.current;
    const session: DragSession = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffX: curOff.x,
      startOffY: curOff.y,
      homeLeft: rect.left - curOff.x,
      homeTop: rect.top - curOff.y,
      width: rect.width,
      height: rect.height,
      activated: false,
    };
    dragRef.current = session;

    holdTimerRef.current = setTimeout(() => {
      if (dragRef.current === session && !session.activated) {
        session.activated = true;
        setIsDragging(true);
        setSpeechText(null);
      }
    }, DRAG_HOLD_MS);
  }, []);

  const onStagePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;

      if (!session.activated && Math.hypot(dx, dy) >= DRAG_DISTANCE_PX) {
        clearTimeout(holdTimerRef.current);
        session.activated = true;
        setIsDragging(true);
        setSpeechText(null);
      }

      if (!session.activated) return;

      const margin = 8;
      const minX = margin - session.homeLeft;
      const maxX = window.innerWidth - margin - (session.homeLeft + session.width);
      const minY = margin - session.homeTop;
      const maxY = window.innerHeight - margin - (session.homeTop + session.height);

      const nextX = clamp(session.startOffX + dx, minX, maxX);
      const nextY = clamp(session.startOffY + dy, minY, maxY);
      setOffset({ x: nextX, y: nextY });

      const antonCenterX = session.homeLeft + nextX + session.width * 0.5;
      const antonCenterY = session.homeTop + nextY + session.height * 0.55;
      const delCenter = getDeleteZoneCenter();
      const over = Math.hypot(antonCenterX - delCenter.x, antonCenterY - delCenter.y) < DELETE_RADIUS_PX;

      if (over !== isOverDeleteRef.current) {
        isOverDeleteRef.current = over;
        setIsOverDelete(over);
      }
    },
    [getDeleteZoneCenter],
  );

  const finishDrag = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const session = dragRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      clearTimeout(holdTimerRef.current);
      dragRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if capture was already released.
      }

      if (!session.activated) {
        if (!cancelled) {
          markGreeted();
          onOpenChatRef.current();
        }
        return;
      }

      setIsDragging(false);

      if (!cancelled && isOverDeleteRef.current) {
        const delCenter = getDeleteZoneCenter();
        setDeleteTargetPos(delCenter);
        const targetOffX = delCenter.x - (session.homeLeft + session.width * 0.5);
        const targetOffY = delCenter.y - (session.homeTop + session.height * 0.55);
        setOffset({ x: targetOffX, y: targetOffY });
        setDeleteState('deleting');
        setSpeechText(null);

        clearTimeout(deleteTimerRef.current);
        deleteTimerRef.current = setTimeout(() => {
          setDeleteState('removed');
          isOverDeleteRef.current = false;
          setIsOverDelete(false);
        }, DELETE_ANIM_MS);
        return;
      }

      isOverDeleteRef.current = false;
      setIsOverDelete(false);

      // Dropped outside X: wait 3000ms, then smoothly glide back home to bottom-right.
      clearTimeout(returnTimerRef.current);
      clearTimeout(returnEndTimerRef.current);
      returnTimerRef.current = setTimeout(() => {
        if (isDraggingRef.current || deleteStateRef.current !== 'alive') return;
        setIsReturning(true);
        setOffset({ x: 0, y: 0 });
        returnEndTimerRef.current = setTimeout(() => {
          setIsReturning(false);
        }, RETURN_GLIDE_MS);
      }, RETURN_DELAY_MS);
    },
    [getDeleteZoneCenter, markGreeted],
  );

  const onStagePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => finishDrag(e, false),
    [finishDrag],
  );

  const onStagePointerCancel = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => finishDrag(e, true),
    [finishDrag],
  );

  const onStagePointerEnter = useCallback(() => {
    pointerOverAntonRef.current = true;
  }, []);

  const onStagePointerLeave = useCallback(() => {
    pointerOverAntonRef.current = false;
  }, []);

  return {
    desktop,
    reducedMotion,
    sceneStatus,
    setSceneStatus,
    render3D: desktop && !reducedMotion && visible && deleteState !== 'removed',
    performance,
    animate,
    speechText,
    greeted,
    markGreeted,
    offset,
    isDragging,
    isReturning,
    isOverDelete,
    deleteState,
    deleteTargetPos,
    stageRef,
    deleteZoneRef,
    aimTarget,
    activeShot,
    triggerShotFX,
    clearShotFX,
    stageHandlers: {
      onPointerDown: onStagePointerDown,
      onPointerMove: onStagePointerMove,
      onPointerUp: onStagePointerUp,
      onPointerCancel: onStagePointerCancel,
      onPointerEnter: onStagePointerEnter,
      onPointerLeave: onStagePointerLeave,
    },
  };
}
