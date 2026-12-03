import { describe, expect, it } from 'vitest';

import { classifyClient, shouldCaptureRequest } from '@/client-kind.js';

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const UPTIME_KUMA = 'Uptime-Kuma/2.0.0';

describe('classifyClient', () => {
  it.each([
    [undefined, 'missing'],
    [null, 'missing'],
    ['', 'missing'],
    [' '.repeat(3), 'missing'],
    [CHROME, 'browser'],
    [
      'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
      'browser',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
      'browser',
    ],
    [UPTIME_KUMA, 'monitor'],
    [
      'Mozilla/5.0+(compatible; UptimeRobot/2.0; https://uptimerobot.com/)',
      'monitor',
    ],
    ['Better Uptime Bot Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'monitor'],
    ['Better Stack Better Uptime Bot', 'monitor'],
    ['Pingdom.com_bot_version_1.4_(https://www.pingdom.com/)', 'monitor'],
    ['Mozilla/5.0 (compatible; StatusCake)', 'monitor'],
    [
      'Mozilla/5.0 (compatible; Site24x7; +https://www.site24x7.com/)',
      'monitor',
    ],
    ['Mozilla/5.0 (compatible; Cloudflare-Healthchecks/1.0)', 'monitor'],
    ['Freshping/1.0', 'monitor'],
    ['HetrixTools Uptime Monitoring Bot', 'monitor'],
    ['Checkly/1.0 (https://www.checklyhq.com)', 'monitor'],
    ['Upptime/1.0', 'monitor'],
    ['my-health-probe', 'monitor'],
    ['internal-monitor/3', 'monitor'],
    [
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36 MyHealthApp/1.2',
      'browser',
    ],
    [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +https://www.google.com/bot.html)',
      'bot',
    ],
    [
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +https://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
      'bot',
    ],
    ['facebookexternalhit/1.1', 'bot'],
    ['Mozilla/5.0 (compatible; AhrefsSpider/1.0)', 'bot'],
    ['node', 'server'],
    ['undici', 'server'],
    ['curl/8.11.1', 'server'],
    ['Wget/1.25.0', 'server'],
    ['python-requests/2.32.3', 'server'],
    ['Go-http-client/2.0', 'server'],
    ['finki-hub-data (+https://github.com/finki-hub/data)', 'server'],
    ['Opera/9.80 (Windows NT 6.1)', 'other'],
    ['something-else', 'other'],
  ] as const)('classifies %j as %s', (userAgent, kind) => {
    expect(classifyClient(userAgent)).toBe(kind);
  });
});

describe('shouldCaptureRequest', () => {
  it.each([
    { expected: true, kind: 'browser', method: 'GET', status: 200 },
    { expected: true, kind: 'server', method: 'GET', status: 304 },
    { expected: true, kind: 'bot', method: 'GET', status: 200 },
    { expected: true, kind: 'other', method: 'GET', status: 200 },
    { expected: false, kind: 'monitor', method: 'GET', status: 200 },
    { expected: false, kind: 'monitor', method: 'GET', status: 301 },
    { expected: false, kind: 'missing', method: 'GET', status: 200 },
    { expected: true, kind: 'monitor', method: 'GET', status: 404 },
    { expected: true, kind: 'monitor', method: 'GET', status: 502 },
    { expected: true, kind: 'missing', method: 'GET', status: 500 },
    { expected: false, kind: 'browser', method: 'HEAD', status: 200 },
    { expected: true, kind: 'monitor', method: 'HEAD', status: 500 },
    { expected: false, kind: 'browser', method: 'OPTIONS', status: 204 },
  ] as const)(
    '$method $status from $kind: $expected',
    ({ expected, kind, method, status }) => {
      expect(shouldCaptureRequest(method, status, kind)).toBe(expected);
    },
  );
});
