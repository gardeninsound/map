import { Suspense, type ReactNode } from 'react';
import { SceneBoundary } from './SceneBoundary';

/**
 * A screen that takes over the map (an art scene, a mini game, the arcade, a ride, the viewfinder): lazy-loaded
 * with "Loading…" meanwhile, and back to the map (`onError`) if it breaks rather than taking the map down too.
 */
export function FullScreen({ onError, children }: { onError(): void; children: ReactNode }) {
  return (
    <SceneBoundary onError={onError}>
      <Suspense fallback={<div className="scene scene-loading">Loading…</div>}>{children}</Suspense>
    </SceneBoundary>
  );
}
