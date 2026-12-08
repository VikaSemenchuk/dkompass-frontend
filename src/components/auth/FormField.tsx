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
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-xs font-bold uppercase tracking-wide text-forest"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="shadow-brutal-sm rounded-full border-[1.5px] border-forest bg-surface px-5 py-3 text-sm text-emerald-ink outline-none transition-shadow focus:shadow-brutal-md"
      />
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
