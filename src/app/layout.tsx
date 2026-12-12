import type { Metadata } from "next";
import { Suspense } from "react";
import { PageViewTracker } from "@/components/analytics/page-view-tracker";
import { FloatingAiAssistant } from "@/components/assistant/floating-ai-assistant";
import { FloatingWhatsAppButton } from "@/components/ui/floating-whatsapp-button";
import { SiteFooter } from "@/components/ui/site-footer";
import { SiteHeader } from "@/components/ui/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "DirectPhone Co",
    template: "%s | DirectPhone Co",
  },
  description:
    "Compara compra nueva, compra usada, reparación y retoma con reglas explicables y precios trazables o pendientes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full scroll-smooth">
      <body className="flex min-h-full flex-col antialiased">
        <SiteHeader />
        <div className="flex flex-1 flex-col">{children}</div>
        <SiteFooter />
        <FloatingAiAssistant />
        <FloatingWhatsAppButton />
        <Suspense fallback={null}>
          <PageViewTracker />
        </Suspense>
      </body>
    </html>
  );
}
