import { useState, type ReactNode } from 'react';
import { useAuth } from '../auth/useAuth';
import { EMPTY_PROFILE, type Profile } from '../components/settings/profile';
import { ProfileContext } from './profileContext';

interface StoredProfile {
  ownerId: string | null;
  profile: Profile;
}

// One profile for the whole app, so the header and the cabinet show the same data.
// Demo version: the profile lives only in memory until the backend step.
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [stored, setStored] = useState<StoredProfile>({
    ownerId: null,
    profile: EMPTY_PROFILE,
  });

  // The stored profile belongs to one user. After a logout or a login as
  // another user it is simply not used, so data never leaks between accounts.
  const profile =
    stored.ownerId !== null && stored.ownerId === userId
      ? stored.profile
      : EMPTY_PROFILE;

  function saveProfile(nextProfile: Profile) {
    setStored({ ownerId: userId, profile: nextProfile });
  }

  function clearProfile() {
    setStored({ ownerId: userId, profile: EMPTY_PROFILE });
  }

  return (
    <ProfileContext.Provider value={{ profile, saveProfile, clearProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}
