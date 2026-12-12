// Malaysian formatting: RM currency, DD/MM/YYYY dates, Malaysia time zone.
const TZ = "Asia/Kuala_Lumpur";

const rm = new Intl.NumberFormat("en-MY", {
  style: "currency",
  currency: "MYR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatRM(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return rm.format(Number(value)).replace("RM", "RM ").replace("  ", " ");
}

export function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-MY").format(value);
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  // Plain dates ("2026-12-31") have no time zone; show them exactly as stored.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-");
    return `${d}/${m}/${y}`;
  }
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(value));
}

export function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hour12: false }).format(
      new Date(),
    ),
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Turns a Malaysian mobile number into a WhatsApp link (0123456789 -> wa.me/60123456789). */
export function whatsappLink(mobile: string | null | undefined) {
  if (!mobile) return null;
  let digits = mobile.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "6" + digits;
  if (digits.length < 9) return null;
  return `https://wa.me/${digits}`;
}

export function websiteHref(url: string | null | undefined) {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
