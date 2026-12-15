import type { AppRole } from "@/lib/auth/constants";

export type PortalNavIcon =
  | "compass"
  | "calendar"
  | "file-text"
  | "pill"
  | "stethoscope"
  | "users"
  | "clipboard-list"
  | "upload"
  | "building"
  | "history"
  | "shield-check"
  | "check-circle"
  | "layout-dashboard"
  | "bed-double";

export interface PortalNavItem {
  label: string;
  href: string;
  icon: PortalNavIcon;
  description: string;
}

export const PORTAL_NAV_BY_ROLE: Record<AppRole, readonly PortalNavItem[]> = {
  PATIENT: [
    {
      label: "Discover Hospitals",
      href: "/patient",
      icon: "compass",
      description: "Search connected hospitals within 30 km",
    },
    {
      label: "My Appointments",
      href: "/patient/appointments",
      icon: "calendar",
      description: "Track doctor & bed booking status and tokens",
    },
    {
      label: "Medical Reports",
      href: "/patient/records",
      icon: "file-text",
      description: "View medical reports written by your doctors",
    },
    {
      label: "Prescriptions",
      href: "/patient/prescriptions",
      icon: "pill",
      description: "Doctor prescriptions & pharmacy dispense status",
    },
  ],
  DOCTOR: [
    {
      label: "Appointments",
      href: "/doctor",
      icon: "stethoscope",
      description: "Confirmed patient consultations assigned to you",
    },
    {
      label: "My Patients",
      href: "/doctor/patients",
      icon: "users",
      description: "Full clinical history, reports, and past visits",
    },
    {
      label: "Medical Reports",
      href: "/doctor/reports",
      icon: "file-text",
      description: "Write clinical reports synced directly to patients",
    },
    {
      label: "Prescriptions",
      href: "/doctor/prescriptions",
      icon: "pill",
      description: "Issue structured medicine lists to Pharmacy",
    },
  ],
  RECEPTIONIST: [
    {
      label: "Appointment Queue",
      href: "/receptionist",
      icon: "clipboard-list",
      description: "Accept, reject, cancel & update hospital bookings",
    },
    {
      label: "Patients",
      href: "/receptionist/patients",
      icon: "users",
      description: "Hospital patient directory and past visit history",
    },
    {
      label: "Upload Records",
      href: "/receptionist/prescriptions",
      icon: "upload",
      description: "Upload scanned prescriptions and lab reports",
    },
    {
      label: "Bed Pricing",
      href: "/receptionist/beds",
      icon: "bed-double",
      description: "Update per-day bed prices and live availability",
    },
    {
      label: "Hospital & Codes",
      href: "/receptionist/hospital",
      icon: "building",
      description: "Connected hospital address, beds & staff invite codes",
    },
  ],
  PHARMACY: [
    {
      label: "Medicine Queue",
      href: "/pharmacy",
      icon: "pill",
      description: "Pending prescriptions sent by hospital doctors",
    },
    {
      label: "Dispense History",
      href: "/pharmacy/history",
      icon: "history",
      description: "Audited log of fulfilled medicine orders",
    },
  ],
  REVIEWER: [
    {
      label: "Pending Reviews",
      href: "/reviewer",
      icon: "shield-check",
      description: "Inspect hospital license photos and approve or reject",
    },
    {
      label: "Approved Hospitals",
      href: "/reviewer/approved",
      icon: "check-circle",
      description: "Connected hospitals & generated staff invite codes",
    },
  ],
  ADMIN: [
    {
      label: "System Overview",
      href: "/admin",
      icon: "layout-dashboard",
      description: "Platform metrics, role counts & security audit trail",
    },
    {
      label: "Hospital Reviews",
      href: "/admin/reviews",
      icon: "shield-check",
      description: "Verify pending hospital applications & license documents",
    },
  ],
};
