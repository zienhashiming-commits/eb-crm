// Dropdown options used across the CRM. Edit these lists to suit your business.

export const MALAYSIAN_STATES = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Melaka",
  "Negeri Sembilan",
  "Pahang",
  "Perak",
  "Perlis",
  "Pulau Pinang",
  "Sabah",
  "Sarawak",
  "Selangor",
  "Terengganu",
  "W.P. Kuala Lumpur",
  "W.P. Labuan",
  "W.P. Putrajaya",
] as const;

export const INDUSTRIES = [
  "Manufacturing",
  "Construction & Engineering",
  "Property & Real Estate",
  "Retail & Wholesale",
  "Food & Beverage / Hospitality",
  "Logistics & Transportation",
  "Information Technology",
  "Professional Services",
  "Financial Services",
  "Healthcare & Pharmaceutical",
  "Education",
  "Oil, Gas & Energy",
  "Plantation & Agriculture",
  "Government-linked / Statutory Body",
  "NGO / Association",
  "Others",
] as const;

export const LEAD_SOURCES = [
  "Referral",
  "Existing client",
  "Cold call",
  "LinkedIn",
  "Website",
  "Event / Seminar",
  "Insurer referral",
  "Others",
] as const;

export const COMPANY_STATUSES = [
  { value: "prospect", label: "Prospect" },
  { value: "active_client", label: "Active client" },
  { value: "inactive", label: "Inactive" },
  { value: "lost", label: "Lost" },
] as const;

export const PREFERRED_CHANNELS = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone call" },
  { value: "any", label: "Any" },
] as const;

export const ROLES = [
  { value: "admin", label: "Admin", help: "Full access, manages users and settings" },
  { value: "agent", label: "Agent", help: "Works on companies assigned to them" },
  { value: "viewer", label: "Viewer", help: "Read-only access" },
  { value: "pending", label: "Pending", help: "No access until approved" },
] as const;

export function labelOf(
  list: readonly { value: string; label: string }[],
  value: string | null | undefined,
) {
  return list.find((i) => i.value === value)?.label ?? value ?? "";
}
