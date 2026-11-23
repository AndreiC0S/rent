export const bookingStatusLabels: Record<string, string> = {
  confirmed: "Confirmată",
  active: "În desfășurare",
  returned: "Returnată",
  cancelled: "Anulată",
};

export const formatDay = (value: string) => {
  const [y, m, d] = String(value).slice(0, 10).split("-");
  return d ? `${d}.${m}.${y}` : value;
};
