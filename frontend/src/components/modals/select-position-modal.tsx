"use client";

import React, { useState, useEffect } from "react";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  GraduationCap,
  Loader2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useStudyContext, PositionItem } from "@/contexts/study-context";

export function SelectPositionModal() {
  const {
    selectorModal,
    closeSelectorModal,
    selectExamAndPosition,
    openSelectorModal,
    activeContext,
  } = useStudyContext();

  const [selectedPositionId, setSelectedPositionId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Inicializa a seleção com o cargo já ativo ou o primeiro disponível
  useEffect(() => {
    if (selectorModal.isOpen && selectorModal.positions.length > 0) {
      const activeId = activeContext?.position?.id;
      const foundActive = selectorModal.positions.find((p) => p.id === activeId);
      if (foundActive) {
        setSelectedPositionId(foundActive.id);
      } else {
        setSelectedPositionId(selectorModal.positions[0].id);
      }
    }
  }, [selectorModal.isOpen, selectorModal.positions, activeContext]);

  if (!selectorModal.isOpen) return null;

  const selectedPosition = selectorModal.positions.find(
    (p) => p.id === selectedPositionId
  );

  const handleConfirm = async () => {
    if (!selectorModal.examId) {
      setErrorMsg("ID do edital não identificado.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await selectExamAndPosition(selectorModal.examId, selectedPositionId || undefined);
      closeSelectorModal();
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao salvar cargo selecionado.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal fade show d-block"
      style={{ backgroundColor: "rgba(10, 25, 47, 0.75)", zIndex: 1090 }}
      tabIndex={-1}
      role="dialog"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg" role="document">
        <div className="modal-content bg-cream border-2 border-gold rounded-4 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="modal-header bg-navy text-cream border-bottom border-gold py-3 px-4 d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center gap-2">
              <div
                className="rounded-3 bg-forest border border-gold d-flex align-items-center justify-content-center text-gold shadow-sm"
                style={{ width: "36px", height: "36px" }}
              >
                <GraduationCap className="w-5 h-5 text-gold" />
              </div>
              <div>
                <h5 className="modal-title fw-extrabold text-cream mb-0 lh-1 fs-6">
                  Personalização de Preparação por Cargo
                </h5>
                <span className="text-gold-light" style={{ fontSize: "11px" }}>
                  Edital oficial verificado pela MOY
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-link text-cream p-1"
              onClick={closeSelectorModal}
              disabled={submitting}
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="modal-body p-4 text-charcoal">
            {/* Status documental: o edital, as opções e o programa têm estados distintos. */}
            <div className={`alert ${selectorModal.loading ? "alert-info border border-info" : selectorModal.sourceUnavailable || selectorModal.positions.length === 0 ? "alert-warning border border-gold" : "alert-success bg-emerald bg-opacity-10 border border-emerald"} rounded-3 p-3 mb-4 d-flex align-items-start gap-3`}>
              {selectorModal.loading ? (
                <Loader2 className="w-5 h-5 text-navy shrink-0 mt-0.5 animate-spin" />
              ) : selectorModal.sourceUnavailable || selectorModal.positions.length === 0 ? (
                <AlertCircle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald shrink-0 mt-0.5" />
              )}
              <div>
                <div className="fw-bold text-navy small mb-1">
                  {selectorModal.loading
                    ? "Buscando cargos e áreas na fonte oficial"
                    : selectorModal.sourceUnavailable
                      ? "A fonte oficial está indisponível"
                      : selectorModal.positions.length > 0
                        ? `${selectorModal.positions.length} opções disponíveis para seleção`
                        : "Edital localizado; opções aguardam confirmação"}
                </div>
                <div className="text-charcoal small lh-sm">
                  {selectorModal.initialMessage ||
                    (selectorModal.loading
                      ? "Estamos consultando as publicações oficiais vinculadas ao concurso."
                      : selectorModal.sourceUnavailable
                        ? "Não foi possível confirmar as opções agora. Tente consultar novamente; não vamos presumir cargos ou vagas."
                        : selectorModal.positions.length > 0
                          ? "Selecione seu cargo e sua área. O programa é validado separadamente antes de liberar a preparação contextualizada."
                          : "Ainda não encontramos opções elegíveis confirmadas. Envie o link ou documento oficial complementar para continuar a análise.")}
                </div>
                {selectorModal.examTitle && (
                  <div className="mt-2 pt-2 border-top border-emerald border-opacity-25 small fw-bold text-navy">
                    📖 Concurso: <span className="text-forest">{selectorModal.examTitle}</span>
                  </div>
                )}
                {selectorModal.sourceUnavailable && selectorModal.examId && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-navy mt-2"
                    onClick={() => void openSelectorModal(selectorModal.examId, selectorModal.examTitle)}
                    disabled={selectorModal.loading}
                  >
                    Tentar novamente
                  </button>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="alert alert-danger py-2 px-3 small rounded-3 mb-3 d-flex align-items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {selectorModal.loading ? (
              <div className="py-5 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-navy mx-auto mb-2" />
                <p className="small text-secondary mb-0">
                  Buscando cargos e áreas na fonte oficial
                </p>
              </div>
            ) : selectorModal.positions.length === 0 ? (
              <div className="alert alert-warning border border-gold rounded-3 p-3 small text-center my-3">
                <AlertCircle className="w-6 h-6 text-warning mx-auto mb-2" />
                <div className="fw-bold text-navy mb-1">
                  Nenhum cargo específico identificado automaticamente
                </div>
                <p className="text-secondary mb-0">
                  A publicação oficial ainda não confirmou opções de cargo e área selecionáveis. Não estamos tratando isso como ausência definitiva no edital.
                </p>
              </div>
            ) : (
              <div>
                {/* Dropdown de Seleção de Cargo */}
                <div className="mb-4">
                  <label className="form-label fw-bold text-navy small d-flex align-items-center gap-1 mb-2">
                    <Briefcase className="w-4 h-4 text-forest" />
                    Selecione seu cargo e sua área:
                  </label>
                  <div className="position-relative">
                    <select
                      className="form-select form-select-lg bg-white border-2 border-gold rounded-3 text-navy fw-semibold py-2.5 px-3 fs-6 shadow-sm"
                      value={selectedPositionId}
                      onChange={(e) => setSelectedPositionId(e.target.value)}
                      disabled={submitting}
                    >
                      <option value="" disabled>
                        [ Selecione seu cargo ▼ ]
                      </option>
                      {selectorModal.positions.map((pos) => (
                        <option key={pos.id} value={pos.id}>
                          {pos.title}
                          {pos.education_level ? ` — (${pos.education_level})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-text text-secondary" style={{ fontSize: "12px" }}>
                    Cargos extraídos fielmente do edital oficial cadastrado no sistema.
                  </div>
                </div>

                {/* Card de Detalhes do Cargo Selecionado */}
                {selectedPosition && (
                  <div className="card bg-white border border-forest border-opacity-30 rounded-3 p-3 shadow-sm mb-4">
                    <div className="d-flex align-items-center justify-content-between border-bottom pb-2 mb-2">
                      <span className="fw-extrabold text-navy small text-uppercase">
                        Informações do Cargo Escolhido
                      </span>
                      {selectedPosition.vacancies_direct !== undefined && (
                        <span className="badge bg-forest text-gold fw-bold px-2 py-1" style={{ fontSize: "11px" }}>
                          {selectedPosition.vacancy_status === "CR"
                            ? "Cadastro de reserva"
                            : selectedPosition.vacancy_status === "ZERO_VACANCIES"
                              ? "Sem vaga imediata"
                              : `${selectedPosition.vacancies_direct} ${selectedPosition.vacancies_direct === 1 ? "Vaga" : "Vagas"}${selectedPosition.vacancies_cr ? " + CR" : ""}`}
                        </span>
                      )}
                    </div>

                    <div className="row g-2 small">
                      {selectedPosition.workload && (
                        <div className="col-12 col-sm-6">
                          <span className="text-secondary d-block" style={{ fontSize: "11px" }}>Carga horária:</span>
                          <strong className="text-charcoal">{selectedPosition.workload}</strong>
                        </div>
                      )}
                      {selectedPosition.locality && (
                        <div className="col-12 col-sm-6">
                          <span className="text-secondary d-block" style={{ fontSize: "11px" }}>Unidade:</span>
                          <strong className="text-charcoal">{selectedPosition.locality}</strong>
                        </div>
                      )}
                      <div className="col-12 col-sm-6">
                        <span className="text-secondary d-block" style={{ fontSize: "11px" }}>
                          Escolaridade Exigida:
                        </span>
                        <strong className="text-charcoal d-flex align-items-center gap-1 mt-0.5">
                          <GraduationCap className="w-3.5 h-3.5 text-forest shrink-0" />
                          {selectedPosition.education_level || "Conforme edital"}
                        </strong>
                      </div>

                      <div className="col-12 col-sm-6">
                        <span className="text-secondary d-block" style={{ fontSize: "11px" }}>
                          Remuneração / Salário:
                        </span>
                        <strong className="text-emerald d-flex align-items-center gap-1 mt-0.5">
                          <DollarSign className="w-3.5 h-3.5 shrink-0" />
                          {selectedPosition.salary_raw || "Conforme edital"}
                        </strong>
                      </div>

                      {selectedPosition.requirements && (
                        <div className="col-12 mt-2 pt-2 border-top">
                          <span className="text-secondary d-block mb-1" style={{ fontSize: "11px" }}>
                            Requisitos e Atribuições:
                          </span>
                          <p className="text-charcoal mb-0" style={{ fontSize: "12px", lineHeight: "1.4" }}>
                            {selectedPosition.requirements}
                          </p>
                        </div>
                      )}
                      {selectedPosition.syllabus_pending && (
                        <div className="col-12 mt-2 alert alert-warning py-2 px-3 mb-0 small">
                          Cargo e área identificados. O conteúdo programático ainda está pendente de validação; salvar a seleção não libera plano nem geração contextualizada.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="modal-footer bg-white border-top border-forest border-opacity-20 py-3 px-4 d-flex align-items-center justify-content-between">
            <button
              type="button"
              className="btn btn-outline-secondary px-4 py-2 rounded-3 small fw-semibold"
              onClick={closeSelectorModal}
              disabled={submitting}
            >
              Cancelar
            </button>

            <button
              type="button"
              className="btn btn-navy text-gold fw-extrabold px-4 py-2 rounded-3 shadow-sm d-flex align-items-center gap-2"
              onClick={handleConfirm}
              disabled={submitting || !selectedPositionId || selectorModal.positions.length === 0}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-gold" />
                  Personalizando Plataforma...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-gold" />
                  Confirmar e Personalizar Minha Preparação
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
