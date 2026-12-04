import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthToken } from './client';
import { addMember, fetchProjects, removeMember, searchMemberCandidates } from './projects';
import { createTag } from './tags';

function ok(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('projects api', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test/api/v1');
    vi.stubGlobal('fetch', fetchMock);
    setAuthToken('t');
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('lists my projects with scope', async () => {
    fetchMock.mockResolvedValue(ok({ data: [], meta: {}, links: {} }));
    await fetchProjects({ scope: 'mine' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/projects?scope=mine');
  });

  it('adds a member with a string role', async () => {
    fetchMock.mockResolvedValue(ok({ data: { id: 9, role: 'developer' } }, 201));
    const member = await addMember(3, 7, 'developer');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/projects/3/members');
    expect(JSON.parse(init.body)).toEqual({ user_id: 7, role: 'developer' });
    expect(member.id).toBe(9);
  });

  it('removes a member by membership id', async () => {
    fetchMock.mockResolvedValue(ok(null, 204));
    await removeMember(3, 9);
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/projects/3/members/9');
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
  });

  it('searches member candidates', async () => {
    fetchMock.mockResolvedValue(ok({ data: [{ id: 1, name: 'Budi' }] }));
    const users = await searchMemberCandidates(3, 'bud');
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/projects/3/member-candidates?q=bud');
    expect(users[0].name).toBe('Budi');
  });

  it('creates a tag under the project', async () => {
    fetchMock.mockResolvedValue(ok({ data: { id: 1, project_id: 3, name: 'smoke' } }, 201));
    const tag = await createTag(3, 'smoke');
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/projects/3/tags');
    expect(tag.name).toBe('smoke');
  });
});
