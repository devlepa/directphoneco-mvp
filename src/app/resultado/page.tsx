import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultView } from "@/components/comparison/result-view";

export const metadata: Metadata = {
  title: "Tu recomendación",
  description:
    "Consulta la recomendación, sus razones, costos estimados y alternativas.",
};

export default function ResultPage() {
  return (
    <main className="hero-grid flex-1">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
            <div className="h-[38rem] animate-pulse rounded-[2rem] bg-white/70" />
          </div>
        }
      >
        <ResultView />
      </Suspense>
    </main>
  );
}
