import type { Metadata } from "next";
import { MoyDocumentalExperience } from "@/components/moy/lab/documental/moy-documental-experience";

export const metadata: Metadata = {
  title: "MOY 06-C.6 — Experiência Documental Inteligente (Laboratório)",
  description:
    "Protótipo isolado da Etapa 06-C.6: escolha de cargo, conteúdo programático com abertura de fonte documental, anexo obrigatório ausente e retificação ilustrativa.",
  robots: { index: false, follow: false },
};

export default function MoyDocumentalExperiencePage() {
  return <MoyDocumentalExperience />;
}
