import type { Metadata } from "next";
import { PilotLauncher } from "@/components/pilot/pilot-launcher";

export const metadata: Metadata = {
  title: "Piloto académico",
  description:
    "Acceso local a los nueve recorridos no identificables del piloto académico de DirectPhone Co.",
};

export default function PilotPage() {
  return (
    <main className="hero-grid flex-1">
      <PilotLauncher />
    </main>
  );
}
