interface SubmitButtonProps {
  label: string;
  loadingLabel: string;
  loading: boolean;
  type?: 'submit' | 'button';
  variant?: 'primary' | 'secondary';
  onClick?: () => void;
}

export function SubmitButton({
  label,
  loadingLabel,
  loading,
  type = 'submit',
  variant = 'primary',
  onClick,
}: SubmitButtonProps) {
  const color =
    variant === 'primary'
      ? 'bg-teal-ink text-white hover:bg-emerald-ink'
      : 'border border-teal-ink/20 bg-surface text-emerald-ink hover:bg-background-soft';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading}
      className={`cursor-pointer rounded-full px-7 py-3.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink disabled:cursor-not-allowed disabled:opacity-60 ${color}`}
    >
      {loading ? loadingLabel : label}
    </button>
  );
}
