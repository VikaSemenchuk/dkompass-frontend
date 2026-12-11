import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  deleteProfile,
  fetchProfile,
  updateProfile,
  type ApiProfile,
} from '../api/profileApi';
import { useAuth } from '../auth/useAuth';
import {
  CITIES,
  EMPTY_PROFILE,
  type Profile,
} from '../components/settings/profile';
import i18n, { LANGUAGES, type AppLanguage } from '../i18n';
import { ProfileContext } from './profileContext';

interface StoredProfile {
  ownerId: string | null;
  profile: Profile;
}

// The server sends plain strings, so we keep only values we know.
function toProfile(data: ApiProfile): Profile {
  return {
    displayName: data.displayName,
    city: CITIES.find((city) => city === data.city) ?? '',
  };
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const userId = user?.id ?? null;

  const [stored, setStored] = useState<StoredProfile>({
    ownerId: null,
    profile: EMPTY_PROFILE,
  });

  // The token is renewed every few minutes, but the profile must be loaded
  // once per user. This ref remembers for which user we already asked.
  const loadedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!userId || !token) {
      loadedForRef.current = null;
      return;
    }
    if (loadedForRef.current === userId) return;
    loadedForRef.current = userId;

    fetchProfile(token)
      .then((data) => {
        // The user may have logged out while we were waiting.
        if (loadedForRef.current !== userId) return;

        setStored({ ownerId: userId, profile: toProfile(data) });

        const savedLanguage = LANGUAGES.find((code) => code === data.language);
        if (savedLanguage) void i18n.changeLanguage(savedLanguage);
      })
      .catch((error: unknown) => {
        console.error('Could not load the profile', error);
   
        if (loadedForRef.current === userId) loadedForRef.current = null;
      });
  }, [userId, token]);

  // The stored profile belongs to one user. After a logout or a login as
  // another user it is simply not used, so data never leaks between accounts.
  const isReady = stored.ownerId !== null && stored.ownerId === userId;
  const profile = isReady ? stored.profile : EMPTY_PROFILE;

  async function saveProfile(nextProfile: Profile, language: AppLanguage) {
    if (!token) throw new Error('Not signed in');

    const data = await updateProfile(token, {
      displayName: nextProfile.displayName,
      city: nextProfile.city,
      language,
    });
    setStored({ ownerId: userId, profile: toProfile(data) });
  }

  async function clearProfile() {
    if (!token) throw new Error('Not signed in');

    await deleteProfile(token);
    setStored({ ownerId: userId, profile: EMPTY_PROFILE });
  }

  return (
    <ProfileContext.Provider
      value={{ profile, isReady, saveProfile, clearProfile }}
    >
      {children}
    </ProfileContext.Provider>
  );
}
