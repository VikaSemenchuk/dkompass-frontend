const AUTH_BASE_URL = import.meta.env.VITE_AUTH_URL || 'http://localhost:5002'

export class AuthApiError extends Error {
  status: number;

  constructor(status: number) {
    super(`Auth request failed (${status})`);
    this.status = status;
  }
}

export interface RegisterResponse {
  message: string;
}
export interface TokenResponse {
  accessToken: string;
}
export interface VerifyEmailResponse extends TokenResponse {
  message: string;
}

//---------requestAuth--------

async function requestAuth<T>(
  path: string,
  body: unknown,
  accessToken?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${AUTH_BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new AuthApiError(response.status);
  }

  return (await response.json()) as T;
}

//---------requestRegister--------

export function requestRegister(
  email: string,
  password: string,
): Promise<RegisterResponse> {
  return requestAuth<RegisterResponse>('/auth/register', { email, password });
}

//---------requestVerifyEmail--------


export function requestVerifyEmail(token: string): Promise<VerifyEmailResponse> {
  return requestAuth<VerifyEmailResponse>('/auth/verify-email', { token });
}

//---------password reset--------

export function requestForgotPassword(email: string): Promise<RegisterResponse> {
  return requestAuth<RegisterResponse>('/auth/forgot-password', { email });
}

export function requestPasswordReset(accessToken: string): Promise<RegisterResponse> {
  return requestAuth<RegisterResponse>(
    '/auth/request-password-reset',
    {},
    accessToken,
  );
}

export function requestResetPassword(
  token: string,
  password: string,
): Promise<RegisterResponse> {
  return requestAuth<RegisterResponse>('/auth/reset-password', {
    token,
    password,
  });
}

//---------requestLogin--------


export function requestLogin(email: string, password: string): Promise<TokenResponse> {
  return requestAuth<TokenResponse>('/auth/login', { email, password });
}

//---------requestRefresh--------

export function requestRefresh(): Promise<TokenResponse> {
  return requestAuth<TokenResponse>('/auth/refresh', {});
}

//---------requestLogout--------

export async function requestLogout(): Promise<void> {
  const response = await fetch(`${AUTH_BASE_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new AuthApiError(response.status);
  }
}

export type AuthErrorKey =
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.emailNotVerified'
  | 'auth.errors.tooManyRequests'
  | 'auth.errors.invalidRequest'
  | 'auth.errors.network'
  | 'auth.errors.unknown';

//---------getAuthErrorKey--------


export function getAuthErrorKey(error: unknown): AuthErrorKey {
  if (!(error instanceof AuthApiError)) {
   
    return 'auth.errors.network';
  }

  switch (error.status) {
    case 400:
      return 'auth.errors.invalidRequest';
    case 401:
      return 'auth.errors.invalidCredentials';
    case 403:
      return 'auth.errors.emailNotVerified';
    case 429:
      return 'auth.errors.tooManyRequests';
    default:
      return 'auth.errors.unknown';
  }
}
