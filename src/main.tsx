import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {StandaloneMiniOverlayApp} from './components/StandaloneMiniOverlayApp.tsx';
import './index.css';

const isMiniOverlay =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('miniOverlay') === '1';

createRoot(document.getElementById('root')!).render(
  isMiniOverlay ? <StandaloneMiniOverlayApp /> : <App />
);
