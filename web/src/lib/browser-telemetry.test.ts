/* eslint-disable camelcase -- PostHog property names are snake_case. */
import { describe, expect, it } from 'vitest';

import {
  exceptionDimensions,
  observeErrors,
  pageviewReferrerKind,
  referrerKind,
} from '@/lib/browser-telemetry';

const ORIGIN = 'https://app.finki-hub.com';
const FILE = `${ORIGIN}/assets/index-B1c2D3e4.js`;

const errorWith = (stack: string) => {
  const error = new Error('secret');
  Object.defineProperties(error, {
    name: { value: 'TypeError' },
    stack: { value: stack },
  });
  return error;
};

const observe = () => {
  const events: Array<Record<string, unknown>> = [];
  const listeners = new Map<string, (event: unknown) => void>();
  const stop = observeErrors(
    (event, properties) => {
      events.push({ event, ...properties });
    },
    'app',
    {
      origin: ORIGIN,
      source: {
        addEventListener: (type: string, listener: unknown) => {
          listeners.set(type, listener as (event: unknown) => void);
        },
        removeEventListener: (type: string) => {
          listeners.delete(type);
        },
      },
    },
  );
  return {
    events,
    fail: (error: unknown, extra = {}) => {
      listeners.get('error')?.({ error, filename: '', message: '', ...extra });
    },
    listeners,
    reject: (reason: unknown) => {
      listeners.get('unhandledrejection')?.({ reason });
    },
    stop,
  };
};

describe('observeErrors', () => {
  it('reports the type and own frames, oldest first, without the message', () => {
    const { events, fail } = observe();
    fail(
      errorWith(
        [
          'TypeError: secret',
          `    at save (${FILE}?q=secret:1:20)`,
          '    at chrome-extension://abc/content.js:3:4',
          `    at async run (${FILE}:5:6)`,
        ].join('\n'),
      ),
    );

    expect(events).toEqual([
      {
        $exception_list: [
          {
            mechanism: { handled: false, synthetic: false },
            stacktrace: {
              frames: [
                {
                  colno: 6,
                  filename: FILE,
                  function: 'run',
                  in_app: true,
                  lineno: 5,
                  platform: 'web:javascript',
                },
                {
                  colno: 20,
                  filename: FILE,
                  function: 'save',
                  in_app: true,
                  lineno: 1,
                  platform: 'web:javascript',
                },
              ],
              type: 'raw',
            },
            type: 'TypeError',
            value: 'Redacted',
          },
        ],
        event: '$exception',
      },
    ]);
    expect(JSON.stringify(events)).not.toContain('secret');
  });

  it('parses Firefox and Safari stacks', () => {
    const { events, reject } = observe();
    reject(errorWith(`save@${FILE}:1:20\n${FILE}:5:6\n[native code]`));

    expect(JSON.stringify(events)).toContain('"function":"save"');
    expect(JSON.stringify(events)).toContain('"lineno":5');
  });

  it('ignores extensions, cross-origin scripts and ResizeObserver loops', () => {
    const { events, fail, reject } = observe();
    fail(errorWith('TypeError: secret\n    at chrome-extension://a/b.js:1:2'));
    fail(
      errorWith(`TypeError: secret\n    at f (${ORIGIN}.evil.test/a.js:1:2)`),
    );
    fail(undefined, { message: 'Script error.' });
    fail(undefined, {
      filename: FILE,
      message: 'ResizeObserver loop limit exceeded',
    });
    reject(errorWith('Error: secret\n    at moz-extension://a/b.js:1:2'));

    expect(events).toEqual([]);
  });

  it('reports a rejection that is not an error by type only', () => {
    const { events, reject } = observe();
    reject({ secret: true });

    expect(events).toEqual([
      {
        $exception_list: [
          {
            mechanism: { handled: false, synthetic: false },
            type: 'UnhandledRejection',
            value: 'Redacted',
          },
        ],
        event: '$exception',
      },
    ]);
  });

  it('sends one event per fingerprint, ten per page load, until stopped', () => {
    const { events, fail, listeners, stop } = observe();
    for (let index = 0; index < 20; index += 1) {
      const stack = `Error: x\n    at f${String(index)} (${FILE}:1:2)`;
      fail(errorWith(stack));
      fail(errorWith(stack));
    }

    expect(events).toHaveLength(10);

    stop();

    expect(listeners.size).toBe(0);
  });

  it('never throws', () => {
    const { events, fail } = observe();
    const hostile = new Error('secret');
    Object.defineProperty(hostile, 'stack', {
      get: () => {
        throw new Error('trap');
      },
    });

    expect(() => {
      fail(hostile);
    }).not.toThrow();
    expect(events).toEqual([]);
  });
});

const exception = (frame: Record<string, unknown>) => ({
  $exception_list: [
    {
      extra: 'secret',
      stacktrace: { frames: [frame], type: 'raw' },
      type: 'TypeError',
      value: 'secret',
    },
  ],
  secret: 'secret',
});

describe('exceptionDimensions', () => {
  it('rebuilds the exception and its fingerprint without the build hash', () => {
    const result = exceptionDimensions(
      exception({
        colno: 2,
        context_line: 'secret',
        filename: `${FILE}?q=secret#secret`,
        function: 'secret value',
        lineno: 1,
      }),
      'app',
      ORIGIN,
    );

    expect(result).toEqual({
      $exception_fingerprint: 'app:TypeError:index.js:?',
      $exception_list: [
        {
          mechanism: { handled: false, synthetic: false },
          stacktrace: {
            frames: [
              {
                colno: 2,
                filename: FILE,
                function: '?',
                in_app: true,
                lineno: 1,
                platform: 'web:javascript',
              },
            ],
            type: 'raw',
          },
          type: 'TypeError',
          value: 'Redacted',
        },
      ],
    });
  });

  it('drops events without a usable exception', () => {
    const foreign = { colno: 1, filename: 'https://a.test/b.js', lineno: 1 };

    expect(exceptionDimensions({}, 'app', ORIGIN)).toBeNull();
    expect(
      exceptionDimensions({ $exception_list: ['x'] }, 'app', ORIGIN),
    ).toBeNull();
    expect(exceptionDimensions(exception(foreign), 'app', ORIGIN)).toBeNull();
  });

  it('replaces an unsafe type', () => {
    expect(
      exceptionDimensions(
        { $exception_list: [{ type: 'secret value' }] },
        'app',
        ORIGIN,
      ),
    ).toMatchObject({
      $exception_fingerprint: 'app:Error',
      $exception_list: [{ type: 'Error' }],
    });
  });
});

describe('referrerKind', () => {
  it.each([
    ['', 'direct'],
    ['https://finki-hub.com/', 'internal'],
    ['https://courses.finki-hub.com/?q=secret', 'internal'],
    ['https://finki.ukim.mk/', 'finki'],
    ['https://courses.finki.ukim.mk/', 'finki'],
    ['https://discord.com/channels/1', 'discord'],
    ['https://www.google.com/', 'search'],
    ['https://www.google.com.mk/', 'search'],
    ['https://classroom.google.com/', 'other'],
    ['https://gemini.google.com/', 'ai'],
    ['https://l.facebook.com/', 'social'],
    ['https://notfinki-hub.com/', 'other'],
    ['https://finki-hub.com.evil.test/', 'other'],
    ['not a url', 'other'],
  ])('maps %s to %s', (referrer, kind) => {
    expect(referrerKind(referrer)).toBe(kind);
  });
});

describe('pageviewReferrerKind', () => {
  it('counts in-app navigation as internal', () => {
    expect(pageviewReferrerKind('pushState')).toBe('internal');
    expect(pageviewReferrerKind(undefined)).toBe('direct');
  });
});
