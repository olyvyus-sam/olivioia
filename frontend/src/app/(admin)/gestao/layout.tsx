import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = {
  title: "Console Gerencial | OLIVIO AI",
  robots: { index: false, follow: false },
};

export default function GestaoLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
