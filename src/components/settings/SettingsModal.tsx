import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Eraser, KeyRound, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { deleteAccountData } from '../../api/accountApi';
import {
  AuthApiError,
  requestDeleteAccount,
  requestPasswordReset,
  requestVerifyPassword,
} from '../../api/authApi';
import { useAuth } from '../../auth/useAuth';
import { LANGUAGE_NAMES, LANGUAGES, type AppLanguage } from '../../i18n';
import { CitySelect } from './CitySelect';
import { KompiAvatar } from './KompiAvatar';
import type { Profile } from './profile';

// Kompi's speech bubble shows the hint of the field that has the focus.
type HintKey = 'default' | 'name' | 'city' | 'language' | 'password' | 'danger';

const HINT_TEXT = {
  default: 'settings.hints.default',
  name: 'settings.hints.name',
  city: 'settings.hints.city',
  language: 'settings.hints.language',
  password: 'settings.hints.password',
  danger: 'settings.hints.danger',
} as const;

type PendingAction = 'clearProfile' | 'deleteAccount' | null;

// Solid light blue (not transparent), so the bubble and its tail look like one shape.
const BUBBLE_BG_CLASS = 'bg-[color-mix(in_srgb,var(--sky-pill)_40%,white)]';

const FIELD_CLASS =
  'min-h-10 w-full rounded-xl border border-teal-ink/15 bg-background-soft px-3.5 text-sm font-normal text-foreground transition-colors duration-150 hover:border-teal-ink/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink';

const SECONDARY_BUTTON_CLASS =
  'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-sky-pill/40 px-4 text-sm font-semibold text-emerald-ink transition-colors duration-150 hover:bg-sky-pill/70 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink';

const DANGER_BUTTON_CLASS =
  'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-red-200 bg-surface px-4 text-sm font-semibold text-red-800 transition-colors duration-150 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700';

interface ConfirmPanelProps {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  isDisabled?: boolean;
  // Optional extra content, e.g. a password field.
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

// The second step of a dangerous action: nothing is deleted before it.
function ConfirmPanel({
  message,
  confirmLabel,
  cancelLabel,
  isDisabled = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmPanelProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-3.5"
    >
      <p className="text-sm font-medium leading-snug text-red-800">{message}</p>
      {children}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          ref={cancelRef}
          type="button"
          onClick={onCancel}
          className={SECONDARY_BUTTON_CLASS}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isDisabled}
          className="min-h-10 cursor-pointer rounded-full bg-red-700 px-4 text-sm font-semibold text-white transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  profile: Profile;
  onSaveProfile: (profile: Profile, language: AppLanguage) => Promise<void>;
  onClearProfile: () => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  profile,
  onSaveProfile,
  onClearProfile,
  onClose,
}: SettingsModalProps) {
  const { t, i18n } = useTranslation();
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [name, setName] = useState(profile.displayName);
  const [city, setCity] = useState<Profile['city']>(profile.city);
  const [language, setLanguage] = useState<AppLanguage>(
    LANGUAGES.find((code) => code === i18n.language) ?? 'de',
  );
  const [hint, setHint] = useState<HintKey>('default');
  const [pending, setPending] = useState<PendingAction>(null);
  const [isPasswordMailSent, setIsPasswordMailSent] = useState(false);
  
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<
    'save' | 'clear' | 'password' | 'delete' | 'wrongPassword' | null
  >(null);
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function closeDialog() {
    dialogRef.current?.close();
  }

  async function handleSave() {
    setIsBusy(true);
    setError(null);
    try {
      await onSaveProfile({ displayName: name.trim(), city }, language);
      void i18n.changeLanguage(language);
      closeDialog();
    } catch (saveError) {
      console.error('Could not save the profile', saveError);
      setError('save');
      setIsBusy(false);
    }
  }

  async function handleClearProfile() {
    setIsBusy(true);
    setError(null);
    try {
      await onClearProfile();
      closeDialog();
    } catch (clearError) {
      console.error('Could not clear the profile', clearError);
      setError('clear');
      setIsBusy(false);
    }
  }

  // 1. check the password, so a typo deletes nothing;
  // 2. delete our own data (api), 3. delete the account (auth).
  // If step 3 fails, the user can simply try again; deleting the account first
  // could leave data behind that nobody can reach any more.
  async function handleDeleteAccount() {
    if (!token) return;

    setIsBusy(true);
    setError(null);
    try {
      await requestVerifyPassword(token, deletePassword);
      await deleteAccountData(token);
      await requestDeleteAccount(token, deletePassword);
    } catch (deleteError) {
      console.error('Could not delete the account', deleteError);
      const isWrongPassword =
        deleteError instanceof AuthApiError && deleteError.status === 403;
      setError(isWrongPassword ? 'wrongPassword' : 'delete');
      setIsBusy(false);
      return;
    }

    // Go to the start page first, so no page of the cabinet shows up
    // while the session is being closed.
    navigate('/', { replace: true });
    await logout();
  }

  async function handleResetPassword() {
    if (!token) return;

    setIsBusy(true);
    setError(null);
    try {
      await requestPasswordReset(token);
      setIsPasswordMailSent(true);
    } catch (resetError) {
      console.error('Could not request the password reset', resetError);
      setError('password');
    } finally {
      setIsBusy(false);
    }
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeDialog();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-labelledby="settings-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-teal-ink/15 bg-surface p-0 text-foreground shadow-[0_24px_64px_-16px_color-mix(in_srgb,var(--emerald-ink)_30%,transparent)] backdrop:bg-emerald-ink/40"
    >
      {/* Title and Kompi stay visible while the rest scrolls. */}
      <div className="sticky top-0 z-10 flex flex-col gap-3 bg-surface px-5 pb-3 pt-5 sm:px-6 sm:pt-6">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="settings-title"
            className="text-lg font-bold tracking-[-0.015em] text-emerald-ink"
          >
            {t('settings.title')}
          </h2>
          <button
            type="button"
            onClick={closeDialog}
            aria-label={t('settings.close')}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-background-soft text-emerald-ink transition-colors duration-150 hover:bg-sky-pill/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <KompiAvatar size={72} />
          <div
            id="kompi-hint"
            className={`relative min-h-[4.5rem] flex-1 rounded-2xl px-3.5 py-2.5 text-sm leading-snug text-emerald-ink ${BUBBLE_BG_CLASS}`}
          >
            <span
              aria-hidden="true"
              className={`absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 ${BUBBLE_BG_CLASS}`}
            />
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={hint}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
              >
                {t(HINT_TEXT[hint])}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 px-5 pb-5 sm:px-6 sm:pb-6">
        {/* ───────────── Profile and language: saved with the button below ───────────── */}
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-emerald-ink">
              {t('settings.profile.legend')}
            </h3>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground/70">
              <span>
                {t('settings.profile.name.label')}{' '}
                <span className="font-normal text-foreground/50">
                  ({t('settings.optional')})
                </span>
              </span>
              <input
                type="text"
                value={name}
                maxLength={50}
                autoComplete="off"
                placeholder={t('settings.profile.name.placeholder')}
                onChange={(event) => setName(event.target.value)}
                onFocus={() => setHint('name')}
                aria-describedby="kompi-hint"
                className={FIELD_CLASS}
              />
            </label>

            <div
              onFocus={() => setHint('city')}
              className="flex flex-col gap-1.5 text-xs font-semibold text-foreground/70"
            >
              <span id="settings-city-label">
                {t('settings.profile.city.label')}{' '}
                <span className="font-normal text-foreground/50">
                  ({t('settings.optional')})
                </span>
              </span>
              <CitySelect
                value={city}
                onChange={setCity}
                labelId="settings-city-label"
              />
            </div>
          </section>

          <fieldset
            onFocus={() => setHint('language')}
            aria-describedby="kompi-hint"
            className="min-w-0"
          >
            <legend className="mb-2 text-sm font-semibold text-emerald-ink">
              {t('settings.language.legend')}
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGES.map((code) => (
                <label
                  key={code}
                  className="flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-teal-ink/15 bg-background-soft px-2 text-center text-sm text-foreground/80 transition-colors duration-150 hover:border-teal-ink/30 has-[:checked]:border-teal-ink/40 has-[:checked]:bg-sky-pill/60 has-[:checked]:font-semibold has-[:checked]:text-emerald-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-ink"
                >
                  <input
                    type="radio"
                    name="language"
                    value={code}
                    checked={language === code}
                    onChange={() => setLanguage(code)}
                    className="sr-only"
                  />
                  {LANGUAGE_NAMES[code]}
                </label>
              ))}
            </div>
          </fieldset>

          {error === 'save' && (
            <p role="alert" className="text-sm font-medium text-red-800">
              {t('settings.error')}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeDialog}
              className={SECONDARY_BUTTON_CLASS}
            >
              {t('settings.cancel')}
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isBusy}
              className="min-h-10 cursor-pointer rounded-full border border-teal-ink/30 bg-sky-pill px-5 text-sm font-semibold text-emerald-ink transition-colors duration-150 hover:bg-sky-pill/70 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
            >
              {t('settings.save')}
            </button>
          </div>
        </div>

        <div className="h-px bg-teal-ink/10" aria-hidden="true" />

        {/* ───────────── Account ───────────── */}
        <section
          onFocus={() => setHint('password')}
          className="flex flex-col gap-3"
        >
          <h3 className="text-sm font-semibold text-emerald-ink">
            {t('settings.account.title')}
          </h3>
          <div>
            <button
              type="button"
              onClick={() => void handleResetPassword()}
              disabled={isBusy || isPasswordMailSent}
              aria-describedby="kompi-hint"
              className={SECONDARY_BUTTON_CLASS}
            >
              <KeyRound size={16} aria-hidden="true" className="text-teal-ink" />
              {t('settings.account.resetPassword')}
            </button>
          </div>
          {error === 'password' && (
            <p role="alert" className="text-sm font-medium text-red-800">
              {t('settings.error')}
            </p>
          )}
          {isPasswordMailSent && (
            <p
              role="status"
              className="rounded-2xl border border-teal-ink/15 bg-mint-soft px-4 py-3 text-sm font-medium text-emerald-ink"
            >
              {t('settings.account.passwordSent')}
            </p>
          )}
        </section>

        {/* ───────────── Danger zone ───────────── */}
        <section
          onFocus={() => setHint('danger')}
          className="flex flex-col gap-3"
        >
          <h3 className="text-sm font-semibold text-red-800">
            {t('settings.danger.title')}
          </h3>

          {pending === null && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPending('clearProfile')}
                aria-describedby="kompi-hint"
                className={DANGER_BUTTON_CLASS}
              >
                <Eraser size={16} aria-hidden="true" />
                {t('settings.danger.clearProfile.button')}
              </button>
              <button
                type="button"
                onClick={() => setPending('deleteAccount')}
                aria-describedby="kompi-hint"
                className={DANGER_BUTTON_CLASS}
              >
                <Trash2 size={16} aria-hidden="true" />
                {t('settings.danger.deleteAccount.button')}
              </button>
            </div>
          )}

          {pending === 'clearProfile' && (
            <ConfirmPanel
              message={t('settings.danger.clearProfile.confirm')}
              confirmLabel={t('settings.danger.clearProfile.yes')}
              cancelLabel={t('settings.cancel')}
              isDisabled={isBusy}
              onConfirm={() => void handleClearProfile()}
              onCancel={() => setPending(null)}
            />
          )}

          {error === 'clear' && (
            <p role="alert" className="text-sm font-medium text-red-800">
              {t('settings.error')}
            </p>
          )}

          {pending === 'deleteAccount' && (
            <ConfirmPanel
              message={t('settings.danger.deleteAccount.confirm')}
              confirmLabel={t('settings.danger.deleteAccount.yes')}
              cancelLabel={t('settings.cancel')}
              isDisabled={isBusy || deletePassword === ''}
              onConfirm={() => void handleDeleteAccount()}
              onCancel={() => {
                setPending(null);
                setDeletePassword('');
                setError(null);
              }}
            >
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-red-800">
                {t('settings.danger.deleteAccount.password')}
                <input
                  type="password"
                  value={deletePassword}
                  autoComplete="current-password"
                  onChange={(event) => setDeletePassword(event.target.value)}
                  className={FIELD_CLASS}
                />
              </label>
            </ConfirmPanel>
          )}

          {(error === 'delete' || error === 'wrongPassword') && (
            <p role="alert" className="text-sm font-medium text-red-800">
              {error === 'wrongPassword'
                ? t('settings.danger.deleteAccount.wrongPassword')
                : t('settings.error')}
            </p>
          )}
        </section>
      </div>
    </dialog>
  );
}
