import { describe, expect, it } from 'vitest';

import { groupSessionsByYear } from './sessions';

describe('exam session schedules', () => {
  it('links each session by its stable link and labels its file type', () => {
    const years = groupSessionsByYear({
      '2025/2026 Јануари': {
        filename: 'Jan_2025_2026.PDF',
        link: '/exam-sessions/2025-2026-januari',
      },
      '2025/2026 Јуни': {
        filename: 'jun_2025_2026.xlsx',
        link: '/exam-sessions/2025-2026-juni',
      },
      'Поправен рок': {
        filename: 'popraven.pdf',
        link: '/exam-sessions/popraven-rok',
      },
    });

    expect(years).toEqual([
      {
        sessions: [
          {
            fileType: 'pdf',
            label: 'Јануари',
            name: '2025/2026 Јануари',
            url: 'https://data.finki-hub.com/exam-sessions/2025-2026-januari',
          },
          {
            fileType: 'xlsx',
            label: 'Јуни',
            name: '2025/2026 Јуни',
            url: 'https://data.finki-hub.com/exam-sessions/2025-2026-juni',
          },
        ],
        year: '2025/2026',
      },
      {
        sessions: [
          {
            fileType: 'pdf',
            label: 'Поправен рок',
            name: 'Поправен рок',
            url: 'https://data.finki-hub.com/exam-sessions/popraven-rok',
          },
        ],
        year: 'Останато',
      },
    ]);
  });
});
