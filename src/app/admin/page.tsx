import type { Metadata } from "next";
import { AdminPilotDashboard } from "@/components/admin/admin-pilot-dashboard";

export const metadata: Metadata = {
  title: "Resultados del piloto",
  description:
    "Consulta protegida de resultados, conversión, integridad y exportaciones del MVP.",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <main className="hero-grid flex-1">
      <AdminPilotDashboard />
    </main>
  );
}
