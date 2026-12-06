export type TourStep = {
  /** Value of the target's `data-tour` attribute. Omit for a centered card. */
  target?: string;
  eyebrow?: string;
  title: string;
  body: string;
};

export const landlordTourSteps: TourStep[] = [
  {
    eyebrow: "Landlord tour",
    title: "Welcome to RentEase BD",
    body: "This quick tour shows where to set up rooms, bill tenants and verify payments. It takes less than a minute.",
  },
  {
    target: "nav-overview",
    eyebrow: "Overview",
    title: "Your monthly snapshot",
    body: "Expected rent, collected money, outstanding balances, occupancy and approvals waiting for you — all on one page.",
  },
  {
    target: "nav-properties",
    eyebrow: "Properties",
    title: "Start with your building",
    body: "Create each property, add rooms and set the monthly rent. Room rent seeds the bill calculation for its tenants.",
  },
  {
    target: "nav-tenants",
    eyebrow: "Tenants",
    title: "Add tenants to rooms",
    body: "Add tenants, assign them to rooms, invite them to the portal, and mark them inactive when they move out.",
  },
  {
    target: "nav-bills",
    eyebrow: "Monthly bills",
    title: "Generate and publish bills",
    body: "Record expenses, generate draft bills, review the split, then publish. Published amounts stay immutable for audit safety.",
  },
  {
    target: "nav-payments",
    eyebrow: "Payments",
    title: "Verify money received",
    body: "Tenants submit bKash/Nagad TrxIDs here. Approve or reject with a reason, record cash payments and print receipts.",
  },
  {
    target: "nav-settings",
    eyebrow: "Settings",
    title: "Make it work your way",
    body: "Set due days, reminder timing, bill automation, notification channels and your business details.",
  },
  {
    target: "tour-help",
    eyebrow: "Need a refresher?",
    title: "Replay this tour anytime",
    body: "Click the ? button in the header whenever you want to run this tour again.",
  },
];

export const tenantTourSteps: TourStep[] = [
  {
    eyebrow: "Tenant tour",
    title: "Welcome to your portal",
    body: "This quick tour shows where to see your bill, submit a payment and find your receipts.",
  },
  {
    target: "nav-portal",
    eyebrow: "Dashboard",
    title: "Your home base",
    body: "Your current bill, amount paid, pending verification and total outstanding — all in one place.",
  },
  {
    target: "nav-portal-bills",
    eyebrow: "My bills",
    title: "See exactly what you owe",
    body: "Open any bill for the full breakdown. After paying via bKash or Nagad, submit the TrxID from the bill page.",
  },
  {
    target: "nav-portal-payments",
    eyebrow: "Payments",
    title: "Track every submission",
    body: "See pending, approved and rejected payments. Approved payments have a printable receipt.",
  },
  {
    target: "nav-portal-notifications",
    eyebrow: "Notifications",
    title: "Never miss an update",
    body: "Rent reminders, approvals and rejection reasons appear here and in the header bell.",
  },
  {
    target: "nav-portal-profile",
    eyebrow: "Profile",
    title: "Your account",
    body: "Update your details and password, and choose light, dark or system theme.",
  },
  {
    target: "tour-help",
    eyebrow: "Need a refresher?",
    title: "Replay this tour anytime",
    body: "Click the ? button in the header whenever you want to run this tour again.",
  },
];
