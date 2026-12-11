import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getAuthErrorKey,
  requestForgotPassword,
  type AuthErrorKey,
} from '../api/authApi';
import { validateEmail, type ValidationErrorKey } from '../auth/validation';
import { AuthCard } from '../components/auth/AuthCard';
import { FormAlert } from '../components/auth/FormAlert';
import { FormField } from '../components/auth/FormField';
import { SubmitButton } from '../components/auth/SubmitButton';

const LINK_CLASS =
  'text-center text-sm font-semibold text-teal-ink underline underline-offset-2';

export function ForgotPassword() {
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<ValidationErrorKey | null>(null);
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();

    const emailKey = validateEmail(email);
    setEmailError(emailKey);
    setFormError(null);
    if (emailKey) return;

    setSubmitting(true);
    try {
      await requestForgotPassword(email.trim());
      setSent(true);
    } catch (error) {
      setFormError(getAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  // The answer is the same whether the address has an account or not.
  if (sent) {
    return (
      <AuthCard title={t('auth.forgotPassword.title')}>
        <div className="flex flex-col gap-5">
          <p className="text-sm leading-relaxed">
            {t('auth.forgotPassword.sent', { email: email.trim() })}
          </p>
          <Link to="/login" className={LINK_CLASS}>
            {t('auth.forgotPassword.toLogin')}
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('auth.forgotPassword.title')}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed">{t('auth.forgotPassword.text')}</p>

        <FormField
          id="email"
          type="email"
          label={t('auth.fields.email')}
          value={email}
          onChange={setEmail}
          error={emailError && t(emailError)}
          autoComplete="email"
        />

        {formError && <FormAlert type="error">{t(formError)}</FormAlert>}

        <SubmitButton
          label={t('auth.forgotPassword.submit')}
          loadingLabel={t('auth.forgotPassword.submitting')}
          loading={submitting}
        />
      </form>

      <p className="mt-6 text-center text-sm">
        <Link to="/login" className={LINK_CLASS}>
          {t('auth.forgotPassword.toLogin')}
        </Link>
      </p>
    </AuthCard>
  );
}
