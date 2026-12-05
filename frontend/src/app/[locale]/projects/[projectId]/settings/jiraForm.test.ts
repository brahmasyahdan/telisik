import { describe, expect, it } from 'vitest';
import { emptyJiraForm, formFromConnection, isJiraFormDirty, toJiraPayload } from './jiraForm';
import type { ApiJiraConnection } from '@/types/api';

const connection: ApiJiraConnection = {
  id: 1,
  provider: 'jira',
  is_enabled: true,
  is_configured: true,
  base_url: 'https://acme.atlassian.net',
  email: 'qa@acme.test',
  has_api_token: true,
  project_key: 'TEL',
  issue_type: 'Bug',
  severity_priority_map: { critical: 'Highest', major: 'High' },
  status_map: [{ external: 'Done', status: 'resolved' }],
  webhook_url: 'http://api/webhooks/jira/1',
  webhook_secret: 's',
  last_polled_at: null,
  last_error: null,
  last_error_at: null,
  updated_at: null,
};

describe('jira settings form', () => {
  it('maps a connection to form state without the token', () => {
    const form = formFromConnection(connection);
    expect(form.api_token).toBe('');
    expect(form.severity_priority_map).toEqual({ critical: 'Highest', major: 'High', minor: '', trivial: '' });
    expect(form.status_map).not.toBe(connection.status_map);
  });

  it('builds a payload that keeps the stored token when empty', () => {
    const form = {
      ...formFromConnection(connection),
      project_key: ' tel ',
      email: '  ',
      status_map: [
        { external: ' In Review ', status: 'in_progress' as const },
        { external: '', status: 'open' as const },
      ],
    };
    const payload = toJiraPayload(form);
    expect(payload).not.toHaveProperty('api_token');
    expect(payload.project_key).toBe('TEL');
    expect(payload.email).toBeNull();
    expect(payload.status_map).toEqual([{ external: 'In Review', status: 'in_progress' }]);
    expect(toJiraPayload({ ...form, api_token: ' baru ' }).api_token).toBe('baru');
  });

  it('detects changes', () => {
    const form = formFromConnection(connection);
    expect(isJiraFormDirty(form, { ...form })).toBe(false);
    expect(isJiraFormDirty(form, { ...form, api_token: 'x' })).toBe(true);
    expect(isJiraFormDirty(emptyJiraForm, { ...emptyJiraForm, status_map: [{ external: '', status: 'open' }] })).toBe(
      false
    );
  });
});
