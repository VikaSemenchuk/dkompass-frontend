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

    requestRefresh()
      .then(({ accessToken }) => {
        storeToken(accessToken);
        setToken(accessToken);
      })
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
