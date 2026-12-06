/**
 * Tenant-facing localization (English / বাংলা).
 *
 * This module is intentionally dependency-free so it can be imported from both
 * server and client components. Landlord screens stay English; the tenant
 * portal passes the user's saved locale through to these helpers.
 */

export type Locale = "en" | "bn";

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "rentease_locale";

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "bn";
}

export function normalizeLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

const en = {
  // Shell / navigation
  "nav.dashboard": "Dashboard",
  "nav.bills": "My Bills",
  "nav.payments": "Payments",
  "nav.notifications": "Notifications",
  "nav.profile": "Profile",
  "nav.alerts": "Alerts",
  "nav.takeTour": "Take a tour",
  "nav.demo": "Demo",
  "nav.logout": "Log out",
  "nav.language": "Language",

  // Common
  "common.viewAll": "View all",
  "common.due": "Due {date}",
  "common.total": "Total",
  "common.paid": "Paid",
  "common.outstanding": "Outstanding",
  "common.pendingVerification": "Pending verification",
  "common.property": "Property",
  "common.room": "Room",
  "common.status": "Status",
  "common.amount": "Amount",
  "common.method": "Method",
  "common.receipt": "Receipt",
  "common.approved": "Approved",
  "common.rejected": "Rejected",
  "common.pending": "Pending",
  "common.immutableEntries": "Immutable entries",
  "common.resubmitHint": "Resubmit with correct details",
  "common.none": "None",
  "common.view": "View",
  "common.open": "Open",
  "common.backToBill": "Back to bill",
  "common.published": "Published",
  "common.dueDate": "Due date",
  "common.month": "Month",
  "common.noData": "—",
  "common.trxId": "TrxID",
  "common.loading": "Loading…",

  // Dashboard
  "dash.greeting": "Hi, {name}",
  "dash.rentSuffix": "Rent {amount}/month",
  "dash.noAssignment": "Your room assignment is not active yet. Contact your landlord.",
  "dash.outstandingTitleOne": "You have {count} bill with an outstanding balance",
  "dash.outstandingTitleMany": "You have {count} bills with an outstanding balance",
  "dash.totalOutstanding": "Total outstanding:",
  "dash.viewBills": "View bills",
  "dash.upToDate": "You are up to date",
  "dash.noOutstanding": "No outstanding balances on your published bills.",
  "dash.currentBill": "Current bill",
  "dash.paidThisMonth": "Paid this month",
  "dash.approvedOnly": "Approved payments only",
  "dash.waitingReview": "Waiting for landlord review",
  "dash.latestBill": "Latest bill · {month}",
  "dash.viewBillPay": "View bill & pay",
  "dash.allBills": "All bills",
  "dash.noBillsTitle": "No published bills yet",
  "dash.noBillsDesc": "When your landlord publishes a bill it will appear here with a full breakdown.",
  "dash.recentBills": "Recent bills",
  "dash.publishedOnly": "Published bills only",
  "dash.noBillsYet": "No bills yet.",
  "dash.yourHome": "Your home",
  "dash.assignmentContact": "Assignment and landlord contact",
  "dash.moveInDate": "Move-in date",
  "dash.landlord": "Landlord",
  "dash.landlordPhone": "Landlord phone",
  "dash.recentNotifications": "Recent notifications",
  "dash.notifDesc": "Bills, approvals and reminders",
  "dash.noNotifications": "No notifications yet.",

  // Bills list
  "bills.title": "My Bills",
  "bills.description": "Every published bill with its full breakdown. Bills are never changed after publishing.",
  "bills.paidToDate": "Paid to date",
  "bills.count": "Bills",
  "bills.publishedHint": "Published",
  "bills.emptyTitle": "No bills yet",
  "bills.emptyDesc": "Your landlord has not published any bills for you yet.",
  "bills.pendingAmount": "{amount} pending verification",
  "bills.outstandingAmount": "{amount} outstanding",
  "bills.fullyPaid": "Fully paid",
  "bills.viewBill": "View bill",

  // Bill detail
  "bill.back": "My bills",
  "bill.title": "{month} bill",
  "meta.billDetail": "Bill detail",
  "bill.rejectedTitle": "A payment submission was rejected",
  "bill.rejectedDefault": "Please check the details and submit again.",
  "bill.rejectedHint": "You can resubmit the correct TrxID below.",
  "bill.totalPayable": "Total payable",
  "bill.approvedPaid": "Approved paid",
  "bill.breakdown": "Bill breakdown",
  "bill.breakdownDesc": "Exactly how your share was calculated.",
  "bill.item": "Item",
  "bill.calculation": "Calculation",
  "bill.equalSplit": "Equal split",
  "bill.customAllocation": "Custom allocation",
  "bill.publishedNotice": "Published {datetime}. Published amounts cannot change — this protects both you and your landlord.",
  "bill.submitPayment": "Submit payment",
  "bill.submitDesc": "Send the money via bKash/Nagad, then submit the TrxID for manual approval.",
  "bill.remainingAvailable": "Remaining available to submit",
  "bill.pendingReserved": "{amount} is already reserved by a pending submission and will be counted once approved.",
  "bill.submissions": "Your payment submissions",
  "bill.submissionsDesc": "Pending and rejected attempts are kept for transparency.",
  "bill.submitted": "Submitted",
  "bill.methodTrx": "Method / TrxID",
  "bill.proof": "Proof",
  "bill.noSubmissions": "No submissions yet.",
  "bill.approvedPayments": "Approved payments",
  "bill.approvedPaymentsDesc": "Immutable receipts for this bill.",
  "bill.paymentDate": "Payment date",
  "bill.noApproved": "No approved payments yet.",
  "bill.fullyPaidTitle": "This bill is fully paid",
  "bill.fullyPaidDesc": "Thank you. Your approved payments are listed above and cannot be edited or removed.",

  // Payments
  "pay.title": "Payment History",
  "pay.description": "Every payment proof you submitted, including pending and rejected attempts.",
  "pay.approvedTotal": "Approved total",
  "pay.approved": "Approved",
  "pay.rejected": "Rejected",
  "pay.emptyTitle": "No payment submissions yet",
  "pay.emptyDesc": "Open a bill to submit your bKash/Nagad TrxID after paying.",
  "pay.bill": "Bill",
  "pay.reviewed": "Reviewed",

  // Notifications
  "notif.title": "Notifications",
  "notif.unreadOne": "{count} unread notification.",
  "notif.unreadMany": "{count} unread notifications.",
  "notif.allCaughtUp": "You are all caught up.",
  "notif.markAllRead": "Mark all read",
  "notif.viewAll": "View all notifications",
  "notif.emptyTitle": "No notifications yet",
  "notif.emptyDesc": "Bill publications, payment approvals and reminders will appear here.",
  "notif.billPublished.title": "{month} bill published",
  "notif.billPublished.message":
    "Your {month} bill for {property} is ready. Total: {amount}. Due: {dueDate}.",
  "notif.paymentApproved.title": "Payment approved",
  "notif.paymentApproved.message":
    "Your payment of {amount} for {month} has been approved. Thank you!",
  "notif.paymentRejected.title": "Payment submission rejected",
  "notif.paymentRejected.message":
    "Your payment submission for {month} was rejected. Reason: {reason}. Please check and resubmit.",
  "notif.reasonNotProvided": "not specified",
  "notif.paymentRecorded.title": "Payment recorded by your landlord",
  "notif.paymentRecorded.message":
    "{amount} was recorded as {method} for {month} at {property}. Receipt {receiptNo}.",
  "notif.paymentReminder.title": "Payment reminder",
  "notif.paymentReminder.message":
    "A friendly reminder for your {month} rent of {amount} at {property}. Due: {dueDate}.",
  "notif.dueSoon.title": "Payment due soon",
  "notif.dueSoon.message":
    "Your {month} payment of {amount} is due on {dueDate}. Please submit your bKash/Nagad TrxID in the portal.",
  "notif.overdue.title": "Payment overdue",
  "notif.overdue.message":
    "Your {month} bill of {amount} at {property} is overdue. Please pay or contact your landlord.",

  // Profile
  "profile.title": "Profile",
  "profile.description": "Your account details, room assignment and password.",
  "profile.tenancy": "Your tenancy",
  "profile.active": "Active",
  "profile.inactive": "Inactive",
  "profile.monthlyRent": "Monthly rent",
  "profile.note": "Room assignment and rent are managed by your landlord. Contact them if something looks wrong.",
  "profile.appearance": "Appearance",
  "profile.appearanceDesc": "Choose light, dark, or follow your device setting.",
  "profile.language": "Language",
  "profile.languageDesc": "Choose the language for your tenant portal.",
  "profile.contact": "Contact details",
  "profile.contactDesc": "Used on receipts and notifications.",
  "profile.password": "Password",
  "profile.passwordDesc": "You will be signed in again after changing it.",

  // Landlord shell
  "lnav.overview": "Overview",
  "lnav.properties": "Properties",
  "lnav.tenants": "Tenants",
  "lnav.bills": "Monthly Bills",
  "lnav.payments": "Payments",
  "lnav.expenses": "Expenses",
  "lnav.reports": "Reports",
  "lnav.settings": "Settings",
  "shell.workspace": "Landlord workspace",
  "shell.demoData": "Demo data",
  "shell.openMenu": "Open menu",
  "shell.closeMenu": "Close menu",
  "shell.close": "Close",

  // Landlord settings / profile
  "settings.title": "Settings",
  "settings.description": "Billing rules, reminder messages, notification channels and your account.",
  "settings.inAppTitle": "In-app notifications are always on",
  "settings.inAppBody":
    "Outbound email, SMS and WhatsApp are attempted only when a channel is enabled here and configured on the server. If a provider is missing, delivery is honestly recorded as",
  "settings.inAppBodyAfter": "— nothing is reported as sent.",
  "settings.configured": "Configured",
  "settings.notConfigured": "Not configured",
  "settings.channel.email": "Email",
  "settings.channel.sms": "SMS",
  "settings.channel.whatsapp": "WhatsApp",
  "settings.channel.emailDetail": "Set SMTP_HOST and SMTP_FROM (plus credentials if required).",
  "settings.channel.smsDetail": "Set SMS_PROVIDER=greenweb and GREENWEB_TOKEN.",
  "settings.channel.whatsappDetail": "Set WHATSAPP_WEBHOOK_URL to a provider that accepts {to, message}.",
  "settings.appearance": "Appearance",
  "settings.appearanceDesc": "Choose light, dark, or follow your device setting.",
  "settings.language": "Language",
  "settings.languageDesc": "Choose the language for your account and this settings page.",
  "settings.profile": "Your profile",
  "settings.profileDesc": "Used on notifications and receipts.",
  "settings.password": "Password",
  "settings.passwordDesc": "Choose a strong password you do not reuse.",
  "settings.jobs": "Scheduled jobs",
  "settings.jobsDesc": "Server-side cron — never browser timers.",
  "settings.monthlyJob": "Monthly bill generation",
  "settings.monthlyJobDesc":
    "Run on the 1st. Generates drafts for every landlord with auto-generation enabled, and publishes when auto-publish is on.",
  "settings.reminderJob": "Daily reminders & overdue refresh",
  "settings.reminderJobDesc":
    "Sends monthly, due-soon and weekly overdue reminders. Idempotent via dedupe keys.",
  "settings.jobsNote":
    "Both endpoints require the CRON_SECRET as an Authorization: Bearer header (or x-cron-secret). When the secret is unset they return 503. See the README for Vercel, GitHub Actions and local cron examples.",

  // Landlord settings form
  "settingsForm.saved": "Settings saved.",
  "settingsForm.billing": "Billing & reminders",
  "settingsForm.billingDesc": "Due dates and scheduled jobs use Asia/Dhaka time.",
  "settingsForm.dueDay": "Bill due day (1–28)",
  "settingsForm.dueDayHint": "Used for new bills; existing due dates do not change.",
  "settingsForm.reminderDays": "Upcoming due reminder (days before)",
  "settingsForm.autoGenerate": "Automatically generate draft bills on the 1st",
  "settingsForm.autoGenerateDesc":
    "Requires the monthly cron job. Drafts still need review unless auto-publish is on.",
  "settingsForm.autoPublish": "Automatically publish generated bills",
  "settingsForm.autoPublishDesc":
    "Useful for fixed-rent properties. Amounts become immutable immediately.",
  "settingsForm.channels": "Notification channels",
  "settingsForm.channelsDesc":
    "In-app notifications always work. Outbound channels are attempted only when enabled and configured.",
  "settingsForm.smtp": "SMTP provider",
  "settingsForm.greenweb": "Greenweb BD",
  "settingsForm.webhook": "Webhook (optional)",
  "settingsForm.messages": "Reminder & notification messages",
  "settingsForm.placeholders": "Placeholders:",
  "settingsForm.save": "Save settings",
  "template.bill_published": "New bill published",
  "template.payment_reminder": "Monthly reminder (1st)",
  "template.due_soon": "Upcoming due date",
  "template.overdue": "Overdue reminder",
  "template.payment_approved": "Payment approved",
  "template.payment_rejected": "Payment rejected",

  // Forms
  "form.fullName": "Full name",
  "form.phone": "Phone",
  "form.emailLogin": "Email (login)",
  "form.saveProfile": "Save profile",
  "form.profileUpdated": "Profile updated.",
  "form.currentPassword": "Current password",
  "form.newPassword": "New password",
  "form.confirmPassword": "Confirm new password",
  "form.passwordsMismatch": "Passwords do not match",
  "form.changePassword": "Change password",
  "form.passwordHint": "Changing your password signs out other devices.",

  // Payment submission form
  "pform.nothingToPay": "Nothing left to pay",
  "pform.nothingToPayDesc": "This bill is either fully paid or has pending submissions covering the remaining balance.",
  "pform.submitProof": "Submit payment proof",
  "pform.info": "Send the money first, then submit the TrxID. Your landlord verifies it manually. This does not mark the bill paid until approved.",
  "pform.method": "Payment method",
  "pform.amount": "Amount (BDT)",
  "pform.available": "Available: {amount}",
  "pform.trxid": "Transaction ID (TrxID)",
  "pform.trxidPlaceholder": "e.g. 9H7K2LM4",
  "pform.date": "Payment date",
  "pform.screenshot": "Screenshot (optional, max 5 MB)",
  "pform.screenshotHint": "JPG, PNG or WebP. Stored privately and visible only to you and your landlord.",
  "pform.cancel": "Cancel",
  "pform.submit": "Submit for verification",

  // Payment methods
  "method.bkash": "bKash",
  "method.nagad": "Nagad",
  "method.cash": "Cash",
  "method.bank_transfer": "Bank Transfer",
  "method.other": "Other",

  // Bill / payment statuses
  "status.draft": "Draft",
  "status.unpaid": "Unpaid",
  "status.partially_paid": "Partially Paid",
  "status.pending_verification": "Pending Verification",
  "status.paid": "Paid",
  "status.overdue": "Overdue",
  "status.approved": "Approved",
  "status.rejected": "Rejected",
  "status.pending": "Pending Verification",

  // Expense categories
  "category.electricity": "Electricity",
  "category.gas": "Gas",
  "category.water": "Water",
  "category.wifi": "Wi-Fi",
  "category.maid": "Maid / Service",
  "category.other": "Other",
  "category.rent": "Rent",
  "category.previous_due": "Previous due",

  // Bill items and their calculation notes
  "billitem.rent": "Monthly rent",
  "billitem.electricity": "Electricity bill",
  "billitem.gas": "Gas bill",
  "billitem.water": "Water bill",
  "billitem.wifi": "Wi-Fi bill",
  "billitem.maid": "Maid service",
  "billitem.other": "Other expense",
  "billitem.previousDue": "Previous outstanding balance",
  "billitem.rentNote": "Monthly rent for {name}",
  "billitem.rentNoteRoom": "Monthly rent for {name} ({room})",
  "billitem.equalNote": "{label} {total} ÷ {tenants} tenants = {share} each",
  "billitem.customNote": "{label}: custom share assigned by the landlord (expense total {total})",
  "billitem.previousDueNote": "Unpaid balance carried forward from earlier published bills",

  // Receipt
  "receipt.title": "Payment receipt",
  "receipt.print": "Print / Save PDF",
  "receipt.no": "Receipt no.",
  "receipt.paid": "Paid",
  "receipt.receivedFrom": "Received from",
  "receipt.receivedBy": "Received by",
  "receipt.billReference": "Bill reference",
  "receipt.amountPaid": "Amount paid",
  "receipt.paymentDate": "Payment date",
  "receipt.recordedBy": "Recorded by",
  "receipt.recordedAt": "Recorded at",
  "receipt.remainingAfter": "Remaining after this payment",
  "receipt.billTotal": "Bill total",
  "receipt.approvedPaidToDate": "Approved paid to date",
  "receipt.footer":
    "This receipt is generated from an immutable approved payment. It cannot be edited or deleted. Keep the receipt number for reference. RentEase BD does not process the money; the payment was received directly by the landlord.",

  // Theme
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "System",
  "theme.lightDesc": "Always use the light theme",
  "theme.darkDesc": "Always use the dark theme",
  "theme.systemDesc": "Follow your device setting",
  "theme.change": "Change theme",
  "theme.current": "Currently showing the {theme} theme. Your choice is saved in this browser.",

  // Errors
  "error.generic": "Something went wrong. Please try again.",
  "error.checkFields": "Please check the highlighted fields",
  "error.conflict": "This record conflicts with existing data. Please refresh and try again.",
  "error.referenced": "This record is still referenced by other data.",
  "error.invalidRequest": "Invalid request",
  "error.crossOrigin": "Cross-origin request blocked",
  "error.invalidOrigin": "Invalid origin",
  "error.tooMany": "Too many requests. Please wait and try again.",
  "error.loginRequired": "Please log in to continue",
  "error.tenantOnly": "Tenant access required",
  "error.landlordOnly": "Landlord access required",
  "error.notFound": "Not found",
  "error.accessDenied": "Access denied",
  "error.receiptNotFound": "Receipt not found",
  "error.receiptAccess": "You cannot access this receipt",
  "error.billNotFound": "Bill not found",
  "error.billAccess": "You cannot access this bill",
  "error.billNotPublished": "This bill has not been published yet",
  "error.noRemaining": "This bill has no remaining balance available for a new submission",
  "error.amountPositive": "Payment amount must be greater than zero",
  "error.futureDate": "Payment date cannot be in the future",
  "error.duplicateReference": "This transaction reference has already been recorded",
  "error.wrongPassword": "Current password is incorrect",
  "error.tenantProfileNotFound": "Tenant profile not found",
  "error.submissionNotFound": "Payment submission not found",
  "error.cannotSubmit": "You cannot submit a payment for this bill",
  "error.cannotReview": "You cannot review this payment",
  "error.alreadyReviewed": "This submission has already been reviewed",
  "error.exceedsTotal": "Approving this payment would exceed the bill total",
  "error.reasonRequired": "Please provide a reason for rejecting this payment",
} as const;

export type MessageKey = keyof typeof en;

const bn: Record<MessageKey, string> = {
  "nav.dashboard": "ড্যাশবোর্ড",
  "nav.bills": "আমার বিল",
  "nav.payments": "পেমেন্ট",
  "nav.notifications": "নোটিফিকেশন",
  "nav.profile": "প্রোফাইল",
  "nav.alerts": "বার্তা",
  "nav.takeTour": "গাইড দেখুন",
  "nav.demo": "ডেমো",
  "nav.logout": "লগ আউট",
  "nav.language": "ভাষা",

  "common.viewAll": "সব দেখুন",
  "common.due": "পরিশোধের শেষ তারিখ {date}",
  "common.total": "মোট",
  "common.paid": "পরিশোধিত",
  "common.outstanding": "বাকি",
  "common.pendingVerification": "যাচাইয়ের অপেক্ষায়",
  "common.property": "বাসা",
  "common.room": "রুম",
  "common.status": "অবস্থা",
  "common.amount": "পরিমাণ",
  "common.method": "মাধ্যম",
  "common.receipt": "রসিদ",
  "common.approved": "অনুমোদিত",
  "common.rejected": "বাতিল",
  "common.pending": "অপেক্ষমাণ",
  "common.immutableEntries": "অপরিবর্তনীয় এন্ট্রি",
  "common.resubmitHint": "সঠিক তথ্য দিয়ে আবার জমা দিন",
  "common.none": "নেই",
  "common.view": "দেখুন",
  "common.open": "খুলুন",
  "common.backToBill": "বিলে ফিরে যান",
  "common.published": "প্রকাশিত",
  "common.dueDate": "পরিশোধের তারিখ",
  "common.month": "মাস",
  "common.noData": "—",
  "common.trxId": "ট্রানজেকশন আইডি",
  "common.loading": "লোড হচ্ছে…",

  "dash.greeting": "হ্যালো, {name}",
  "dash.rentSuffix": "মাসিক ভাড়া {amount}",
  "dash.noAssignment": "আপনার রুম অ্যাসাইনমেন্ট এখনো সক্রিয় নয়। বাড়িওয়ালার সাথে যোগাযোগ করুন।",
  "dash.outstandingTitleOne": "আপনার {count}টি বিলে বাকি রয়েছে",
  "dash.outstandingTitleMany": "আপনার {count}টি বিলে বাকি রয়েছে",
  "dash.totalOutstanding": "মোট বাকি:",
  "dash.viewBills": "বিল দেখুন",
  "dash.upToDate": "আপনার কোনো বাকি নেই",
  "dash.noOutstanding": "আপনার প্রকাশিত বিলে কোনো বাকি নেই।",
  "dash.currentBill": "চলতি বিল",
  "dash.paidThisMonth": "এই মাসে পরিশোধিত",
  "dash.approvedOnly": "শুধু অনুমোদিত পেমেন্ট",
  "dash.waitingReview": "বাড়িওয়ালার যাচাইয়ের অপেক্ষায়",
  "dash.latestBill": "সর্বশেষ বিল · {month}",
  "dash.viewBillPay": "বিল দেখুন ও পেমেন্ট করুন",
  "dash.allBills": "সব বিল",
  "dash.noBillsTitle": "এখনো কোনো বিল প্রকাশিত হয়নি",
  "dash.noBillsDesc": "বাড়িওয়ালা বিল প্রকাশ করলে সম্পূর্ণ বিবরণসহ এখানে দেখা যাবে।",
  "dash.recentBills": "সাম্প্রতিক বিল",
  "dash.publishedOnly": "শুধু প্রকাশিত বিল",
  "dash.noBillsYet": "এখনো কোনো বিল নেই।",
  "dash.yourHome": "আপনার বাসা",
  "dash.assignmentContact": "অ্যাসাইনমেন্ট ও বাড়িওয়ালার যোগাযোগ",
  "dash.moveInDate": "প্রবেশের তারিখ",
  "dash.landlord": "বাড়িওয়ালা",
  "dash.landlordPhone": "বাড়িওয়ালার ফোন",
  "dash.recentNotifications": "সাম্প্রতিক নোটিফিকেশন",
  "dash.notifDesc": "বিল, অনুমোদন ও রিমাইন্ডার",
  "dash.noNotifications": "এখনো কোনো নোটিফিকেশন নেই।",

  "bills.title": "আমার বিল",
  "bills.description": "প্রতিটি প্রকাশিত বিলের সম্পূর্ণ বিবরণ। প্রকাশের পর বিল আর পরিবর্তন করা হয় না।",
  "bills.paidToDate": "এখন পর্যন্ত পরিশোধিত",
  "bills.count": "বিল",
  "bills.publishedHint": "প্রকাশিত",
  "bills.emptyTitle": "এখনো কোনো বিল নেই",
  "bills.emptyDesc": "আপনার বাড়িওয়ালা এখনো কোনো বিল প্রকাশ করেননি।",
  "bills.pendingAmount": "{amount} যাচাইয়ের অপেক্ষায়",
  "bills.outstandingAmount": "{amount} বাকি",
  "bills.fullyPaid": "সম্পূর্ণ পরিশোধিত",
  "bills.viewBill": "বিল দেখুন",

  "bill.back": "আমার বিল",
  "bill.title": "{month} বিল",
  "meta.billDetail": "বিলের বিবরণ",
  "bill.rejectedTitle": "একটি পেমেন্ট জমা বাতিল হয়েছে",
  "bill.rejectedDefault": "বিস্তারিত দেখে আবার জমা দিন।",
  "bill.rejectedHint": "নিচে সঠিক ট্রানজেকশন আইডি দিয়ে আবার জমা দিতে পারেন।",
  "bill.totalPayable": "মোট পরিশোধযোগ্য",
  "bill.approvedPaid": "অনুমোদিত পরিশোধ",
  "bill.breakdown": "বিলের বিবরণ",
  "bill.breakdownDesc": "আপনার অংশ কীভাবে হিসাব করা হয়েছে।",
  "bill.item": "খরচ",
  "bill.calculation": "হিসাব",
  "bill.equalSplit": "সমান ভাগ",
  "bill.customAllocation": "কাস্টম বণ্টন",
  "bill.publishedNotice": "{datetime} প্রকাশিত। প্রকাশিত পরিমাণ পরিবর্তন করা যায় না — এটি আপনাকে ও বাড়িওয়ালাকে সুরক্ষা দেয়।",
  "bill.submitPayment": "পেমেন্ট জমা দিন",
  "bill.submitDesc": "বিকাশ/নগদে টাকা পাঠিয়ে ট্রানজেকশন আইডি জমা দিন। বাড়িওয়ালা ম্যানুয়ালি যাচাই করবেন।",
  "bill.remainingAvailable": "জমা দেওয়ার জন্য অবশিষ্ট",
  "bill.pendingReserved": "{amount} একটি অপেক্ষমাণ জমার মাধ্যমে সংরক্ষিত আছে এবং অনুমোদনের পর গণনা হবে।",
  "bill.submissions": "আপনার পেমেন্ট জমা",
  "bill.submissionsDesc": "স্বচ্ছতার জন্য অপেক্ষমাণ ও বাতিল প্রচেষ্টা সংরক্ষিত থাকে।",
  "bill.submitted": "জমা দেওয়া হয়েছে",
  "bill.methodTrx": "মাধ্যম / ট্রানজেকশন আইডি",
  "bill.proof": "প্রমাণ",
  "bill.noSubmissions": "এখনো কোনো জমা নেই।",
  "bill.approvedPayments": "অনুমোদিত পেমেন্ট",
  "bill.approvedPaymentsDesc": "এই বিলের অপরিবর্তনীয় রসিদ।",
  "bill.paymentDate": "পেমেন্টের তারিখ",
  "bill.noApproved": "এখনো কোনো অনুমোদিত পেমেন্ট নেই।",
  "bill.fullyPaidTitle": "এই বিল সম্পূর্ণ পরিশোধিত",
  "bill.fullyPaidDesc": "ধন্যবাদ। আপনার অনুমোদিত পেমেন্ট উপরে দেখা যাচ্ছে এবং এগুলো পরিবর্তন বা মুছে ফেলা যায় না।",

  "pay.title": "পেমেন্টের ইতিহাস",
  "pay.description": "আপনার জমা দেওয়া প্রতিটি পেমেন্ট প্রমাণ, অপেক্ষমাণ ও বাতিলসহ।",
  "pay.approvedTotal": "মোট অনুমোদিত",
  "pay.approved": "অনুমোদিত",
  "pay.rejected": "বাতিল",
  "pay.emptyTitle": "এখনো কোনো পেমেন্ট জমা নেই",
  "pay.emptyDesc": "টাকা পাঠানোর পর বিল খুলে বিকাশ/নগদ ট্রানজেকশন আইডি জমা দিন।",
  "pay.bill": "বিল",
  "pay.reviewed": "যাচাই হয়েছে",

  "notif.title": "নোটিফিকেশন",
  "notif.unreadOne": "{count}টি অপঠিত নোটিফিকেশন।",
  "notif.unreadMany": "{count}টি অপঠিত নোটিফিকেশন।",
  "notif.allCaughtUp": "আপনি সব দেখে ফেলেছেন।",
  "notif.markAllRead": "সব পড়া হয়েছে",
  "notif.viewAll": "সব নোটিফিকেশন দেখুন",
  "notif.emptyTitle": "এখনো কোনো নোটিফিকেশন নেই",
  "notif.emptyDesc": "বিল প্রকাশ, পেমেন্ট অনুমোদন ও রিমাইন্ডার এখানে দেখা যাবে।",
  "notif.billPublished.title": "{month} বিল প্রকাশিত",
  "notif.billPublished.message":
    "আপনার {month} এর {property} বিল প্রস্তুত। মোট: {amount}। পরিশোধের শেষ তারিখ: {dueDate}।",
  "notif.paymentApproved.title": "পেমেন্ট অনুমোদিত",
  "notif.paymentApproved.message":
    "আপনার {amount} পেমেন্ট {month} এর জন্য অনুমোদিত হয়েছে। ধন্যবাদ!",
  "notif.paymentRejected.title": "পেমেন্ট জমা বাতিল",
  "notif.paymentRejected.message":
    "{month} এর আপনার পেমেন্ট জমা বাতিল হয়েছে। কারণ: {reason}। অনুগ্রহ করে দেখে আবার জমা দিন।",
  "notif.reasonNotProvided": "উল্লেখ করা হয়নি",
  "notif.paymentRecorded.title": "বাড়িওয়ালা পেমেন্ট রেকর্ড করেছেন",
  "notif.paymentRecorded.message":
    "{month} এর জন্য {property} এ {method} হিসেবে {amount} রেকর্ড করা হয়েছে। রসিদ {receiptNo}।",
  "notif.paymentReminder.title": "পেমেন্ট রিমাইন্ডার",
  "notif.paymentReminder.message":
    "{property} এ আপনার {month} এর {amount} ভাড়ার জন্য বিনয়ী অনুরোধ। পরিশোধের শেষ তারিখ: {dueDate}।",
  "notif.dueSoon.title": "পেমেন্ট শীঘ্রই পরিশোধযোগ্য",
  "notif.dueSoon.message":
    "{month} এর আপনার {amount} পেমেন্ট {dueDate} তারিখে পরিশোধযোগ্য। পোর্টালে বিকাশ/নগদ ট্রানজেকশন আইডি জমা দিন।",
  "notif.overdue.title": "পেমেন্ট মেয়াদোত্তীর্ণ",
  "notif.overdue.message":
    "{property} এ আপনার {month} এর {amount} বিল মেয়াদোত্তীর্ণ। অনুগ্রহ করে পরিশোধ করুন বা বাড়িওয়ালার সাথে যোগাযোগ করুন।",

  "profile.title": "প্রোফাইল",
  "profile.description": "আপনার অ্যাকাউন্টের তথ্য, রুম অ্যাসাইনমেন্ট ও পাসওয়ার্ড।",
  "profile.tenancy": "আপনার ভাড়াটিয়া তথ্য",
  "profile.active": "সক্রিয়",
  "profile.inactive": "নিষ্ক্রিয়",
  "profile.monthlyRent": "মাসিক ভাড়া",
  "profile.note": "রুম অ্যাসাইনমেন্ট ও ভাড়া আপনার বাড়িওয়ালা পরিচালনা করেন। কিছু ভুল মনে হলে তাদের সাথে যোগাযোগ করুন।",
  "profile.appearance": "থিম",
  "profile.appearanceDesc": "লাইট, ডার্ক অথবা ডিভাইসের সেটিং অনুসরণ করুন।",
  "profile.language": "ভাষা",
  "profile.languageDesc": "আপনার টেন্যান্ট পোর্টালের ভাষা বেছে নিন।",
  "profile.contact": "যোগাযোগের তথ্য",
  "profile.contactDesc": "রসিদ ও নোটিফিকেশনে ব্যবহৃত হয়।",
  "profile.password": "পাসওয়ার্ড",
  "profile.passwordDesc": "পরিবর্তনের পর আবার লগ ইন করতে হবে।",

  "lnav.overview": "ওভারভিউ",
  "lnav.properties": "প্রপার্টি",
  "lnav.tenants": "ভাড়াটিয়া",
  "lnav.bills": "মাসিক বিল",
  "lnav.payments": "পেমেন্ট",
  "lnav.expenses": "খরচ",
  "lnav.reports": "রিপোর্ট",
  "lnav.settings": "সেটিংস",
  "shell.workspace": "বাড়িওয়ালার ওয়ার্কস্পেস",
  "shell.demoData": "ডেমো ডেটা",
  "shell.openMenu": "মেনু খুলুন",
  "shell.closeMenu": "মেনু বন্ধ করুন",
  "shell.close": "বন্ধ করুন",

  "settings.title": "সেটিংস",
  "settings.description": "বিলিং নিয়ম, রিমাইন্ডার বার্তা, নোটিফিকেশন চ্যানেল ও আপনার অ্যাকাউন্ট।",
  "settings.inAppTitle": "ইন-অ্যাপ নোটিফিকেশন সবসময় চালু থাকে",
  "settings.inAppBody":
    "আউটবাউন্ড ইমেইল, এসএমএস ও হোয়াটসঅ্যাপ শুধু তখনই পাঠানোর চেষ্টা করা হয় যখন এখানে চ্যানেল চালু এবং সার্ভারে কনফিগার করা থাকে। কোনো প্রোভাইডার না থাকলে ডেলিভারি সততার সাথে এভাবে রেকর্ড হয়",
  "settings.inAppBodyAfter": "— পাঠানো হয়েছে বলে কিছু দেখানো হয় না।",
  "settings.configured": "কনফিগার করা হয়েছে",
  "settings.notConfigured": "কনফিগার করা হয়নি",
  "settings.channel.email": "ইমেইল",
  "settings.channel.sms": "এসএমএস",
  "settings.channel.whatsapp": "হোয়াটসঅ্যাপ",
  "settings.channel.emailDetail": "SMTP_HOST এবং SMTP_FROM সেট করুন (প্রয়োজনে ক্রেডেনশিয়ালসহ)।",
  "settings.channel.smsDetail": "SMS_PROVIDER=greenweb এবং GREENWEB_TOKEN সেট করুন।",
  "settings.channel.whatsappDetail":
    "এমন প্রোভাইডারের WHATSAPP_WEBHOOK_URL সেট করুন যা {to, message} গ্রহণ করে।",
  "settings.appearance": "চেহারা",
  "settings.appearanceDesc": "লাইট, ডার্ক অথবা ডিভাইসের সেটিং অনুসরণ করুন।",
  "settings.language": "ভাষা",
  "settings.languageDesc": "আপনার অ্যাকাউন্ট ও এই সেটিংস পেজের ভাষা বেছে নিন।",
  "settings.profile": "আপনার প্রোফাইল",
  "settings.profileDesc": "নোটিফিকেশন ও রসিদে ব্যবহৃত হয়।",
  "settings.password": "পাসওয়ার্ড",
  "settings.passwordDesc": "এমন শক্তিশালী পাসওয়ার্ড দিন যা আপনি অন্য কোথাও ব্যবহার করেন না।",
  "settings.jobs": "নির্ধারিত কাজ",
  "settings.jobsDesc": "সার্ভার-সাইড ক্রন — কখনো ব্রাউজার টাইমার নয়।",
  "settings.monthlyJob": "মাসিক বিল তৈরি",
  "settings.monthlyJobDesc":
    "প্রতি মাসের ১ তারিখে চলে। অটো-জেনারেশন চালু থাকা প্রতিটি বাড়িওয়ালার জন্য খসড়া বিল তৈরি করে, এবং অটো-পাবলিশ চালু থাকলে প্রকাশ করে।",
  "settings.reminderJob": "দৈনিক রিমাইন্ডার ও মেয়াদোত্তীর্ণ হালনাগাদ",
  "settings.reminderJobDesc":
    "মাসিক, আসন্ন মেয়াদ ও সাপ্তাহিক মেয়াদোত্তীর্ণ রিমাইন্ডার পাঠায়। ডিডুপ কী দিয়ে পুনরাবৃত্তি রোধ করে।",
  "settings.jobsNote":
    "দুটো এন্ডপয়েন্টেই Authorization: Bearer হেডার (অথবা x-cron-secret) হিসেবে CRON_SECRET প্রয়োজন। সিক্রেট সেট না থাকলে ৫০৩ ফেরত দেয়। Vercel, GitHub Actions ও লোকাল ক্রনের উদাহরণ README-তে দেখুন।",

  "settingsForm.saved": "সেটিংস সংরক্ষিত হয়েছে।",
  "settingsForm.billing": "বিলিং ও রিমাইন্ডার",
  "settingsForm.billingDesc": "পরিশোধের তারিখ ও নির্ধারিত কাজ এশিয়া/ঢাকা সময় ব্যবহার করে।",
  "settingsForm.dueDay": "বিল পরিশোধের দিন (১–২৮)",
  "settingsForm.dueDayHint": "নতুন বিলের জন্য প্রযোজ্য; পুরোনো বিলের তারিখ বদলায় না।",
  "settingsForm.reminderDays": "আসন্ন মেয়াদের রিমাইন্ডার (কত দিন আগে)",
  "settingsForm.autoGenerate": "প্রতি মাসের ১ তারিখে স্বয়ংক্রিয়ভাবে খসড়া বিল তৈরি করুন",
  "settingsForm.autoGenerateDesc":
    "মাসিক ক্রন কাজ প্রয়োজন। অটো-পাবলিশ চালু না থাকলে খসড়া বিল পর্যালোচনা করতে হবে।",
  "settingsForm.autoPublish": "তৈরি করা বিল স্বয়ংক্রিয়ভাবে প্রকাশ করুন",
  "settingsForm.autoPublishDesc":
    "নির্দিষ্ট ভাড়ার প্রপার্টির জন্য উপযোগী। প্রকাশের সাথে সাথে পরিমাণ অপরিবর্তনীয় হয়ে যায়।",
  "settingsForm.channels": "নোটিফিকেশন চ্যানেল",
  "settingsForm.channelsDesc":
    "ইন-অ্যাপ নোটিফিকেশন সবসময় কাজ করে। আউটবাউন্ড চ্যানেল শুধু চালু ও কনফিগার থাকলে পাঠানোর চেষ্টা করা হয়।",
  "settingsForm.smtp": "SMTP প্রোভাইডার",
  "settingsForm.greenweb": "গ্রিনওয়েব বিডি",
  "settingsForm.webhook": "ওয়েবহুক (ঐচ্ছিক)",
  "settingsForm.messages": "রিমাইন্ডার ও নোটিফিকেশন বার্তা",
  "settingsForm.placeholders": "প্লেসহোল্ডার:",
  "settingsForm.save": "সেটিংস সংরক্ষণ করুন",
  "template.bill_published": "নতুন বিল প্রকাশিত",
  "template.payment_reminder": "মাসিক রিমাইন্ডার (১ তারিখ)",
  "template.due_soon": "আসন্ন মেয়াদ",
  "template.overdue": "মেয়াদোত্তীর্ণ রিমাইন্ডার",
  "template.payment_approved": "পেমেন্ট অনুমোদিত",
  "template.payment_rejected": "পেমেন্ট বাতিল",

  "form.fullName": "পূর্ণ নাম",
  "form.phone": "ফোন",
  "form.emailLogin": "ইমেইল (লগইন)",
  "form.saveProfile": "প্রোফাইল সংরক্ষণ করুন",
  "form.profileUpdated": "প্রোফাইল আপডেট হয়েছে।",
  "form.currentPassword": "বর্তমান পাসওয়ার্ড",
  "form.newPassword": "নতুন পাসওয়ার্ড",
  "form.confirmPassword": "নতুন পাসওয়ার্ড নিশ্চিত করুন",
  "form.passwordsMismatch": "পাসওয়ার্ড মিলছে না",
  "form.changePassword": "পাসওয়ার্ড পরিবর্তন করুন",
  "form.passwordHint": "পাসওয়ার্ড পরিবর্তন করলে অন্য ডিভাইস থেকে লগ আউট হবে।",

  "pform.nothingToPay": "পরিশোধ করার কিছু নেই",
  "pform.nothingToPayDesc": "এই বিলটি সম্পূর্ণ পরিশোধিত অথবা অবশিষ্ট টাকার জন্য অপেক্ষমাণ জমা রয়েছে।",
  "pform.submitProof": "পেমেন্টের প্রমাণ জমা দিন",
  "pform.info": "আগে টাকা পাঠান, তারপর ট্রানজেকশন আইডি জমা দিন। বাড়িওয়ালা ম্যানুয়ালি যাচাই করবেন। অনুমোদনের আগে বিল পরিশোধিত হিসেবে গণ্য হবে না।",
  "pform.method": "পেমেন্টের মাধ্যম",
  "pform.amount": "পরিমাণ (টাকা)",
  "pform.available": "উপলব্ধ: {amount}",
  "pform.trxid": "ট্রানজেকশন আইডি (TrxID)",
  "pform.trxidPlaceholder": "যেমন 9H7K2LM4",
  "pform.date": "পেমেন্টের তারিখ",
  "pform.screenshot": "স্ক্রিনশট (ঐচ্ছিক, সর্বোচ্চ ৫ MB)",
  "pform.screenshotHint": "JPG, PNG বা WebP। ব্যক্তিগতভাবে সংরক্ষিত এবং শুধু আপনি ও বাড়িওয়ালা দেখতে পাবেন।",
  "pform.cancel": "বাতিল",
  "pform.submit": "যাচাইয়ের জন্য জমা দিন",

  "method.bkash": "বিকাশ",
  "method.nagad": "নগদ",
  "method.cash": "ক্যাশ",
  "method.bank_transfer": "ব্যাংক ট্রান্সফার",
  "method.other": "অন্যান্য",

  "status.draft": "খসড়া",
  "status.unpaid": "অপরিশোধিত",
  "status.partially_paid": "আংশিক পরিশোধিত",
  "status.pending_verification": "যাচাইয়ের অপেক্ষায়",
  "status.paid": "পরিশোধিত",
  "status.overdue": "মেয়াদোত্তীর্ণ",
  "status.approved": "অনুমোদিত",
  "status.rejected": "বাতিল",
  "status.pending": "যাচাইয়ের অপেক্ষায়",

  "category.electricity": "বিদ্যুৎ",
  "category.gas": "গ্যাস",
  "category.water": "পানি",
  "category.wifi": "ওয়াই-ফাই",
  "category.maid": "গৃহকর্মী / সার্ভিস",
  "category.other": "অন্যান্য",
  "category.rent": "ভাড়া",
  "category.previous_due": "পূর্বের বকেয়া",

  "billitem.rent": "মাসিক ভাড়া",
  "billitem.electricity": "বিদ্যুৎ বিল",
  "billitem.gas": "গ্যাস বিল",
  "billitem.water": "পানি বিল",
  "billitem.wifi": "ওয়াই-ফাই বিল",
  "billitem.maid": "গৃহকর্মী সেবা",
  "billitem.other": "অন্যান্য খরচ",
  "billitem.previousDue": "পূর্বের বকেয়া",
  "billitem.rentNote": "{name} এর মাসিক ভাড়া",
  "billitem.rentNoteRoom": "{name} ({room}) এর মাসিক ভাড়া",
  "billitem.equalNote": "{label} {total} ÷ {tenants} জন ভাড়াটিয়া = প্রত্যেকে {share}",
  "billitem.customNote": "{label}: বাড়িওয়ালার নির্ধারিত অংশ (মোট খরচ {total})",
  "billitem.previousDueNote": "আগের প্রকাশিত বিল থেকে বহন করা বকেয়া",

  "receipt.title": "পেমেন্ট রসিদ",
  "receipt.print": "প্রিন্ট / PDF সংরক্ষণ",
  "receipt.no": "রসিদ নং",
  "receipt.paid": "পরিশোধিত",
  "receipt.receivedFrom": "গ্রহণ করা হয়েছে",
  "receipt.receivedBy": "গ্রহণ করেছেন",
  "receipt.billReference": "বিলের রেফারেন্স",
  "receipt.amountPaid": "পরিশোধিত পরিমাণ",
  "receipt.paymentDate": "পেমেন্টের তারিখ",
  "receipt.recordedBy": "রেকর্ড করেছেন",
  "receipt.recordedAt": "রেকর্ডের সময়",
  "receipt.remainingAfter": "এই পেমেন্টের পর বাকি",
  "receipt.billTotal": "বিলের মোট",
  "receipt.approvedPaidToDate": "এখন পর্যন্ত অনুমোদিত পরিশোধ",
  "receipt.footer":
    "এই রসিদটি একটি অপরিবর্তনীয় অনুমোদিত পেমেন্ট থেকে তৈরি। এটি পরিবর্তন বা মুছে ফেলা যায় না। রেফারেন্সের জন্য রসিদ নম্বরটি সংরক্ষণ করুন। RentEase BD টাকা প্রসেস করে না; পেমেন্ট সরাসরি বাড়িওয়ালা গ্রহণ করেছেন।",

  "theme.light": "লাইট",
  "theme.dark": "ডার্ক",
  "theme.system": "সিস্টেম",
  "theme.lightDesc": "সর্বদা লাইট থিম ব্যবহার করুন",
  "theme.darkDesc": "সর্বদা ডার্ক থিম ব্যবহার করুন",
  "theme.systemDesc": "ডিভাইসের সেটিং অনুসরণ করুন",
  "theme.change": "থিম পরিবর্তন করুন",
  "theme.current": "এখন {theme} থিম দেখানো হচ্ছে। আপনার পছন্দ এই ব্রাউজারে সংরক্ষিত।",

  "error.generic": "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
  "error.checkFields": "চিহ্নিত ঘরগুলো দেখুন",
  "error.conflict": "এই তথ্য বিদ্যমান ডেটার সাথে সংঘর্ষ করছে। রিফ্রেশ করে আবার চেষ্টা করুন।",
  "error.referenced": "এই তথ্যটি অন্য ডেটায় ব্যবহৃত হচ্ছে।",
  "error.invalidRequest": "অবৈধ অনুরোধ",
  "error.crossOrigin": "অনুমোদিত নয় এমন উৎস থেকে অনুরোধ ব্লক করা হয়েছে",
  "error.invalidOrigin": "অবৈধ উৎস",
  "error.tooMany": "অনেক বেশি অনুরোধ। কিছুক্ষণ পর আবার চেষ্টা করুন।",
  "error.loginRequired": "চালিয়ে যেতে লগ ইন করুন",
  "error.tenantOnly": "টেন্যান্ট অ্যাক্সেস প্রয়োজন",
  "error.landlordOnly": "বাড়িওয়ালা অ্যাক্সেস প্রয়োজন",
  "error.notFound": "পাওয়া যায়নি",
  "error.accessDenied": "অনুমতি নেই",
  "error.receiptNotFound": "রসিদ পাওয়া যায়নি",
  "error.receiptAccess": "আপনি এই রসিদ দেখতে পারবেন না",
  "error.billNotFound": "বিল পাওয়া যায়নি",
  "error.billAccess": "আপনি এই বিল দেখতে পারবেন না",
  "error.billNotPublished": "এই বিলটি এখনো প্রকাশিত হয়নি",
  "error.noRemaining": "এই বিলে নতুন জমার জন্য কোনো অবশিষ্ট টাকা নেই",
  "error.amountPositive": "পেমেন্টের পরিমাণ শূন্যের বেশি হতে হবে",
  "error.futureDate": "পেমেন্টের তারিখ ভবিষ্যতের হতে পারবে না",
  "error.duplicateReference": "এই ট্রানজেকশন রেফারেন্স আগেই রেকর্ড করা হয়েছে",
  "error.wrongPassword": "বর্তমান পাসওয়ার্ড সঠিক নয়",
  "error.tenantProfileNotFound": "টেন্যান্ট প্রোফাইল পাওয়া যায়নি",
  "error.submissionNotFound": "পেমেন্ট জমা পাওয়া যায়নি",
  "error.cannotSubmit": "আপনি এই বিলের জন্য পেমেন্ট জমা দিতে পারবেন না",
  "error.cannotReview": "আপনি এই পেমেন্ট যাচাই করতে পারবেন না",
  "error.alreadyReviewed": "এই জমাটি আগেই যাচাই করা হয়েছে",
  "error.exceedsTotal": "এই পেমেন্ট অনুমোদন করলে বিলের মোট ছাড়িয়ে যাবে",
  "error.reasonRequired": "পেমেন্ট বাতিল করার কারণ লিখুন",
};

const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, bn };

/** Every message key. Used by tests to verify EN/BN dictionary parity. */
export function messageKeys(): MessageKey[] {
  return Object.keys(en) as MessageKey[];
}

export function t(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const template = dictionaries[locale][key] ?? en[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    vars[name] === undefined ? match : String(vars[name]),
  );
}

export function localeLabel(locale: Locale): string {
  return locale === "bn" ? "বাংলা" : "English";
}

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

/** Convert Western digits to Bangla numerals when the locale is Bangla. */
export function toLocaleDigits(value: string | number, locale: Locale): string {
  const text = String(value);
  if (locale !== "bn") return text;
  return text.replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)]);
}

const bdtFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const bdtFormatter2 = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Locale-aware BDT formatting. Money remains integer paisa in the database. */
export function formatBDTFor(
  paisa: number,
  locale: Locale,
  opts: { alwaysDecimals?: boolean } = {},
): string {
  const safe = Number.isFinite(paisa) ? Math.round(paisa) : 0;
  const value = safe / 100;
  const text = opts.alwaysDecimals ? bdtFormatter2.format(value) : bdtFormatter.format(value);
  return `৳${toLocaleDigits(text, locale)}`;
}

const EN_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const EN_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

function dateParts(date: string): { year: string; month: number; day: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year: match[1]!, month, day: match[3]! };
}

/** Locale-aware date, e.g. 05 Dec 2026 / ০৫ ডিসেম্বর ২০২৬. */
export function formatDateFor(date: string | null | undefined, locale: Locale): string {
  if (!date) return "—";
  const parts = dateParts(date);
  if (!parts) return date;
  if (locale === "bn") {
    return `${toLocaleDigits(parts.day, "bn")} ${BN_MONTHS[parts.month - 1]} ${toLocaleDigits(parts.year, "bn")}`;
  }
  return `${parts.day} ${EN_MONTHS_SHORT[parts.month - 1]} ${parts.year}`;
}

/** Locale-aware date and time in Asia/Dhaka. */
export function formatDateTimeFor(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = get("year");
  const month = Number(get("month"));
  const day = get("day");
  const hour = get("hour");
  const minute = get("minute");
  if (locale === "bn") {
    return `${toLocaleDigits(day, "bn")} ${BN_MONTHS[month - 1]} ${toLocaleDigits(year, "bn")}, ${toLocaleDigits(hour, "bn")}:${toLocaleDigits(minute, "bn")}`;
  }
  return `${day} ${EN_MONTHS_SHORT[month - 1]} ${year}, ${hour}:${minute}`;
}

/** Locale-aware month label, e.g. December 2026 / ডিসেম্বর ২০২৬. */
export function monthLabelFor(month: string, locale: Locale): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return month;
  const [year, m] = month.split("-").map(Number);
  if (locale === "bn") {
    return `${BN_MONTHS[m - 1]} ${toLocaleDigits(year, "bn")}`;
  }
  return `${EN_MONTHS[m - 1]} ${year}`;
}

const BILL_STATUS_KEYS: Record<string, MessageKey> = {
  draft: "status.draft",
  unpaid: "status.unpaid",
  partially_paid: "status.partially_paid",
  pending_verification: "status.pending_verification",
  paid: "status.paid",
  overdue: "status.overdue",
};

const PAYMENT_STATUS_KEYS: Record<string, MessageKey> = {
  pending: "status.pending",
  approved: "status.approved",
  rejected: "status.rejected",
};

const METHOD_KEYS: Record<string, MessageKey> = {
  bkash: "method.bkash",
  nagad: "method.nagad",
  cash: "method.cash",
  bank_transfer: "method.bank_transfer",
  other: "method.other",
};

const CATEGORY_KEYS: Record<string, MessageKey> = {
  rent: "category.rent",
  previous_due: "category.previous_due",
  electricity: "category.electricity",
  gas: "category.gas",
  water: "category.water",
  wifi: "category.wifi",
  maid: "category.maid",
  other: "category.other",
};

export function billStatusLabel(locale: Locale, status: string): string {
  const key = BILL_STATUS_KEYS[status];
  return key ? t(locale, key) : status;
}

export function paymentStatusLabel(locale: Locale, status: string): string {
  const key = PAYMENT_STATUS_KEYS[status];
  return key ? t(locale, key) : status;
}

export function methodLabel(locale: Locale, method: string): string {
  const key = METHOD_KEYS[method];
  return key ? t(locale, key) : method;
}

export function categoryLabel(locale: Locale, category: string): string {
  const key = CATEGORY_KEYS[category];
  return key ? t(locale, key) : category;
}

const API_MESSAGE_KEYS: Record<string, MessageKey> = {
  "Please check the highlighted fields": "error.checkFields",
  "This record conflicts with existing data. Please refresh and try again.": "error.conflict",
  "This record is still referenced by other data.": "error.referenced",
  "Invalid JSON body": "error.invalidRequest",
  "Cross-origin request blocked": "error.crossOrigin",
  "Invalid origin": "error.invalidOrigin",
  "Too many requests. Please wait and try again.": "error.tooMany",
  "Please log in to continue": "error.loginRequired",
  "Tenant access required": "error.tenantOnly",
  "Landlord access required": "error.landlordOnly",
  "Not found": "error.notFound",
  "Access denied": "error.accessDenied",
  "Receipt not found": "error.receiptNotFound",
  "You cannot access this receipt": "error.receiptAccess",
  "Bill not found": "error.billNotFound",
  "You cannot access this bill": "error.billAccess",
  "This bill has not been published yet": "error.billNotPublished",
  "This bill has no remaining balance available for a new submission": "error.noRemaining",
  "Payment amount must be greater than zero": "error.amountPositive",
  "Payment date cannot be in the future": "error.futureDate",
  "This transaction reference has already been recorded": "error.duplicateReference",
  "Current password is incorrect": "error.wrongPassword",
  "Tenant profile not found": "error.tenantProfileNotFound",
  "Payment submission not found": "error.submissionNotFound",
  "You cannot submit a payment for this bill": "error.cannotSubmit",
  "You cannot review this payment": "error.cannotReview",
  "This submission has already been reviewed": "error.alreadyReviewed",
  "Approving this payment would exceed the bill total": "error.exceedsTotal",
  "Please provide a reason for rejecting this payment": "error.reasonRequired",
};

const VALIDATION_MESSAGES: Record<string, string> = {
  "Email is required": "ইমেইল প্রয়োজন",
  "Enter a valid email address": "সঠিক ইমেইল ঠিকানা দিন",
  "Enter a valid Bangladeshi mobile number (e.g. 01712345678)":
    "সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন ০১৭১২৩৪৫৬৭৮)",
  "Password must be at least 8 characters": "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে",
  "Password must include a letter": "পাসওয়ার্ডে অন্তত একটি অক্ষর থাকতে হবে",
  "Password must include a number": "পাসওয়ার্ডে অন্তত একটি সংখ্যা থাকতে হবে",
  "Enter a valid amount (e.g. 5000 or 5000.50)": "সঠিক পরিমাণ দিন (যেমন ৫০০০ বা ৫০০০.৫০)",
  "Enter a valid date": "সঠিক তারিখ দিন",
  "Date cannot be in the future": "তারিখ ভবিষ্যতের হতে পারবে না",
  "Transaction ID is too short": "ট্রানজেকশন আইডি খুব ছোট",
  "Transaction ID may only contain letters, numbers, dots, dashes and underscores":
    "ট্রানজেকশন আইডিতে শুধু অক্ষর, সংখ্যা, ডট, ড্যাশ ও আন্ডারস্কোর থাকতে পারে",
  "Password is required": "পাসওয়ার্ড প্রয়োজন",
  "Current password is required": "বর্তমান পাসওয়ার্ড প্রয়োজন",
  "Name is required": "নাম প্রয়োজন",
  "Name is too long": "নাম খুব বড়",
};

/** Translate a known API/validation message. Unknown messages pass through. */
export function translateMessage(locale: Locale, message: string): string {
  if (locale === "en") return message;
  const key = API_MESSAGE_KEYS[message];
  if (key) return t(locale, key);
  return VALIDATION_MESSAGES[message] ?? message;
}
