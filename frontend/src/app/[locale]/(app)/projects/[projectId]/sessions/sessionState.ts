import {
  SESSION_ENTRY_TYPES,
  type ApiSession,
  type ApiSessionEntry,
  type ApiSessionEntryBug,
  type ApiSessionEntryChange,
  type ApiSessionEntryTestCase,
  type SessionEntryTypeUid,
} from '@/types/api';

/** Durasi timer: `12:05`, atau `1:02:05` bila lebih dari satu jam. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}

/**
 * Detik berjalan saat ini. `elapsed_seconds` dihitung server saat respons dibuat; bila timer berjalan,
 * tambahkan waktu sejak respons diterima (jam lokal, jadi selisih jam server-klien tidak berpengaruh).
 */
export function liveElapsed(
  session: Pick<ApiSession, 'elapsed_seconds' | 'is_running'>,
  receivedAt: number,
  now: number
): number {
  if (!session.is_running) return session.elapsed_seconds;
  return session.elapsed_seconds + Math.max(0, Math.floor((now - receivedAt) / 1000));
}

/** Persentase timebox yang terpakai (maks. 100) dan apakah sudah melewati timebox. */
export function timeboxUsage(elapsedSeconds: number, timeboxMinutes: number) {
  const limit = Math.max(1, timeboxMinutes) * 60;
  return { percent: Math.min(100, Math.round((elapsedSeconds / limit) * 100)), isOver: elapsedSeconds > limit };
}

export type TimerAction = 'start' | 'pause' | 'resume' | 'complete' | 'reopen';

/** Aksi timer yang tersedia untuk status sesi saat ini, urut tampilan. */
export function timerActions(session: Pick<ApiSession, 'status' | 'is_running'>): TimerAction[] {
  if (session.status === 'planned') return ['start'];
  if (session.status === 'completed') return ['reopen'];
  return session.is_running ? ['pause', 'complete'] : ['resume', 'complete'];
}

function compareEntries(a: ApiSessionEntry, b: ApiSessionEntry) {
  return a.offset_seconds - b.offset_seconds || a.id - b.id;
}

/**
 * Gabungkan perubahan hasil polling ke daftar catatan: catatan baru/berubah menggantikan yang lama,
 * catatan yang dihapus dibuang. Hasil urut posisi timer.
 */
export function mergeEntries(current: ApiSessionEntry[], changes: ApiSessionEntryChange[]): ApiSessionEntry[] {
  if (changes.length === 0) return current;
  const byId = new Map(current.map((entry) => [entry.id, entry]));
  changes.forEach((change) => {
    if (change.is_deleted) byId.delete(change.id);
    else byId.set(change.id, change);
  });
  return Array.from(byId.values()).sort(compareEntries);
}

export type SessionDigest = {
  counts: Record<SessionEntryTypeUid, number>;
  bugs: (ApiSessionEntryBug & { entryId: number })[];
  testCases: (ApiSessionEntryTestCase & { entryId: number })[];
  /** Jumlah catatan per penulis (id user). */
  byAuthor: Map<number, number>;
};

/** Ringkasan sesi dari daftar catatan: jumlah per jenis, bug & test case hasil konversi, per tester. */
export function digestEntries(entries: ApiSessionEntry[]): SessionDigest {
  const counts = Object.fromEntries(SESSION_ENTRY_TYPES.map((type) => [type, 0])) as Record<
    SessionEntryTypeUid,
    number
  >;
  const bugs: SessionDigest['bugs'] = [];
  const testCases: SessionDigest['testCases'] = [];
  const byAuthor = new Map<number, number>();
  entries.forEach((entry) => {
    counts[entry.type] += 1;
    entry.bugs.forEach((bug) => bugs.push({ ...bug, entryId: entry.id }));
    if (entry.converted_test_case) testCases.push({ ...entry.converted_test_case, entryId: entry.id });
    if (entry.author) byAuthor.set(entry.author.id, (byAuthor.get(entry.author.id) ?? 0) + 1);
  });
  bugs.sort((a, b) => a.number - b.number);
  return { counts, bugs, testCases, byAuthor };
}

/** Isian form sesi (buat/ubah). */
export type SessionFormState = {
  title: string;
  charter: string;
  areas: string;
  timeboxMinutes: string;
  testerIds: number[];
  tagIds: number[];
};

export const DEFAULT_TIMEBOX_MINUTES = 60;

export function emptySessionForm(currentUserId?: number | null): SessionFormState {
  return {
    title: '',
    charter: '',
    areas: '',
    timeboxMinutes: String(DEFAULT_TIMEBOX_MINUTES),
    testerIds: currentUserId ? [currentUserId] : [],
    tagIds: [],
  };
}

export function sessionFormFrom(session: ApiSession): SessionFormState {
  return {
    title: session.title,
    charter: session.charter,
    areas: session.areas ?? '',
    timeboxMinutes: String(session.timebox_minutes),
    testerIds: (session.testers ?? []).map((tester) => tester.id),
    tagIds: (session.tags ?? []).map((tag) => tag.id),
  };
}

/** Timebox valid: bilangan bulat 1–1440 menit. */
export function parseTimebox(value: string): number | null {
  if (!/^\s*\d+\s*$/.test(value)) return null;
  const minutes = Number(value);
  return minutes >= 1 && minutes <= 1440 ? minutes : null;
}

export function sessionFormErrors(form: SessionFormState) {
  return {
    title: form.title.trim() === '',
    charter: form.charter.trim() === '',
    timebox: parseTimebox(form.timeboxMinutes) === null,
  };
}

export function toSessionPayload(form: SessionFormState) {
  return {
    title: form.title.trim(),
    charter: form.charter.trim(),
    areas: form.areas.trim() || null,
    timebox_minutes: parseTimebox(form.timeboxMinutes) ?? DEFAULT_TIMEBOX_MINUTES,
    tester_ids: form.testerIds,
    tag_ids: form.tagIds,
  };
}
