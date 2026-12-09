import { useEffect, useState, type ReactNode } from 'react';
import {
  AuthApiError,
  requestLogin,
  requestLogout,
  requestRefresh,
  requestVerifyEmail,
} from '../api/authApi';
import { AuthContext, type AuthUser } from './authContext';
import { clearStoredToken, getStoredToken, storeToken } from './tokenStorage';

function decodeToken(token: string): AuthUser | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(json) as {
      sub?: string;
      role?: string;
      exp?: number;
    };

    if (!data.sub || !data.exp) return null;
    return {
      id: data.sub,
      role: data.role ?? 'user',
      expiresAt: data.exp * 1000, 
    };
  } catch {
    return null; 
  }
}

// Asks the auth service for a new access token (the refresh cookie is sent
// automatically) and saves it.
async function fetchNewToken(): Promise<string> {
  const { accessToken } = await requestRefresh();
  storeToken(accessToken);
  return accessToken;
}

// We refresh a little before the access token expires.
const REFRESH_MARGIN_MS = 60 * 1000;

function loadValidToken(): string | null {
  const token = getStoredToken();
  if (!token) return null;

  const user = decodeToken(token);
  if (!user || user.expiresAt <= Date.now()) {
    clearStoredToken();
    return null;
  }
  return token;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(loadValidToken);

  const user = token ? decodeToken(token) : null;

  const [isLoading, setIsLoading] = useState(token === null);

  useEffect(() => {
    if (!isLoading) return;

    fetchNewToken()
      .then(setToken)
      .catch((error: unknown) => {
       
        if (!(error instanceof AuthApiError && error.status === 401)) {
          console.error('Could not refresh the session', error);
        }
      })
      .finally(() => setIsLoading(false));
  }, [isLoading]);

  useEffect(() => {
    function handleStorage() {
      setToken(loadValidToken());
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // While we have a token, a timer gets a new one before this one expires.
  // After the new token is saved, this effect runs again for the new token.
  useEffect(() => {
    if (!token) return;

    const expiresAt = decodeToken(token)?.expiresAt;
    if (!expiresAt) return;

    const delay = Math.max(expiresAt - Date.now() - REFRESH_MARGIN_MS, 0);
    const timerId = window.setTimeout(() => {
      fetchNewToken()
        .then(setToken)
        .catch((error: unknown) => {
          // 401: the refresh token is gone or has expired, so the session is over.
          if (error instanceof AuthApiError && error.status === 401) {
            clearStoredToken();
            setToken(null);
          } else {
            console.error('Could not refresh the session', error);
          }
        });
    }, delay);

    return () => window.clearTimeout(timerId);
  }, [token]);

  function startSession(newToken: string) {
    storeToken(newToken);
    setToken(newToken);
  }

  async function logout() {
    try {
      await requestLogout();
    } catch (error) {
      console.error('Logout request failed', error);
    }
    clearStoredToken();
    setToken(null);
  }

  async function login(email: string, password: string) {
    const { accessToken } = await requestLogin(email, password);
    startSession(accessToken);
  }

  async function verifyEmail(verificationToken: string) {
    const { accessToken } = await requestVerifyEmail(verificationToken);
    startSession(accessToken);
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: user !== null,
        isLoading,
        login,
        verifyEmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
