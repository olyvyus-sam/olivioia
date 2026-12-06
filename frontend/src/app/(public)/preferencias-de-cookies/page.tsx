import type { Metadata } from "next";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { CookiePreferencesCenter } from "@/components/legal/cookie-preferences-center";

export const metadata: Metadata = {
  title: "Preferências de Cookies",
  description:
    "Gerencie suas preferências de cookies essenciais, de funcionalidade, análise e publicidade na plataforma Olívio AI.",
  alternates: { canonical: "https://olivio.com.br/preferencias-de-cookies" },
  robots: { index: true, follow: true },
};

export default function PreferenciasDeCookiesPage() {
  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal">
      <PublicHeader />
      <section className="bg-navy text-cream py-5" style={{ borderBottom: "3px solid #D6B46A" }}>
        <div className="container py-2">
          <div className="olivio-kicker text-gold mb-2">Transparência • LGPD</div>
          <h1 className="h2 fw-bold text-cream mb-2">Central de Preferências de Cookies</h1>
          <p className="mb-0 small" style={{ color: "rgba(244, 241, 232, 0.84)", maxWidth: "680px" }}>
            Controle quais categorias de cookies podem ser utilizadas durante sua navegação no Olívio AI. Você pode alterar ou revogar suas escolhas a qualquer momento.
          </p>
        </div>
      </section>
      <main className="flex-grow-1 py-5">
        <div className="container">
          <CookiePreferencesCenter />
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
