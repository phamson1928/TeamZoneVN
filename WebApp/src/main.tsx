import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './index.css';
import App from './App';
import { applyThemeToDom, useThemeStore } from '@/store/useThemeStore';

applyThemeToDom(useThemeStore.getState().theme);

const googleClientId =
  import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || 'unconfigured-client-id';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={googleClientId}>
      <App />
    </GoogleOAuthProvider>
  </StrictMode>,
);
