"use client";

import { Headset } from "lucide-react";
import type { SupportIntegrationConfig } from "@/lib/contact";

interface TechnicalSupportTriggerProps {
  /**
   * Configuração preparada para futura integração com chat, central de ajuda
   * ou abertura de chamados. Por padrão permanece em modo "coming_soon".
   */
  config?: SupportIntegrationConfig;
}

const DEFAULT_CONFIG: SupportIntegrationConfig = {
  mode: "chat",
  label: "Suporte Técnico",
  badgeText: "WhatsApp",
  href: "https://wa.me/541168888202?text=Ol%C3%A1!%20Preciso%20de%20suporte%20t%C3%A9cnico%20no%20Ol%C3%ADvio%20AI.",
  ariaDescription: "Atendimento de suporte técnico via WhatsApp (+54 11 6888-8202)",
};

export function TechnicalSupportTrigger({
  config = DEFAULT_CONFIG,
}: TechnicalSupportTriggerProps) {
  const label = config.label ?? DEFAULT_CONFIG.label;
  const badgeText = config.badgeText ?? DEFAULT_CONFIG.badgeText;

  // Link externo ativo (WhatsApp / Central de Ajuda)
  if (config.mode !== "coming_soon" && config.href) {
    return (
      <a
        href={config.href}
        target="_blank"
        rel="noopener noreferrer"
        title={config.ariaDescription ?? DEFAULT_CONFIG.ariaDescription}
        aria-label={config.ariaDescription ?? label}
        className="landing-footer-link d-inline-flex align-items-center flex-wrap gap-2 text-decoration-none font-sans"
      >
        <Headset
          size={16}
          strokeWidth={1.8}
          className="text-gold flex-shrink-0"
          aria-hidden="true"
        />
        <span>{label}</span>
        {badgeText && (
          <span
            className="rounded-pill px-2 py-0.5 fw-semibold"
            style={{
              fontSize: "0.68rem",
              lineHeight: 1.3,
              letterSpacing: "0.02em",
              color: "#D6B46A",
              backgroundColor: "rgba(214, 180, 106, 0.14)",
              border: "1px solid rgba(214, 180, 106, 0.38)",
            }}
          >
            {badgeText}
          </span>
        )}
      </a>
    );
  }

  // Modo futuro: gatilho interativo (Widget de Chat / Modal de Chamados)
  if (config.mode !== "coming_soon" && config.onOpen) {
    return (
      <button
        type="button"
        onClick={config.onOpen}
        className="btn btn-link p-0 border-0 d-inline-flex align-items-center gap-2 text-cream opacity-75 text-decoration-none font-sans small"
      >
        <Headset
          size={16}
          strokeWidth={1.8}
          className="text-gold flex-shrink-0"
          aria-hidden="true"
        />
        <span>{label}</span>
      </button>
    );
  }

  // Modo atual: visualmente disponível, sem redirecionar para páginas inexistentes
  return (
    <span
      className="d-inline-flex align-items-center flex-wrap gap-2 text-cream font-sans"
      style={{ opacity: 0.78, cursor: "default" }}
      aria-disabled="true"
      title={config.ariaDescription ?? DEFAULT_CONFIG.ariaDescription}
    >
      <Headset
        size={16}
        strokeWidth={1.8}
        className="text-gold flex-shrink-0"
        aria-hidden="true"
      />
      <span>{label}</span>
      <span
        className="rounded-pill px-2 py-0.5 fw-semibold"
        style={{
          fontSize: "0.68rem",
          lineHeight: 1.3,
          letterSpacing: "0.02em",
          color: "#D6B46A",
          backgroundColor: "rgba(214, 180, 106, 0.14)",
          border: "1px solid rgba(214, 180, 106, 0.38)",
        }}
      >
        {badgeText}
      </span>
    </span>
  );
}
