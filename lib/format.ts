const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function rupees(paise: number): string {
  return inr.format(Math.round(paise / 100));
}

export function maskAccount(acc: string): string {
  const digits = acc.replace(/\s/g, "");
  return digits.length <= 4 ? digits : `XXXX${digits.slice(-4)}`;
}

export function amountBand(paise: number): string {
  const r = paise / 100;
  if (r < 10_000) return "under ₹10,000";
  if (r < 50_000) return "₹10,000–50,000";
  if (r < 1_00_000) return "₹50,000–1 lakh";
  if (r < 5_00_000) return "₹1–5 lakh";
  return "over ₹5 lakh";
}
