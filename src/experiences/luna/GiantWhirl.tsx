import { whirlScript } from '../../content/lunaPark';
import { GiantWhirlScene } from './GiantWhirlScene';
import { LunaRide } from './LunaRide';

const makeScene = (host: HTMLDivElement, onFinished: () => void, watch: boolean) => new GiantWhirlScene(host, { onFinished }, watch);

/**
 * Riding Luna Park's Giant Whirl (idea box #41): a circle swing at dusk, flung out over the
 * boardwalk and the bay as the tower spins up. Drag to look round. With reduced motion you
 * watch from the boardwalk. The screen around it: `LunaRide`.
 */
export default function GiantWhirl({ onExit }: { onExit(): void }) {
  return (
    <LunaRide
      onExit={onExit}
      script={whirlScript}
      doneName="Back on the boardwalk"
      label="Riding the Giant Whirl, a circle swing on Luna Park's pier at Duwamish Head, swung out over the boardwalk and Elliott Bay at dusk."
      makeScene={makeScene}
    />
  );
}
