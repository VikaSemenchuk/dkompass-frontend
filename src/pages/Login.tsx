import { useState, type SubmitEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAuthErrorKey, type AuthErrorKey } from '../api/authApi';
import { useAuth } from '../auth/useAuth';
import {
  validateEmail,
  validatePassword,
  type ValidationErrorKey,
} from '../auth/validation';
import { AuthCard } from '../components/auth/AuthCard';
import { FormAlert } from '../components/auth/FormAlert';
import { FormField } from '../components/auth/FormField';
import { SubmitButton } from '../components/auth/SubmitButton';

export function Login() {
  const { t } = useTranslation();
  const { login, isAuthenticated } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<ValidationErrorKey | null>(null);
  const [passwordError, setPasswordError] = useState<ValidationErrorKey | null>(
    null,
  );
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/profile" replace />;
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();

    const emailKey = validateEmail(email);
    const passwordKey = validatePassword(password);
    setEmailError(emailKey);
    setPasswordError(passwordKey);
    setFormError(null);
    if (emailKey || passwordKey) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (error) {
      setFormError(getAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title={t('auth.login.title')}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <FormField
          id="email"
          type="email"
          label={t('auth.fields.email')}
          value={email}
          onChange={setEmail}
          error={emailError && t(emailError)}
          autoComplete="email"
        />
        <FormField
          id="password"
          type="password"
          label={t('auth.fields.password')}
          value={password}
          onChange={setPassword}
          error={passwordError && t(passwordError)}
          autoComplete="current-password"
        />

        <Link
          to="/forgot-password"
          className="-mt-3 self-end text-xs font-semibold text-teal-ink underline underline-offset-2"
        >
          {t('auth.login.forgot')}
        </Link>

        {formError && <FormAlert type="error">{t(formError)}</FormAlert>}

        <SubmitButton
          label={t('auth.login.submit')}
          loadingLabel={t('auth.login.submitting')}
          loading={submitting}
        />
      </form>

      <p className="mt-6 text-center text-sm">
        {t('auth.login.noAccount')}{' '}
        <Link to="/register" className="font-semibold text-teal-ink underline underline-offset-2">
          {t('auth.login.toRegister')}
        </Link>
      </p>
    </AuthCard>
  );
}
