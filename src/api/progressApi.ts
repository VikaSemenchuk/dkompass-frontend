import { getOrCreateClientId } from './clientId';

export interface ApiUserProgress {
  completedSteps: string[];
  lastSituationKey: string | null;
  lastCategoryKey: string | null;
  updatedAt: string | null;
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5001'
).replace(/\/+$/, '');

async function requestProgress(
  path: string,
  options: RequestInit = {},
): Promise<ApiUserProgress> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  headers.set('X-Client-Id', getOrCreateClientId());
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: string };
      if (typeof body?.error === 'string' && body.error.trim()) {
        message = body.error;
      }
    } catch {
      // Ignore JSON parse failures on error responses
    }
    throw new Error(message);
  }

  return (await response.json()) as ApiUserProgress;
}

export function fetchUserProgress(
  signal?: AbortSignal,
): Promise<ApiUserProgress> {
  return requestProgress('/api/progress', {
    method: 'GET',
    signal,
  });
}

export function setStepCompleted(
  pvogId: string,
  completed: boolean,
): Promise<ApiUserProgress> {
  return requestProgress(
    `/api/progress/steps/${encodeURIComponent(pvogId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    },
  );
}

export function saveNavigationSelection(
  lastSituationKey: string | null,
  lastCategoryKey: string | null,
): Promise<ApiUserProgress> {
  return requestProgress('/api/progress/navigation', {
    method: 'PATCH',
    body: JSON.stringify({ lastSituationKey, lastCategoryKey }),
  });
}
