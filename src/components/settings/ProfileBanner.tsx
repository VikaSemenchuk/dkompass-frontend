import { useTranslation } from 'react-i18next';
import { KompiAvatar } from './KompiAvatar';
import { isProfileEmpty, type Profile } from './profile';

interface ProfileBannerProps {
  profile: Profile;
  isNudgeDismissed: boolean;
  onOpenSettings: () => void;
  onDismissNudge: () => void;
}

// Shown in the cabinet card.
// Profile filled in: a short greeting. Profile empty: Kompi's invitation.
export function ProfileBanner({
  profile,
  isNudgeDismissed,
  onOpenSettings,
  onDismissNudge,
}: ProfileBannerProps) {
  const { t } = useTranslation();

  if (!isProfileEmpty(profile)) {
    const greeting = profile.displayName
      ? t('settings.greeting', { name: profile.displayName })
      : '';

    return (
      <p className="truncate px-4 pt-3">
        {greeting && (
          <span className="font-script text-2xl font-bold leading-none text-teal-ink">
            {greeting}
          </span>
        )}
        {greeting && profile.city && ' · '}
        {profile.city && (
          <span className="text-xs font-semibold text-foreground/60">
            {profile.city}
          </span>
        )}
      </p>
    );
  }

  if (isNudgeDismissed) return null;

  return (
    <div className="mx-3.5 mt-3 flex items-center gap-3 rounded-2xl border-[1.5px] border-peach bg-sky-pill/35 p-3">
      <KompiAvatar size={56} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold leading-snug text-emerald-ink">
          {t('settings.nudge.text')}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-8 cursor-pointer rounded-full border border-teal-ink/60 bg-transparent px-3.5 text-xs font-semibold text-emerald-ink transition-colors duration-150 hover:bg-teal-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            {t('settings.nudge.yes')}
          </button>
          <button
            type="button"
            onClick={onDismissNudge}
            className="min-h-8 cursor-pointer rounded-full px-3 text-xs font-semibold text-foreground/70 transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            {t('settings.nudge.later')}
          </button>
        </div>
      </div>
    </div>
  );
}
