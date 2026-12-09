import { useState, type SubmitEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { AuthCard } from '../components/auth/AuthCard';
import { FormAlert } from '../components/auth/FormAlert';
import { FormField } from '../components/auth/FormField';
import { RegisterSent } from '../components/auth/RegisterSent';
import { SubmitButton } from '../components/auth/SubmitButton';
import {
  getAuthErrorKey,
  requestRegister,
  type AuthErrorKey,
} from '../api/authApi';
import {
  validateEmail,
  validatePassword,
  validatePasswordRepeat,
  type ValidationErrorKey,
} from '../auth/validation';

export function Register() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordRepeat, setPasswordRepeat] = useState('');
  const [emailError, setEmailError] = useState<ValidationErrorKey | null>(null);
  const [passwordError, setPasswordError] = useState<ValidationErrorKey | null>(
    null,
  );
  const [repeatError, setRepeatError] = useState<ValidationErrorKey | null>(
    null,
  );
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();

    const emailKey = validateEmail(email);
    const passwordKey = validatePassword(password);
    const repeatKey = validatePasswordRepeat(password, passwordRepeat);
    setEmailError(emailKey);
    setPasswordError(passwordKey);
    setRepeatError(repeatKey);
    setFormError(null);
    if (emailKey || passwordKey || repeatKey) return;

    setSubmitting(true);
    try {
      await requestRegister(email.trim(), password);
      setEmailSent(true);
    } catch (error) {
      setFormError(getAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (emailSent) {
    return <RegisterSent email={email.trim()} password={password} />;
  }

  return (
    <AuthCard title={t('auth.register.title')}>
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
          autoComplete="new-password"
        />
        <FormField
          id="password-repeat"
          type="password"
          label={t('auth.fields.passwordRepeat')}
          value={passwordRepeat}
          onChange={setPasswordRepeat}
          error={repeatError && t(repeatError)}
          autoComplete="new-password"
        />

        {formError && <FormAlert type="error">{t(formError)}</FormAlert>}

        <SubmitButton
          label={t('auth.register.submit')}
          loadingLabel={t('auth.register.submitting')}
          loading={submitting}
        />
      </form>

      <p className="mt-6 text-center text-sm">
        {t('auth.register.hasAccount')}{' '}
        <Link to="/login" className="font-semibold text-teal-ink underline underline-offset-2">
          {t('auth.register.toLogin')}
        </Link>
      </p>
    </AuthCard>
  );
}
