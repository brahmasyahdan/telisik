import type { ApiBug, ApiBugDraft, ApiBugInput, BugSeverityUid, BugStatusUid, PriorityUid } from '@/types/api';

/** Nilai form bug di editor (string kosong = tidak diisi). */
export type BugFormState = {
  title: string;
  description: string;
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
  severity: BugSeverityUid;
  priority: PriorityUid;
  status: BugStatusUid;
  environment: string;
  assignee_id: number | null;
  folder_id: number | null;
  test_case_id: number | null;
  is_public: boolean;
  public_summary: string;
};

const RICH_TEXT_FIELDS = ['description', 'steps_to_reproduce', 'expected_result', 'actual_result'] as const;
const TEXT_FIELDS = ['environment', 'public_summary'] as const;

export function emptyBugForm(): BugFormState {
  return {
    title: '',
    description: '',
    steps_to_reproduce: '',
    expected_result: '',
    actual_result: '',
    severity: 'major',
    priority: 'medium',
    status: 'open',
    environment: '',
    assignee_id: null,
    folder_id: null,
    test_case_id: null,
    is_public: false,
    public_summary: '',
  };
}

export function formFromBug(bug: ApiBug): BugFormState {
  return {
    title: bug.title,
    description: bug.description ?? '',
    steps_to_reproduce: bug.steps_to_reproduce ?? '',
    expected_result: bug.expected_result ?? '',
    actual_result: bug.actual_result ?? '',
    severity: bug.severity,
    priority: bug.priority,
    status: bug.status,
    environment: bug.environment ?? '',
    assignee_id: bug.assignee?.id ?? null,
    folder_id: bug.folder_id,
    test_case_id: bug.test_case_id,
    is_public: bug.is_public,
    public_summary: bug.public_summary ?? '',
  };
}

export function formFromDraft(draft: ApiBugDraft): BugFormState {
  return {
    ...emptyBugForm(),
    title: draft.title ?? '',
    description: draft.description ?? '',
    steps_to_reproduce: draft.steps_to_reproduce ?? '',
    expected_result: draft.expected_result ?? '',
    actual_result: draft.actual_result ?? '',
    severity: draft.severity ?? 'major',
    priority: draft.priority ?? 'medium',
    environment: draft.environment ?? '',
    folder_id: draft.folder_id ?? null,
    test_case_id: draft.test_case_id ?? null,
  };
}

/** Payload API dari form: string kosong menjadi null, spasi di tepi dibuang. */
export function toPayload(form: BugFormState): ApiBugInput & { title: string } {
  const payload: ApiBugInput & { title: string } = { ...form, title: form.title.trim() };
  for (const field of RICH_TEXT_FIELDS) {
    payload[field] = form[field] === '' ? null : form[field];
  }
  for (const field of TEXT_FIELDS) {
    const value = form[field].trim();
    payload[field] = value === '' ? null : value;
  }
  return payload;
}

/** Hanya field yang berubah (agar Reporter tidak terkena aturan publikasi Manager). */
export function changedFields(initial: BugFormState, current: BugFormState): ApiBugInput {
  const before = toPayload(initial);
  const after = toPayload(current);
  return Object.fromEntries(
    (Object.keys(after) as (keyof ApiBugInput)[])
      .filter((key) => before[key] !== after[key])
      .map((key) => [key, after[key]])
  ) as ApiBugInput;
}

export function isBugFormDirty(initial: BugFormState, current: BugFormState): boolean {
  return Object.keys(changedFields(initial, current)).length > 0;
}

/**
 * Form untuk bug tambahan dalam satu laporan (mis. bug a.1, a.2 dari test case yang sama): konteks
 * disalin dari bug pertama, isi bug dikosongkan.
 */
export function formForNextDraft(base: BugFormState): BugFormState {
  return {
    ...emptyBugForm(),
    status: base.status,
    priority: base.priority,
    environment: base.environment,
    assignee_id: base.assignee_id,
    folder_id: base.folder_id,
    test_case_id: base.test_case_id,
  };
}
