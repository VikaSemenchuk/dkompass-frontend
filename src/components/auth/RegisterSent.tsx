import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AuthCard } from './AuthCard';
import { FormAlert } from './FormAlert';
import { SubmitButton } from './SubmitButton';
import {
  getAuthErrorKey,
  requestRegister,
  type AuthErrorKey,
} from '../../api/authApi';

interface RegisterSentProps {
  email: string;
  password: string; 
}

export function RegisterSent({ email, password }: RegisterSentProps) {
  const { t } = useTranslation();

  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resent, setResent] = useState(false);

  async function handleResend() {
    setSubmitting(true);
    setResent(false);
    setFormError(null);
    try {
      await requestRegister(email, password);
      setResent(true);
    } catch (error) {
      setFormError(getAuthErrorKey(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title={t('auth.registerSent.title')}>
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed">
          {t('auth.registerSent.text', { email })}
        </p>

        {resent && (
          <FormAlert type="success">{t('auth.registerSent.resent')}</FormAlert>
        )}
        {formError && <FormAlert type="error">{t(formError)}</FormAlert>}

        <SubmitButton
          type="button"
          variant="secondary"
          label={t('auth.registerSent.resend')}
          loadingLabel={t('auth.registerSent.resending')}
          loading={submitting}
          onClick={handleResend}
        />

        <Link to="/login" className="text-center text-sm font-semibold text-teal-ink underline underline-offset-2">
          {t('auth.registerSent.toLogin')}
        </Link>
      </div>
    </AuthCard>
  );
}
