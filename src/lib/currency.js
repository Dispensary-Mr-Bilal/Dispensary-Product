/**
 * Authoritative Currency Localization & Formatting Utility for DMS.
 * Configured for Pakistani Rupee (PKR, display symbol 'Rs.', locale 'en-PK').
 */

export const DEFAULT_CURRENCY = {
  code: 'PKR',
  symbol: 'Rs.',
  locale: 'en-PK',
  precision: 2,
};

/**
 * Format any numerical or numeric string into Pakistani Rupee format (e.g. 'Rs. 1,500.00').
 * Handles positive, negative, zero, null, undefined, and NaN safely without throwing.
 *
 * @param {number|string} amount - The amount to format
 * @param {string} symbol - Optional currency symbol override (defaults to 'Rs.')
 * @returns {string} Formatted currency string
 */
export function formatCurrency(amount, symbol = DEFAULT_CURRENCY.symbol) {
  const cleanSymbol = (symbol || DEFAULT_CURRENCY.symbol).trim();
  if (amount === null || amount === undefined || amount === '' || isNaN(Number(amount))) {
    return `${cleanSymbol} 0.00`;
  }
  const num = parseFloat(amount);
  const absFormatted = Math.abs(num).toLocaleString(DEFAULT_CURRENCY.locale, {
    minimumFractionDigits: DEFAULT_CURRENCY.precision,
    maximumFractionDigits: DEFAULT_CURRENCY.precision,
  });

  if (num < 0) {
    return `-${cleanSymbol} ${absFormatted}`;
  }
  return `${cleanSymbol} ${absFormatted}`;
}

/**
 * Convenience helper specifically for PKR formatted display.
 */
export function formatPKR(amount) {
  return formatCurrency(amount, 'Rs.');
}
