/** $85 or $85.80: cents are shown only when there are any. */
export const money = (n: number | string) => {
  const v = Number(n) || 0;
  const cents = Math.round(v * 100) % 100 !== 0;
  return `$${v.toLocaleString(undefined, { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`;
};

export const titleCase = (s: string) =>
  (s || "").replace(/(^|[\s-])\S/g, (c) => c.toUpperCase());

export const cityFrom = (addr: string) => {
  if (!addr) return "Texas";
  const parts = addr.split(",").map((p) => p.trim());
  return parts.length >= 2 ? parts.slice(1, 3).join(", ") : addr;
};
