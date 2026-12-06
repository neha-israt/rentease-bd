import { z } from "zod";
import { isValidDate, isValidMonth, todayDhaka } from "@/lib/dates";
import { parseBDT } from "@/lib/money";
import { BILL_STATUSES, EXPENSE_CATEGORIES, PAYMENT_METHODS, PROPERTY_TYPES } from "@/lib/constants";

export const emailField = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email address")
  .toLowerCase();

export const phoneField = z
  .string()
  .trim()
  .regex(/^(?:\+?880|0)1[3-9]\d{8}$/, "Enter a valid Bangladeshi mobile number (e.g. 01712345678)");

const optionalPhone = z
  .union([phoneField, z.literal("")])
  .optional()
  .transform((v) => (v ? v : null));

export const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .regex(/[A-Za-z]/, "Password must include a letter")
  .regex(/\d/, "Password must include a number");

export const moneyField = z
  .union([z.string(), z.number()])
  .superRefine((value, ctx) => {
    if (parseBDT(value) === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid amount (e.g. 5000 or 5000.50)" });
    }
  })
  .transform((value) => parseBDT(value) as number);

const dateField = z
  .string()
  .refine(isValidDate, "Enter a valid date")
  .refine((v) => v <= todayDhaka(), "Date cannot be in the future");

const monthField = z.string().refine(isValidMonth, "Enter a valid month (YYYY-MM)");

const optionalText = (max: number) =>
  z
    .union([z.string().trim().max(max), z.literal("")])
    .optional()
    .transform((v) => (v ? v : null));

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: emailField,
  password: passwordField,
  phone: optionalPhone,
  businessName: optionalText(120),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordField,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordField,
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100, "Name is too long"),
  phone: optionalPhone,
});

export const localeSchema = z.object({
  locale: z.enum(["en", "bn"]),
});

export const propertySchema = z.object({
  name: z.string().trim().min(2, "Property name is required").max(120),
  address: z.string().trim().min(3, "Address is required").max(300),
  floors: z.coerce.number().int().min(0).max(100),
  propertyType: z.enum(PROPERTY_TYPES.map((p) => p.value) as [string, ...string[]]),
  description: optionalText(1000),
});

export const roomSchema = z.object({
  propertyId: z.string().min(1),
  name: z.string().trim().min(1, "Room name is required").max(60),
  monthlyRent: moneyField,
  description: optionalText(500),
});

export const tenantCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Tenant name is required").max(100),
  phone: phoneField,
  email: z
    .union([emailField, z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  propertyId: z.string().min(1, "Property is required"),
  roomId: z.string().min(1, "Room is required"),
  monthlyRent: moneyField,
  moveInDate: dateField,
  status: z.enum(["active", "inactive"]).default("active"),
});

export const tenantUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: phoneField,
  email: z
    .union([emailField, z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  roomId: z.string().min(1, "Room is required"),
  monthlyRent: moneyField,
  moveInDate: dateField,
  status: z.enum(["active", "inactive"]),
});

export const expenseSchema = z.object({
  propertyId: z.string().min(1),
  month: monthField,
  category: z.enum(EXPENSE_CATEGORIES.map((c) => c.value) as [string, ...string[]]),
  label: optionalText(120),
  amount: moneyField,
  allocationMethod: z.enum(["equal", "custom"]),
  allocations: z
    .array(
      z.object({
        tenantId: z.string().min(1),
        amount: moneyField,
      }),
    )
    .optional()
    .default([]),
  notes: optionalText(500),
});

export const generateBillsSchema = z.object({
  propertyId: z.string().min(1),
  month: monthField,
  regenerateDrafts: z.boolean().optional().default(false),
});

export const publishBillsSchema = z
  .object({
    billId: z.string().min(1).optional(),
    propertyId: z.string().min(1).optional(),
    month: monthField.optional(),
  })
  .refine((v) => v.billId || (v.propertyId && v.month), "Provide a bill or property and month");

export const paymentSubmissionSchema = z.object({
  billId: z.string().min(1),
  amount: moneyField,
  method: z.enum(PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]]),
  transactionId: z
    .string()
    .trim()
    .min(4, "Transaction ID is too short")
    .max(50)
    .regex(/^[A-Za-z0-9._-]+$/, "Transaction ID may only contain letters, numbers, dots, dashes and underscores"),
  paymentDate: dateField,
  screenshotPath: z
    .union([z.string().regex(/^[a-f0-9-]+\.(jpg|jpeg|png|webp)$/), z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
});

export const reviewSubmissionSchema = z.object({
  action: z.enum(["approve", "reject"]),
  reason: z
    .union([z.string().trim().max(500), z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
});

/** Landlord-recorded cash/offline payment. The reference is optional; one is generated when omitted. */
export const manualPaymentSchema = z.object({
  amount: moneyField,
  method: z.enum(PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]]),
  transactionId: z
    .union([
      z
        .string()
        .trim()
        .min(4, "Reference is too short")
        .max(50)
        .regex(/^[A-Za-z0-9._-]+$/, "Reference may only contain letters, numbers, dots, dashes and underscores"),
      z.literal(""),
    ])
    .optional()
    .transform((v) => (v ? v : null)),
  paymentDate: dateField,
});

export const settingsSchema = z.object({
  dueDay: z.coerce.number().int().min(1).max(28),
  reminderDaysBefore: z.coerce.number().int().min(0).max(28),
  autoGenerateBills: z.boolean(),
  autoPublishBills: z.boolean(),
  emailEnabled: z.boolean(),
  smsEnabled: z.boolean(),
  whatsappEnabled: z.boolean(),
  templates: z.record(z.string().max(1000)).optional().default({}),
});

export const billFilterSchema = z.object({
  month: monthField.optional(),
  propertyId: z.string().optional(),
  status: z.enum(BILL_STATUSES.map((s) => s.value) as [string, ...string[]]).optional(),
});

export const inviteSchema = z.object({
  tenantId: z.string().min(1),
  email: z.union([emailField, z.literal("")]).optional(),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(10),
  password: passwordField,
  name: z.string().trim().min(2).max(100).optional(),
});

export const reminderSchema = z.object({
  billId: z.string().min(1),
  template: z
    .enum(["bill_published", "payment_reminder", "due_soon", "overdue", "payment_approved", "payment_rejected"])
    .default("payment_reminder"),
});
