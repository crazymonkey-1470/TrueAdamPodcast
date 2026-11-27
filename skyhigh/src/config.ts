export const SITE_URL: string = (import.meta.env.VITE_SITE_URL as string | undefined) || (typeof location !== 'undefined' ? location.origin : '');
export const LAUNCH_DATE: string = (import.meta.env.VITE_LAUNCH_DATE as string | undefined) || '2026-11-27';
export const PROMPT_MS = 20_000;
