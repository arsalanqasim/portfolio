import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Performance, ScreenPoint } from './character';

const Scene = lazy(() => import('./AntonScene'));

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.warn('Anton 3D fallback:', error.message);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export type SceneStatus = 'static' | 'loading' | 'ready' | 'failed';

interface AntonFigureProps {
  performance: Performance;
  render3D: boolean;
  aimTarget?: ScreenPoint | null;
  onShotTrigger?: (muzzleScreenPos: ScreenPoint) => void;
  sampleTime?: number;
  onStatus?: (status: SceneStatus) => void;
}

export default function AntonFigure({
  performance,
  render3D,
  aimTarget,
  onShotTrigger,
  sampleTime,
  onStatus,
}: AntonFigureProps) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  const useScene = render3D && !failed;

  useEffect(() => {
    onStatus?.(failed ? 'failed' : !render3D ? 'static' : ready ? 'ready' : 'loading');
  }, [render3D, ready, failed, onStatus]);

  useEffect(() => {
    if (!useScene || ready) return;
    const timeout = setTimeout(onError, 45000);
    return () => clearTimeout(timeout);
  }, [useScene, ready, onError]);

  return (
    <span
      className="anton-figure"
      aria-hidden="true"
      data-renderer={useScene && ready ? 'webgl' : 'static'}
      data-performance={performance.state}
    >
      <img
        src="/anton/anton-editorial.png"
        alt=""
        width="720"
        height="900"
        draggable={false}
        className={useScene && ready ? 'anton-fallback is-loaded' : 'anton-fallback'}
      />
      {useScene && (
        <SceneBoundary onError={onError}>
          <Suspense fallback={null}>
            <Scene
              performance={performance}
              aimTarget={aimTarget}
              onShotTrigger={onShotTrigger}
              sampleTime={sampleTime}
              onReady={onReady}
              onError={onError}
            />
          </Suspense>
        </SceneBoundary>
      )}
    </span>
  );
}
