import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAuthErrorKey, type AuthErrorKey } from '../api/authApi';
import { useAuth } from '../auth/useAuth';
import { AuthCard } from '../components/auth/AuthCard';
import { FormAlert } from '../components/auth/FormAlert';

export function VerifyEmail() {
  const { t } = useTranslation();
  const { verifyEmail } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [formError, setFormError] = useState<AuthErrorKey | null>(null);

  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;

    verifyEmail(token)
      .then(() => navigate('/map', { replace: true }))
      .catch((error) => setFormError(getAuthErrorKey(error)));
  }, [token, verifyEmail, navigate]);

  if (!token) {
    return (
      <AuthCard title={t('auth.verifyEmail.title')}>
        <div className="flex flex-col gap-5">
          <p className="text-sm leading-relaxed">
            {t('auth.verifyEmail.missingToken')}
          </p>
          <Link
            to="/register"
            className="text-center text-sm font-semibold text-teal-ink underline underline-offset-2"
          >
            {t('auth.verifyEmail.toRegister')}
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('auth.verifyEmail.title')}>
      <div className="flex flex-col gap-5">
        {formError ? (
          <>
            <FormAlert type="error">{t(formError)}</FormAlert>
            <Link
              to="/register"
              className="text-center text-sm font-semibold text-teal-ink underline underline-offset-2"
            >
              {t('auth.verifyEmail.toRegister')}
            </Link>
          </>
        ) : (
          <p className="text-sm leading-relaxed">
            {t('auth.verifyEmail.verifying')}
          </p>
        )}
      </div>
    </AuthCard>
  );
}
