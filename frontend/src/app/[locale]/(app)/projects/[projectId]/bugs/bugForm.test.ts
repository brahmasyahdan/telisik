import { describe, expect, it } from 'vitest';
import { changedFields, emptyBugForm, formFromDraft, isBugFormDirty, toPayload } from './bugForm';

describe('bug form helpers', () => {
  it('turns blank fields into null and trims text', () => {
    const payload = toPayload({
      ...emptyBugForm(),
      title: '  Crash  ',
      environment: '  ',
      public_summary: ' Ringkas ',
    });
    expect(payload.title).toBe('Crash');
    expect(payload.environment).toBeNull();
    expect(payload.description).toBeNull();
    expect(payload.public_summary).toBe('Ringkas');
  });

  it('sends only changed fields', () => {
    const initial = { ...emptyBugForm(), title: 'A', is_public: true, public_summary: 'x' };
    const current = { ...initial, status: 'resolved' as const, environment: 'staging ' };
    expect(changedFields(initial, current)).toEqual({ status: 'resolved', environment: 'staging' });
    expect(isBugFormDirty(initial, { ...initial, title: ' A ' })).toBe(false);
  });

  it('prefills from a run case draft', () => {
    const form = formFromDraft({
      title: 'Login gagal',
      description: null,
      steps_to_reproduce: '<ol><li>Buka</li></ol>',
      expected_result: null,
      actual_result: '<p>500</p>',
      severity: 'critical',
      priority: 'high',
      environment: 'browser=firefox',
      folder_id: 3,
      test_case_id: 9,
      attachments_count: 2,
    });
    expect(form).toMatchObject({
      title: 'Login gagal',
      severity: 'critical',
      folder_id: 3,
      test_case_id: 9,
      status: 'open',
    });
    expect(form.description).toBe('');
  });
});
