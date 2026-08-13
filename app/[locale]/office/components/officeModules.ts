export type OfficeModule = {
  label: string;
  path: string;
  description: string;
  group: "Workspace" | "Operations" | "Management";
  managementOnly?: boolean;
};

export const officeModules: OfficeModule[] = [
  { label: "Dashboard", path: "/office", description: "Live workspace overview", group: "Workspace" },
  { label: "Messages", path: "/office/chat", description: "Personnel conversations", group: "Workspace" },
  { label: "Mail", path: "/office/mail", description: "Personal and company mailboxes", group: "Workspace" },
  { label: "Tasks", path: "/office/tasks", description: "Personal work list", group: "Workspace" },
  { label: "Reminders", path: "/office/reminders", description: "Follow-ups and deadlines", group: "Workspace" },
  { label: "Requests", path: "/office/requests", description: "Incoming business requests", group: "Operations" },
  { label: "Companies", path: "/office/companies", description: "Company directory", group: "Operations" },
  { label: "Contacts", path: "/office/contacts", description: "Company contacts", group: "Operations" },
  { label: "Suppliers", path: "/office/suppliers", description: "Supplier capabilities", group: "Operations" },
  { label: "Projects", path: "/office/projects", description: "Project workspace", group: "Operations" },
  { label: "RFQs", path: "/office/rfqs", description: "Quotation workflows", group: "Operations" },
  { label: "Documents", path: "/office/documents", description: "Secure cloud documents", group: "Operations" },
  { label: "Verification", path: "/office/verification", description: "Supplier verification", group: "Operations" },
  { label: "Personnel", path: "/office/personnel", description: "Wang Corp team", group: "Management", managementOnly: true },
  { label: "Account Approvals", path: "/office/approvals", description: "Registration review", group: "Management", managementOnly: true },
  { label: "Finance", path: "/office/finance", description: "Controlled finance records", group: "Management", managementOnly: true },
  { label: "Archive / History", path: "/office/archive", description: "Completed record history", group: "Management", managementOnly: true },
  { label: "Data Governance", path: "/office/data-governance", description: "Retention and exports", group: "Management", managementOnly: true },
  { label: "Storage / Cloud", path: "/office/storage", description: "Storage readiness", group: "Management", managementOnly: true },
  { label: "Notifications", path: "/office/notifications", description: "Items awaiting attention", group: "Management", managementOnly: true },
  { label: "Settings", path: "/office/settings", description: "Language, theme, and account", group: "Workspace" }
];
