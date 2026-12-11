import { createContext } from 'react';
import type { Profile } from '../components/settings/profile';
import type { AppLanguage } from '../i18n';

export interface ProfileContextValue {
  profile: Profile;
  isReady: boolean;
  saveProfile: (profile: Profile, language: AppLanguage) => Promise<void>;
  clearProfile: () => Promise<void>;
}

export const ProfileContext = createContext<ProfileContextValue | null>(null);
