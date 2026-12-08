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
  const color = variant === 'primary' ? 'bg-acid-yellow' : 'bg-surface';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading}
      className={`btn-brutal-pill cursor-pointer px-7 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-60 ${color}`}
    >
      {loading ? loadingLabel : label}
    </button>
  );
}
