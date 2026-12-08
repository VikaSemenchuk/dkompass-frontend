import type { ReactNode } from 'react';

interface FormAlertProps {
  type: 'error' | 'success';
  children: ReactNode;
}

export function FormAlert({ type, children }: FormAlertProps) {
  const color = type === 'error' ? 'bg-peach text-emerald-ink' : 'bg-mint-soft';

  return (
    <p
      role={type === 'error' ? 'alert' : 'status'}
      className={`rounded-2xl border-[1.5px] border-forest px-4 py-3 text-sm font-semibold ${color}`}
    >
      {children}
    </p>
  );
}
