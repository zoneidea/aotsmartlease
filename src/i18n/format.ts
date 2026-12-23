// Record dates, numbers and currency keep their original presentation in both
// interface languages. Changing TH/EN must never change the displayed data.
export function dataDateFormat(locale: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, options);
}

export function dataNumberFormat(locale: string, options: Intl.NumberFormatOptions = {}) {
  return new Intl.NumberFormat(locale, options);
}
