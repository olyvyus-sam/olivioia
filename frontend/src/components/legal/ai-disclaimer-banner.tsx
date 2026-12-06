"use client";

import { Info } from "lucide-react";

export function AiDisclaimerBanner() {
  return (
    <div
      className="rounded-3 px-3 py-2 small d-flex align-items-start gap-2 mb-3"
      style={{
        backgroundColor: "rgba(20, 43, 69, 0.04)",
        border: "1px solid rgba(20, 43, 69, 0.1)",
        color: "#4B5563",
        fontSize: "0.8rem",
      }}
    >
      <Info size={15} className="text-forest flex-shrink-0 mt-1" />
      <span>
        Evite compartilhar senhas, informações bancárias ou dados pessoais confidenciais. As respostas geradas por inteligência artificial podem apresentar imprecisões — consulte sempre as fontes oficiais do seu concurso.
      </span>
    </div>
  );
}
