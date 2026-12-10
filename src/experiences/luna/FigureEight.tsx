import { tone } from '../../city';
import { figureEightScript } from '../../content/lunaPark';
import { FigureEightScene } from './FigureEightScene';
import { LunaRide } from './LunaRide';

const makeScene = (host: HTMLDivElement, onFinished: () => void, watch: boolean) =>
  new FigureEightScene(host, { onFinished, onClack: () => tone(180, 0.03, 'square', 0.02) }, watch);

/**
 * Riding Luna Park's Great Figure Eight (1907): up the chain lift, 150 feet over Elliott Bay
 * at dusk, and round both loops. Drag to look round. With reduced motion you watch the train
 * go round from the boardwalk instead. The screen around it: `LunaRide`.
 */
export default function FigureEight({ onExit }: { onExit(): void }) {
  return (
    <LunaRide
      onExit={onExit}
      script={figureEightScript}
      doneName="Back in the station"
      label="Riding the Great Figure Eight, a wooden roller coaster on Luna Park's pier at Duwamish Head, over Elliott Bay at dusk."
      makeScene={makeScene}
    />
  );
}
