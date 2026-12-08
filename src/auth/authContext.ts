import { createContext } from 'react';

export interface AuthUser {
  id: string;
  role: string;
  expiresAt: number; 
}

export interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  verifyEmail: (verificationToken: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
