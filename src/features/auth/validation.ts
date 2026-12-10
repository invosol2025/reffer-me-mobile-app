import { isPossiblePhoneNumber } from 'libphonenumber-js';
export type FormErrors = Record<string, string | undefined>;

export const isEmail = (value: string) => value.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isPhone = (value: string) => { const phone = value.replace(/[\s()-]/g, ''); return /^\+[1-9]\d{6,14}$/.test(phone) && isPossiblePhoneNumber(phone); };
export const passwordRules = [{ label: '8–12 characters', test: (value: string) => value.length >= 8 && value.length <= 12 }];

export function validatePasswords(password: string, confirmation: string): FormErrors {
  return {
    password: passwordRules.every(rule => rule.test(password)) ? undefined : 'Use 8–12 characters.',
    confirmation: confirmation === password && confirmation.length > 0 ? undefined : 'Your passwords need to match.',
  };
}
