export const MIN_COURSE_CREDITS = 1;
export const MAX_COURSE_CREDITS = 50;

const ARABIC_INDIC_ZERO = '٠'.charCodeAt(0);
const EXTENDED_ARABIC_INDIC_ZERO = '۰'.charCodeAt(0);

/**
 * Converts Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits to ASCII
 * and strips any non-digit characters so users can type naturally on any keyboard.
 */
export function sanitizeCreditsDigits(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const code = ch.charCodeAt(0);
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
      out += String(code - ARABIC_INDIC_ZERO);
    } else if (code >= EXTENDED_ARABIC_INDIC_ZERO && code <= EXTENDED_ARABIC_INDIC_ZERO + 9) {
      out += String(code - EXTENDED_ARABIC_INDIC_ZERO);
    }
  }
  return out.slice(0, 2);
}

export function parseCreditsValue(raw: string): number | null {
  const digits = sanitizeCreditsDigits(raw);
  if (!digits) return null;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isValidCourseCredits(value: number | null): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_COURSE_CREDITS &&
    value <= MAX_COURSE_CREDITS
  );
}

export function formatArabicCredits(credits: number, accredited = false): string {
  const count = Math.max(0, Math.round(credits));
  if (count === 1) {
    return accredited ? '1 ساعة معتمدة' : '1 ساعة';
  }
  if (count === 2) {
    return accredited ? '2 ساعتان معتمدتان' : '2 ساعتان';
  }
  if (count >= 3 && count <= 10) {
    return accredited ? `${count} ساعات معتمدة` : `${count} ساعات`;
  }
  return accredited ? `${count} ساعة معتمدة` : `${count} ساعة`;
}
