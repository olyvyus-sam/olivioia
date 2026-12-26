import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = {
  title: "Console Gerencial",
  robots: { index: false, follow: false },
};

export default function GestaoLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
