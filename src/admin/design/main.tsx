import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/press-start-2p/400.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
// the map's own styles, so every piece of UI here looks exactly as it does on the map
import '../../city/ui/ui.css';
import '../../styles.css';
import './design.css';
import { DesignPage } from './DesignPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DesignPage />
  </StrictMode>,
);
