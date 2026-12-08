export type ValidationErrorKey =
  | 'auth.validation.emailRequired'
  | 'auth.validation.emailInvalid'
  | 'auth.validation.passwordRequired'
  | 'auth.validation.passwordTooShort'
  | 'auth.validation.passwordTooLong'
  | 'auth.validation.passwordMismatch';

export function validateEmail(email: string): ValidationErrorKey | null {
  const value = email.trim();
  if (!value) return 'auth.validation.emailRequired';
  if (!/^\S+@\S+\.\S+$/.test(value)) return 'auth.validation.emailInvalid';
  return null;
}

export function validatePassword(password: string): ValidationErrorKey | null {
  if (!password) return 'auth.validation.passwordRequired';
  if (password.length < 8) return 'auth.validation.passwordTooShort';
  if (password.length > 72) return 'auth.validation.passwordTooLong';
  return null;
}

export function validatePasswordRepeat(
  password: string,
  repeat: string,
): ValidationErrorKey | null {
  if (password !== repeat) return 'auth.validation.passwordMismatch';
  return null;
}
