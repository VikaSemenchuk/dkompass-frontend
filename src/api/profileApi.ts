export interface ApiProfile {
  displayName: string;
  city: string;
  language: string | null;
}

export type ApiProfileUpdate = Partial<{
  displayName: string;
  city: string;
  language: string;
}>;

export class ProfileApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ProfileApiError';
    this.status = status;
  }
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5001'
).replace(/\/+$/, '');

async function requestProfile(
  token: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${API_BASE_URL}/api/profile`, {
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
      // The error response had no JSON body, keep the default message.
    }
    throw new ProfileApiError(response.status, message);
  }

  return response;
}

export async function fetchProfile(token: string): Promise<ApiProfile> {
  const response = await requestProfile(token, { method: 'GET' });
  return (await response.json()) as ApiProfile;
}

export async function updateProfile(
  token: string,
  changes: ApiProfileUpdate,
): Promise<ApiProfile> {
  const response = await requestProfile(token, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
  return (await response.json()) as ApiProfile;
}

// The server answers 204 (no body).
export async function deleteProfile(token: string): Promise<void> {
  await requestProfile(token, { method: 'DELETE' });
}
