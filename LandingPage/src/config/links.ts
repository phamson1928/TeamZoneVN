export const WEB_APP_URL =
  import.meta.env.VITE_WEB_APP_URL?.trim().replace(/\/$/, '') ||
  'https://teamzonevnwebapp.vercel.app';
