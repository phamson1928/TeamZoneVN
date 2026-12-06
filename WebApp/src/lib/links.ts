export const LANDING_PAGE_URL =
  import.meta.env.VITE_LANDING_URL?.trim().replace(/\/$/, '') ||
  'https://teamzonevn-landing.vercel.app';

export const MOBILE_DOWNLOAD_URL = `${LANDING_PAGE_URL}/#cta`;
