const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export function toFaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d)
}
