// Shapes of the records stored in the database.

export type Role = "admin" | "agent" | "viewer" | "pending";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
};

export type CompanyStatus = "prospect" | "active_client" | "inactive" | "lost";

export type Company = {
  id: string;
  name: string;
  registration_no: string | null;
  industry: string | null;
  employee_count: number | null;
  address_line1: string | null;
  address_line2: string | null;
  postcode: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  lead_source: string | null;
  status: CompanyStatus;
  owner_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PreferredChannel = "whatsapp" | "email" | "phone" | "any";

export type Contact = {
  id: string;
  company_id: string;
  full_name: string;
  job_title: string | null;
  department: string | null;
  email: string | null;
  mobile: string | null;
  office_phone: string | null;
  is_primary: boolean;
  is_decision_maker: boolean;
  preferred_channel: PreferredChannel | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

// Result returned by form actions, shown back on the form.
export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: string;
};
