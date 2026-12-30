"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Compass,
  ExternalLink,
  Layers,
  Microscope,
  Sparkles,
  Target,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { OnboardingJourneyModal } from "@/components/journey/onboarding-journey-modal";

interface ContestDnaResponse {
  has_dna: boolean;
  id?: string;
  dna_version?: number;
  status?: string;
  confidence_score?: number;
  structured_notice?: Record<string, any>;
  position_profile?: Record<string, any>;
  board_xray?: {
    board_name?: string;
    has_sufficient_evidence?: boolean;
    notice?: string;
    sample_size?: number;
    historical_period?: string;
    patterns_observed?: Array<{ type: string; title: string; evidence: string }>;
    discipline_distribution?: Array<{ discipline: string; questions_count: number; share_percent: number }>;
    disclaimer?: string;
  };
  curated_materials?: Array<{
    discipline: string;
    title: string;
    source: string;
    url: string;
    category: string;
    material_type: string;
  }>;
  coverage_map?: Array<{
    discipline: string;
    topics_count: number;
    materials_count: number;
    board_questions_count: number;
    coverage_percent: number;
    gaps: string[];
  }>;
  priority_matrix?: Array<{
    discipline: string;
    priority_level: string;
    weight: number;
    topics_count: number;
    rationale: string;
  }>;
  rectifications?: Array<{
    id: string;
    summary: string;
    detected_at: string;
  }>;
}

export function ContestDnaPanel({ onContextUpdated }: { onContextUpdated?: () => void }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [dna, setDna] = useState<ContestDnaResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"prioridades" | "raio-x" | "materiais" | "cobertura">("prioridades");

  const loadJourneyAndDna = useCallback(async () => {
    try {
      const [st, dnaRes] = await Promise.all([
        fetchApi<{ should_show_modal?: boolean }>("/journey/state"),
        fetchApi<ContestDnaResponse>("/journey/dna/current"),
      ]);
      if (st?.should_show_modal) {
        setModalOpen(true);
      }
      setDna(dnaRes);
    } catch {
      // silencioso
    }
  }, []);

  useEffect(() => {
    loadJourneyAndDna();
  }, [loadJourneyAndDna]);

  const topPriority = dna?.priority_matrix?.[0];

  return (
    <>
      <div className="card bg-white border border-[#082446]/12 rounded-4 p-4 shadow-sm mb-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
          <div>
            <div className="small text-[#EA731A] fw-bold text-uppercase d-inline-flex align-items-center gap-1">
              <Compass className="w-4 h-4" />
              <span>Central Inteligente do Concurso</span>
            </div>
            <h2 className="h5 fw-extrabold text-navy mb-0">
              {dna?.has_dna
                ? `${dna.structured_notice?.exam_title || "Seu Concurso"} — ${dna.position_profile?.title || ""}`
                : "Organize sua preparação automaticamente"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn btn-sm btn-primary text-white fw-extrabold d-inline-flex align-items-center gap-1"
          >
            <Sparkles className="w-4 h-4" />
            <span>{dna?.has_dna ? "Trocar ou Enviar Novo Edital" : "Vamos preparar sua aprovação?"}</span>
          </button>
        </div>

        {/* Alerta de retificação caso exista */}
        {dna?.rectifications && dna.rectifications.length > 0 && (
          <div className="alert alert-warning py-2 px-3 small d-flex align-items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>
              <strong>Seu edital foi atualizado.</strong> {dna.rectifications[0].summary}
            </span>
          </div>
        )}

        {!dna?.has_dna ? (
          <div className="p-3 rounded-3 bg-cream border small text-secondary">
            Envie o PDF do seu edital, cole o link oficial ou selecione um concurso disponível. A MOY identifica seu cargo, organiza todas as disciplinas e prepara seu plano, questões, simulados e materiais em um só lugar.
          </div>
        ) : (
          <>
            {/* Destaque principal: O que estudar agora? */}
            {topPriority && (
              <div className="p-3 rounded-3 bg-navy text-cream border border-[#082446]/12 mb-3 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div>
                  <div className="small text-[#EA731A] fw-bold text-uppercase mb-1 d-inline-flex align-items-center gap-1">
                    <Target className="w-4 h-4" />
                    <span>O que estudar agora?</span>
                  </div>
                  <div className="fw-extrabold">{topPriority.discipline}</div>
                  <div className="small opacity-80">{topPriority.rationale}</div>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <Link href="/cronograma" className="btn btn-sm btn-primary text-white fw-bold">
                    Abrir Plano de Estudos
                  </Link>
                  <Link href="/questoes" className="btn btn-sm btn-outline-light fw-semibold">
                    Praticar Questões
                  </Link>
                </div>
              </div>
            )}

            {/* Abas progressivas (sem sobrecarga visual) */}
            <div className="d-flex flex-wrap gap-2 mb-3">
              {[
                { id: "prioridades", label: "Prioridades do Edital", icon: Target },
                { id: "raio-x", label: "Raio-X da Banca", icon: Microscope },
                { id: "materiais", label: "Materiais Curados", icon: BookOpen },
                { id: "cobertura", label: "Cobertura do Edital", icon: Layers },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as any)}
                    className={`btn btn-sm d-inline-flex align-items-center gap-1 fw-semibold ${
                      active ? "btn-navy text-cream" : "btn-outline-secondary"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === "prioridades" && (
              <div className="row g-2">
                {(dna.priority_matrix || []).slice(0, 8).map((p) => (
                  <div className="col-12 col-md-6" key={p.discipline}>
                    <div className="p-3 rounded-3 bg-cream border h-100 small">
                      <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                        <span className="fw-bold text-navy">{p.discipline}</span>
                        <span
                          className={`badge rounded-pill ${
                            p.priority_level === "Muito alta"
                              ? "bg-danger"
                              : p.priority_level === "Alta"
                              ? "bg-warning text-dark"
                              : "bg-secondary"
                          }`}
                        >
                          {p.priority_level}
                        </span>
                      </div>
                      <div className="text-secondary" style={{ fontSize: "0.78rem" }}>
                        {p.rationale}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "raio-x" && (
              <div className="p-3 rounded-3 bg-cream border small">
                <div className="fw-bold text-navy mb-2">
                  Raio-X da Banca — {dna.board_xray?.board_name || "Banca do Edital"}
                </div>
                {!dna.board_xray?.has_sufficient_evidence ? (
                  <div className="text-secondary">
                    {dna.board_xray?.notice ||
                      "Não encontramos evidências históricas suficientes para identificar um padrão confiável."}
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    <div className="text-secondary">
                      Base analisada: <strong>{dna.board_xray.sample_size} questões</strong> exclusivamente desta banca ({dna.board_xray.historical_period}).
                    </div>
                    {(dna.board_xray.patterns_observed || []).map((pat, i) => (
                      <div key={i} className="p-2 rounded bg-white border">
                        <span className="badge bg-[#EA731A]/12 text-[#EA731A] me-2">Padrão observado</span>
                        <strong className="text-navy">{pat.title}:</strong>{" "}
                        <span className="text-secondary">{pat.evidence}</span>
                      </div>
                    ))}
                    {dna.board_xray.disclaimer && (
                      <div className="text-secondary fst-italic" style={{ fontSize: "0.75rem" }}>
                        {dna.board_xray.disclaimer}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === "materiais" && (
              <div className="d-flex flex-column gap-2 small">
                {(dna.curated_materials || []).length === 0 ? (
                  <div className="text-secondary">
                    Materiais públicos verificados ainda estão sendo selecionados para este cargo.
                  </div>
                ) : (
                  (dna.curated_materials || []).map((m, idx) => (
                    <a
                      key={idx}
                      href={m.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 rounded-3 bg-cream border text-decoration-none d-flex justify-content-between align-items-center gap-2"
                    >
                      <div>
                        <div className="fw-bold text-navy">{m.title}</div>
                        <div className="text-secondary" style={{ fontSize: "0.76rem" }}>
                          {m.discipline} • {m.source} • {m.material_type}
                        </div>
                      </div>
                      <span className="badge bg-navy text-[#EA731A] d-inline-flex align-items-center gap-1 flex-shrink-0">
                        <span>{m.category}</span>
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </a>
                  ))
                )}
              </div>
            )}

            {activeTab === "cobertura" && (
              <div className="d-flex flex-column gap-2 small">
                {(dna.coverage_map || []).map((c) => (
                  <div key={c.discipline} className="p-3 rounded-3 bg-cream border">
                    <div className="d-flex justify-content-between fw-bold text-navy mb-1">
                      <span>{c.discipline}</span>
                      <span>{c.coverage_percent}% coberto</span>
                    </div>
                    <div className="progress bg-white mb-2" style={{ height: "7px" }}>
                      <div className="progress-bar bg-emerald" style={{ width: `${c.coverage_percent}%` }} />
                    </div>
                    <div className="text-secondary" style={{ fontSize: "0.75rem" }}>
                      {c.topics_count} tópico(s) • {c.materials_count} material(is) • {c.board_questions_count} questão(ões) da banca
                    </div>
                    {c.gaps.length > 0 && (
                      <div className="text-warning-emphasis mt-1" style={{ fontSize: "0.74rem" }}>
                        Lacuna: {c.gaps[0]}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <OnboardingJourneyModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCompleted={() => {
          loadJourneyAndDna();
          onContextUpdated?.();
        }}
      />
    </>
  );
}
