export type Role = "landlord" | "tenant";

export const PROPERTY_TYPES = [
  { value: "apartment", label: "Apartment" },
  { value: "student_mess", label: "Student Mess" },
  { value: "sublet", label: "Sublet" },
  { value: "family_house", label: "Family House" },
] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number]["value"];

export const EXPENSE_CATEGORIES = [
  { value: "electricity", label: "Electricity" },
  { value: "gas", label: "Gas" },
  { value: "water", label: "Water" },
  { value: "wifi", label: "Wi-Fi" },
  { value: "maid", label: "Maid / Service" },
  { value: "other", label: "Other" },
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["value"];

export const PAYMENT_METHODS = [
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "other", label: "Other" },
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

export const BILL_STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "unpaid", label: "Unpaid" },
  { value: "partially_paid", label: "Partially Paid" },
  { value: "pending_verification", label: "Pending Verification" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
] as const;

export type BillStatus = (typeof BILL_STATUSES)[number]["value"];

export type PaymentStatus = "pending" | "approved" | "rejected";

export type Bill = {
  id: string;
  landlord_id: string;
  property_id: string;
  tenant_id: string;
  room_id: string | null;
  month: string;
  rent_paisa: number;
  electricity_paisa: number;
  gas_paisa: number;
  water_paisa: number;
  wifi_paisa: number;
  maid_paisa: number;
  other_paisa: number;
  previous_due_paisa: number;
  total_paisa: number;
  paid_paisa: number;
  status: BillStatus;
  due_date: string;
  published_at: string | null;
  calculation_snapshot: string | null;
  created_at: string;
  updated_at: string;
};

export type BillItem = {
  id: string;
  bill_id: string;
  category: string;
  label: string;
  amount_paisa: number;
  allocation_method: string | null;
  calculation_note: string | null;
  sort_order: number;
};

export type Tenant = {
  id: string;
  landlord_id: string;
  user_id: string | null;
  full_name: string;
  phone: string;
  email: string | null;
  monthly_rent_paisa: number;
  move_in_date: string;
  status: "active" | "inactive";
  is_demo: number;
  created_at: string;
  updated_at: string;
};

export type Property = {
  id: string;
  landlord_id: string;
  name: string;
  address: string;
  floors: number;
  property_type: PropertyType;
  description: string | null;
  is_demo: number;
  archived: number;
  created_at: string;
  updated_at: string;
};

export type Room = {
  id: string;
  property_id: string;
  name: string;
  monthly_rent_paisa: number;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type PaymentSubmission = {
  id: string;
  bill_id: string;
  tenant_id: string;
  amount_paisa: number;
  method: PaymentMethod;
  transaction_id: string;
  payment_date: string;
  screenshot_path: string | null;
  status: PaymentStatus;
  rejection_reason: string | null;
  reviewed_by_user_id: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  metadata: string | null;
  read_at: string | null;
  created_at: string;
};

export type LandlordSettings = {
  landlord_id: string;
  due_day: number;
  reminder_days_before: number;
  auto_generate_bills: number;
  auto_publish_bills: number;
  email_enabled: number;
  sms_enabled: number;
  whatsapp_enabled: number;
  templates_json: string;
};

export const DEFAULT_TEMPLATES = {
  bill_published:
    "Hi {tenant_name}, your {month} bill for {property} is ready. Total: {amount}. Due: {due_date}.",
  payment_reminder:
    "Hi {tenant_name}, a friendly reminder for your {month} rent of {amount} at {property}. Due: {due_date}.",
  due_soon:
    "Hi {tenant_name}, your {month} payment of {amount} is due on {due_date}. Please submit your bKash/Nagad TrxID in the portal.",
  overdue:
    "Hi {tenant_name}, your {month} bill of {amount} at {property} is overdue. Please pay or contact your landlord.",
  payment_approved:
    "Hi {tenant_name}, your payment of {amount} for {month} has been approved. Thank you!",
  payment_rejected:
    "Hi {tenant_name}, your payment submission for {month} was rejected. Reason: {reason}. Please check and resubmit.",
} as const;

export type TemplateKey = keyof typeof DEFAULT_TEMPLATES;

export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  bill_published: "New bill published",
  payment_reminder: "Monthly reminder (1st)",
  due_soon: "Upcoming due date",
  overdue: "Overdue reminder",
  payment_approved: "Payment approved",
  payment_rejected: "Payment rejected",
};

export function parseTemplates(json: string | null | undefined): Record<TemplateKey, string> {
  let stored: Partial<Record<TemplateKey, string>> = {};
  try {
    stored = json ? JSON.parse(json) : {};
  } catch {
    stored = {};
  }
  const result = { ...DEFAULT_TEMPLATES } as Record<TemplateKey, string>;
  for (const key of Object.keys(DEFAULT_TEMPLATES) as TemplateKey[]) {
    if (typeof stored[key] === "string" && stored[key]!.trim()) result[key] = stored[key]!;
  }
  return result;
}
