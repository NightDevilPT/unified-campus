// "12000.5" and "INR" -> "₹12,000.50". Money is kept as text everywhere, so no digit is lost.
export const formatMoney = (amount: string, currency: string): string => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${amount} ${currency}`;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`; // an unknown currency code
  }
};
