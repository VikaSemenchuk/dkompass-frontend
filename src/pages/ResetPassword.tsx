import { useState, type SubmitEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getAuthErrorKey,
  requestResetPassword,
  type AuthErrorKey,
} from '../api/authApi';
import {
  validatePassword,
  validatePasswordRepeat,
  type ValidationErrorKey,
} from '../auth/validation';
import { AuthCard } from '../components/auth/AuthCard';
import { FormAlert } from '../components/auth/FormAlert';
import { FormField } from '../components/auth/FormField';
import { SubmitButton } from '../components/auth/SubmitButton';

const LINK_CLASS =
  'text-center text-sm font-semibold text-teal-ink underline underline-offset-2';

export function ResetPassword() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [passwordRepeat, setPasswordRepeat] = useState('');
  const [passwordError, setPasswordError] = useState<ValidationErrorKey | null>(
    null,
  );
  const [repeatError, setRepeatError] = useState<ValidationErrorKey | null>(
    null,
  );
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!token) return;

    const passwordKey = validatePassword(password);
    const repeatKey = validatePasswordRepeat(password, passwordRepeat);
    setPasswordError(passwordKey);
    setRepeatError(repeatKey);
    setFormError(null);
    if (passwordKey || repeatKey) return;

    setSubmitting(true);
    try {
      await requestResetPassword(token, password);
      setDone(true);
    } catch (error) {
      setFormError(getAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AuthCard title={t('auth.resetPassword.title')}>
        <div className="flex flex-col gap-5">
          <p className="text-sm leading-relaxed">
            {t('auth.resetPassword.missingToken')}
          </p>
          <Link to="/forgot-password" className={LINK_CLASS}>
            {t('auth.resetPassword.toForgot')}
          </Link>
        </div>
      </AuthCard>
    );
  }

  // After the change the user logs in again (we do not log in automatically).
  if (done) {
    return (
      <AuthCard title={t('auth.resetPassword.title')}>
        <div className="flex flex-col gap-5">
          <FormAlert type="success">{t('auth.resetPassword.success')}</FormAlert>
          <Link to="/login" className={LINK_CLASS}>
            {t('auth.resetPassword.toLogin')}
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('auth.resetPassword.title')}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <FormField
          id="new-password"
          type="password"
          label={t('auth.fields.newPassword')}
          value={password}
          onChange={setPassword}
          error={passwordError && t(passwordError)}
          autoComplete="new-password"
        />
        <FormField
          id="new-password-repeat"
          type="password"
          label={t('auth.fields.passwordRepeat')}
          value={passwordRepeat}
          onChange={setPasswordRepeat}
          error={repeatError && t(repeatError)}
          autoComplete="new-password"
        />

        {formError && <FormAlert type="error">{t(formError)}</FormAlert>}

        <SubmitButton
          label={t('auth.resetPassword.submit')}
          loadingLabel={t('auth.resetPassword.submitting')}
          loading={submitting}
        />
      </form>

      {formError === 'auth.errors.invalidRequest' && (
        <p className="mt-6 text-center text-sm">
          <Link to="/forgot-password" className={LINK_CLASS}>
            {t('auth.resetPassword.toForgot')}
          </Link>
        </p>
      )}
    </AuthCard>
  );
}
