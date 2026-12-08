export const USD_TO_INR = 94.5;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatINRFromUSD(usd: number): string {
  return formatINR(usd * USD_TO_INR);
}
