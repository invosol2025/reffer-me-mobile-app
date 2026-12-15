export function maskEmail(email: string) {
  const separator = email.lastIndexOf('@');
  if (separator < 1 || separator === email.length - 1) return '';
  const name = email.slice(0, separator);
  const ending = name.length > 3 ? name.slice(-2) : name.length > 2 ? name.slice(-1) : '';
  return `${name.charAt(0)}••••${ending}${email.slice(separator)}`;
}
