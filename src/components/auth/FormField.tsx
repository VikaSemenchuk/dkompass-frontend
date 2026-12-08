import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface FormFieldProps {
  id: string;
  label: string;
  type: 'email' | 'password' | 'text';
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  autoComplete?: string;
}

export function FormField({
  id,
  label,
  type,
  value,
  onChange,
  error,
  autoComplete,
}: FormFieldProps) {
  const { t } = useTranslation();
  const [passwordVisible, setPasswordVisible] = useState(false);

  const isPassword = type === 'password';
  const inputType = isPassword && passwordVisible ? 'text' : type;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-xs font-semibold text-emerald-ink"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-full border border-teal-ink/20 bg-surface py-3 pl-5 text-sm text-emerald-ink outline-none transition-colors focus:border-teal-ink focus-visible:ring-2 focus-visible:ring-teal-ink/25 ${
            isPassword ? 'pr-12' : 'pr-5'
          }`}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setPasswordVisible((visible) => !visible)}
            aria-label={
              passwordVisible
                ? t('auth.fields.hidePassword')
                : t('auth.fields.showPassword')
            }
            aria-pressed={passwordVisible}
            className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer text-teal-ink"
          >
            {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="px-2 text-xs font-semibold text-red-700"
        >
          {error}
        </p>
      )}
    </div>
  );
}
