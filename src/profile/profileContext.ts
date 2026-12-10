import { createContext } from 'react';
import type { Profile } from '../components/settings/profile';

export interface ProfileContextValue {
  profile: Profile;
  saveProfile: (profile: Profile) => void;
  clearProfile: () => void;
}

export const ProfileContext = createContext<ProfileContextValue | null>(null);
