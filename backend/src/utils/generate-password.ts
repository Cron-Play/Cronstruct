import { randomBytes } from 'crypto';

/**
 * Generate a secure random password
 * Length: 10 characters (mix of uppercase, lowercase, numbers)
 */
export function generateSecurePassword(length: number = 10): string {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const allChars = uppercase + lowercase + numbers;

  let password = '';
  const randomValues = randomBytes(length);

  for (let i = 0; i < length; i++) {
    password += allChars[randomValues[i] % allChars.length];
  }

  return password;
}
