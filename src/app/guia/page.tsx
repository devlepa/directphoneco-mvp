import type { Metadata } from "next";
import { Suspense } from "react";
import { AdvisorForm } from "@/components/advisor/advisor-form";

export const metadata: Metadata = {
  title: "Guía de decisión",
  description:
    "Responde unas preguntas para comparar compra, usado certificado, reparación y retoma.",
};

export default function GuidePage() {
  return (
    <main className="hero-grid flex-1">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-5xl px-5 py-16 sm:px-8">
            <div className="h-[36rem] animate-pulse rounded-[2rem] bg-white/70" />
          </div>
        }
      >
        <AdvisorForm />
      </Suspense>
    </main>
  );
}
