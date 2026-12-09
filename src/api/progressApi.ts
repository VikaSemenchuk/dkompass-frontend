export interface ApiUserProgress {
  completedSteps: string[];
  lastSituationKey: string | null;
  lastCategoryKey: string | null;
  updatedAt: string | null;
}

export class ProgressApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ProgressApiError';
    this.status = status;
  }
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5001'
).replace(/\/+$/, '');

async function requestProgress(
  token: string,
  path: string,
  options: RequestInit = {},
): Promise<ApiUserProgress> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);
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
    throw new ProgressApiError(response.status, message);
  }

  return (await response.json()) as ApiUserProgress;
}

export function fetchUserProgress(
  token: string,
  signal?: AbortSignal,
): Promise<ApiUserProgress> {
  return requestProgress(token, '/api/progress', {
    method: 'GET',
    signal,
  });
}

export function setStepCompleted(
  token: string,
  pvogId: string,
  completed: boolean,
): Promise<ApiUserProgress> {
  return requestProgress(
    token,
    `/api/progress/steps/${encodeURIComponent(pvogId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    },
  );
}

export function saveNavigationSelection(
  token: string,
  lastSituationKey: string | null,
  lastCategoryKey: string | null,
): Promise<ApiUserProgress> {
  return requestProgress(token, '/api/progress/navigation', {
    method: 'PATCH',
    body: JSON.stringify({ lastSituationKey, lastCategoryKey }),
  });
}
