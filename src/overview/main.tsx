import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '../city/ui/ui.css';
import './overview.css';
import { OverviewPage } from './OverviewPage';

// the map writes on a canvas, which doesn't wait for fonts
void document.fonts.load('16px "Press Start 2P"').finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <OverviewPage />
    </StrictMode>,
  ),
);
