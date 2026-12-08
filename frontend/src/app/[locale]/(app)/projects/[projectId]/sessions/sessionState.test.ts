import { describe, expect, it } from 'vitest';
import {
  digestEntries,
  emptySessionForm,
  formatDuration,
  liveElapsed,
  mergeEntries,
  parseTimebox,
  sessionFormErrors,
  timeboxUsage,
  timerActions,
  toSessionPayload,
} from './sessionState';
import type { ApiSessionEntry } from '@/types/api';

function entry(id: number, offset: number, extra: Partial<ApiSessionEntry> = {}): ApiSessionEntry {
  return {
    id,
    session_id: 1,
    is_deleted: false,
    type: 'note',
    body: `catatan ${id}`,
    offset_seconds: offset,
    converted_test_case: null,
    bugs: [],
    attachments: [],
    created_at: null,
    updated_at: null,
    ...extra,
  };
}

describe('formatDuration', () => {
  it('menampilkan menit:detik dan jam bila perlu', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(754)).toBe('12:34');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(-3)).toBe('00:00');
  });
});

describe('liveElapsed', () => {
  it('menambah waktu sejak respons hanya saat timer berjalan', () => {
    expect(liveElapsed({ elapsed_seconds: 600, is_running: true }, 1_000, 6_500)).toBe(605);
    expect(liveElapsed({ elapsed_seconds: 600, is_running: false }, 1_000, 60_000)).toBe(600);
    expect(liveElapsed({ elapsed_seconds: 10, is_running: true }, 5_000, 1_000)).toBe(10);
  });
});

describe('timeboxUsage', () => {
  it('membatasi persentase dan menandai lewat timebox', () => {
    expect(timeboxUsage(1800, 60)).toEqual({ percent: 50, isOver: false });
    expect(timeboxUsage(3600, 60)).toEqual({ percent: 100, isOver: false });
    expect(timeboxUsage(3700, 60)).toEqual({ percent: 100, isOver: true });
  });
});

describe('timerActions', () => {
  it('mengikuti status dan keadaan timer', () => {
    expect(timerActions({ status: 'planned', is_running: false })).toEqual(['start']);
    expect(timerActions({ status: 'in_progress', is_running: true })).toEqual(['pause', 'complete']);
    expect(timerActions({ status: 'in_progress', is_running: false })).toEqual(['resume', 'complete']);
    expect(timerActions({ status: 'completed', is_running: false })).toEqual(['reopen']);
  });
});

describe('mergeEntries', () => {
  it('menambah, mengganti, menghapus, lalu mengurutkan menurut posisi timer', () => {
    const current = [entry(1, 60), entry(2, 120)];
    const merged = mergeEntries(current, [
      { ...entry(2, 120), body: 'diubah' },
      { id: 1, session_id: 1, is_deleted: true, updated_at: null },
      entry(3, 30),
      entry(4, 120),
    ]);
    expect(merged.map((item) => item.id)).toEqual([3, 2, 4]);
    expect(merged[1].body).toBe('diubah');
  });

  it('mengembalikan daftar yang sama bila tidak ada perubahan', () => {
    const current = [entry(1, 60)];
    expect(mergeEntries(current, [])).toBe(current);
  });
});

describe('digestEntries', () => {
  it('menghitung jenis, bug, test case, dan catatan per penulis', () => {
    const digest = digestEntries([
      entry(1, 10, { type: 'bug', author: { id: 7, name: 'Raka', avatar_url: null } }),
      entry(2, 20, {
        type: 'bug',
        author: { id: 7, name: 'Raka', avatar_url: null },
        bugs: [
          { id: 30, number: 12, title: 'B', status: 'open', severity: 'major' },
          { id: 20, number: 11, title: 'A', status: 'open', severity: 'minor' },
        ],
      }),
      entry(3, 30, {
        type: 'observation',
        author: { id: 8, name: 'Dina', avatar_url: null },
        converted_test_case: { id: 5, title: 'Case', folder_id: 2, is_deleted: false },
      }),
    ]);
    expect(digest.counts).toEqual({ note: 0, observation: 1, question: 0, bug: 2 });
    expect(digest.bugs.map((bug) => [bug.number, bug.entryId])).toEqual([
      [11, 2],
      [12, 2],
    ]);
    expect(digest.testCases).toEqual([{ id: 5, title: 'Case', folder_id: 2, is_deleted: false, entryId: 3 }]);
    expect(digest.byAuthor.get(7)).toBe(2);
    expect(digest.byAuthor.get(8)).toBe(1);
  });
});

describe('form sesi', () => {
  it('memvalidasi timebox, judul, dan charter', () => {
    expect(parseTimebox('45')).toBe(45);
    expect(parseTimebox(' 90 ')).toBe(90);
    expect(parseTimebox('0')).toBeNull();
    expect(parseTimebox('1441')).toBeNull();
    expect(parseTimebox('1.5')).toBeNull();
    expect(sessionFormErrors(emptySessionForm())).toEqual({ title: true, charter: true, timebox: false });
  });

  it('pembuat otomatis menjadi tester dan payload dirapikan', () => {
    const form = {
      ...emptySessionForm(4),
      title: ' Voucher ',
      charter: ' Jelajahi ',
      areas: '  ',
      timeboxMinutes: '45',
    };
    expect(form.testerIds).toEqual([4]);
    expect(toSessionPayload(form)).toEqual({
      title: 'Voucher',
      charter: 'Jelajahi',
      areas: null,
      timebox_minutes: 45,
      tester_ids: [4],
      tag_ids: [],
    });
  });
});
