import { api } from './client';
import type { ApiResource } from '@/types/api';

export type HealthCheck = { ok: boolean; details?: Record<string, unknown> };

export type HealthStatus = {
  status: 'ok' | 'degraded';
  app: string;
  checks: Record<string, HealthCheck>;
};

export async function fetchHealth() {
  const res = await api.get<ApiResource<HealthStatus>>('health', undefined, { anonymous: true });
  return res.data;
}
