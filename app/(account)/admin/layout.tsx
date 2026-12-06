import type { Metadata } from "next";
import "./admin.css";
import { AdminShell } from "./_ui/AdminShell";

export const metadata: Metadata = { title: "Admin · Divy Darshan", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
