// Phone numbers are stored as typed ("098450 12345", "+91 98450-12345"). These helpers read them.

/** Digits with the country code, for tel: and wa.me links. No country code means India (+91). */
export function phoneDigits(phone: string): string | null {
  let digits = phone.replace(/\D/g, '');
  if (!phone.trim().startsWith('+')) {
    if (digits.startsWith('00')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = `91${digits.slice(1)}`;
    else if (digits.length === 10) digits = `91${digits}`;
  }
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/**
 * What two numbers must share to count as the same: their last 10 digits, so the formatting and a
 * +91 or 0 prefix don't matter. The API runs the same rule in SQL (PHONE_KEY_SQL).
 */
export function phoneKey(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-10) : null;
}
