// Classifies the caller from its User-Agent into a small, fixed set of kinds,
// so the raw header never has to leave the Worker.
export const CLIENT_KINDS = [
  'bot',
  'browser',
  'missing',
  'monitor',
  'other',
  'server',
] as const;
export type ClientKind = (typeof CLIENT_KINDS)[number];

// Uptime and health checkers. Checked first: many of them also say "bot" or
// pose as a browser.
const MONITOR_TOKENS = [
  'betterstack',
  'better stack',
  'checkly',
  'freshping',
  'hetrixtools',
  'pingdom',
  'site24x7',
  'statuscake',
  'upptime',
  'uptime',
];
// Generic words that also appear in real apps (an in-app browser of a health
// app), so they only mark a monitor that does not look like a browser.
const GENERIC_MONITOR_TOKENS = ['health', 'monitor'];
const BOT_PATTERN = /bot\b|crawl|facebookexternalhit|slurp|spider/iu;
const SERVER_TOKENS = [
  'aiohttp',
  'axios/',
  'curl/',
  'finki-hub-data',
  'go-http-client',
  'httpx',
  'java/',
  'libwww-perl',
  'node-fetch',
  'okhttp',
  'python-requests',
  'python-urllib',
  'undici',
  'wget/',
];
// Node's built-in fetch sends just "node".
const NODE_PATTERN = /^node(?:\/|$)/iu;
const BROWSER_PATTERN = /^mozilla\/5\.0 \(.*(?:applewebkit|gecko)\//iu;

export const classifyClient = (
  userAgent: null | string | undefined,
): ClientKind => {
  const value = userAgent?.trim().toLowerCase() ?? '';
  if (value === '') return 'missing';
  if (MONITOR_TOKENS.some((token) => value.includes(token))) return 'monitor';
  const browser = BROWSER_PATTERN.test(value);
  if (!browser && GENERIC_MONITOR_TOKENS.some((token) => value.includes(token)))
    return 'monitor';
  if (BOT_PATTERN.test(value)) return 'bot';
  if (
    NODE_PATTERN.test(value) ||
    SERVER_TOKENS.some((token) => value.includes(token))
  )
    return 'server';
  return browser ? 'browser' : 'other';
};

// request_completed is left out for successful HEAD and OPTIONS requests, and
// for successful polls by uptime monitors or callers that send no User-Agent,
// which would otherwise dominate the event volume. Failures are always sent.
export const shouldCaptureRequest = (
  method: string,
  status: number,
  clientKind: ClientKind,
): boolean => {
  if (status >= 400) return true;
  if (method === 'HEAD' || method === 'OPTIONS') return false;
  return clientKind !== 'monitor' && clientKind !== 'missing';
};
