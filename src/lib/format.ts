export const fmtMoney = (n: number | string | null | undefined) => {
  const v = Number(n ?? 0);
  return `$${v.toFixed(2)}`;
};

export const fmtDate = (s: string | Date | null | undefined) => {
  if (!s) return "—";
  const d = typeof s === "string" ? new Date(s) : s;
  return d.toLocaleDateString();
};

export const fmtDateTime = (s: string | Date | null | undefined) => {
  if (!s) return "—";
  const d = typeof s === "string" ? new Date(s) : s;
  return d.toLocaleString();
};
