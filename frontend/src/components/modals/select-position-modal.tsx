"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  X,
} from "lucide-react";
import { useStudyContext } from "@/contexts/study-context";

type EnrichedPosition = {
  id: string;
  title: string;
  role_title?: string;
  area?: string | null;
  locality?: string | null;
  workload?: string | null;
  vacancy_status?: string | null;
  vacancies_direct?: number;
  vacancies_cr?: boolean;
  education_level?: string;
  requirements?: string;
  salary_raw?: string;
  source_url?: string | null;
  syllabus_pending?: boolean;
};

function formatOptionMeta(pos: EnrichedPosition): string {
  const parts: string[] = [];
  if (pos.workload) parts.push(pos.workload);
  if ((pos.vacancies_direct || 0) > 0) {
    parts.push(`${pos.vacancies_direct} ${pos.vacancies_direct === 1 ? "vaga" : "vagas"}`);
  } else if (pos.vacancies_cr) {
    parts.push("Cadastro de reserva");
  } else if (pos.vacancy_status === "ZERO_VACANCIES") {
    parts.push("0 vagas");
  }
  return parts.length > 0 ? ` (${parts.join(" • ")})` : "";
}

export function SelectPositionModal() {
  const {
    selectorModal,
    openSelectorModal,
    closeSelectorModal,
    selectExamAndPosition,
    activeContext,
  } = useStudyContext();

  const [selectedPositionId, setSelectedPositionId] = useState<string>("");
  const [positionFilter, setPositionFilter] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (selectorModal.isOpen && selectorModal.positions.length > 0) {
      const activeId = activeContext?.position?.id;
      const foundActive = selectorModal.positions.find((p) => p.id === activeId);
      setSelectedPositionId(foundActive ? foundActive.id : selectorModal.positions[0].id);
    }
  }, [selectorModal.isOpen, selectorModal.positions, activeContext]);

  useEffect(() => {
    if (!selectorModal.isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) closeSelectorModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectorModal.isOpen, submitting, closeSelectorModal]);

  if (!selectorModal.isOpen) return null;

  const positions = selectorModal.positions as EnrichedPosition[];
  const normalizedFilter = positionFilter.trim().toLowerCase();
  const filteredPositions = normalizedFilter
    ? positions.filter((p) =>
        `${p.title || ""} ${p.role_title || ""} ${p.area || ""} ${p.locality || ""}`
          .toLowerCase()
          .includes(normalizedFilter)
      )
    : positions;
  const selectedPosition = positions.find((p) => p.id === selectedPositionId);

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
      setErrorMsg(err?.message || "Erro ao salvar cargo selecionado.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal fade show d-block"
      style={{ backgroundColor: "rgba(8, 36, 70, 0.72)", zIndex: 1090 }}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="moy-select-position-title"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg" role="document">
        <div
          className="modal-content rounded-4 overflow-hidden"
          style={{ backgroundColor: "#FFFFFF", border: "1px solid #CFD6E0", boxShadow: "0 20px 50px rgba(8,36,70,0.22)" }}
        >
          {/* Header */}
          <div
            className="modal-header py-3 px-4 d-flex align-items-center justify-content-between"
            style={{ backgroundColor: "#082446", color: "#FFFFFF", borderBottom: "3px solid #EA731A" }}
          >
            <div className="d-flex align-items-center gap-2.5">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                style={{ width: "36px", height: "36px", backgroundColor: "rgba(255,255,255,0.10)" }}
              >
                <GraduationCap className="w-5 h-5" style={{ color: "#EA731A" }} />
              </div>
              <div>
                <h5 id="moy-select-position-title" className="modal-title fw-bold mb-0 lh-1 fs-6 text-white">
                  Selecionar cargo e área
                </h5>
                <span style={{ fontSize: "11.5px", color: "rgba(244, 241, 232, 0.80)" }}>
                  Edital oficial verificado pela MOY
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={closeSelectorModal}
              disabled={submitting}
              aria-label="Fechar seleção de cargo"
              className="btn btn-sm p-1 border-0 text-white opacity-75"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="modal-body p-4" style={{ backgroundColor: "#F4F1E8" }}>
            <div
              className="rounded-3 p-3 mb-4 d-flex align-items-start gap-2.5"
              style={{
                backgroundColor: selectorModal.loading ? "#EEF4FA" : selectorModal.sourceUnavailable || positions.length === 0 ? "#FEF2E6" : "#FFFFFF",
                border: `1px solid ${selectorModal.loading ? "#BFC9D6" : selectorModal.sourceUnavailable || positions.length === 0 ? "#F5C69A" : "#E2DDD0"}`,
              }}
            >
              {selectorModal.loading ? (
                <Loader2 className="w-5 h-5 flex-shrink-0 mt-0.5 animate-spin" style={{ color: "#EA731A" }} />
              ) : selectorModal.sourceUnavailable || positions.length === 0 ? (
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "#EA731A" }} />
              ) : (
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "#1D4F38" }} />
              )}
              <div className="small">
                <div className="fw-bold mb-0.5" style={{ color: "#082446" }}>
                  {selectorModal.loading
                    ? "Buscando cargos e áreas na fonte oficial"
                    : selectorModal.sourceUnavailable
                      ? "A fonte oficial está indisponível"
                      : selectorModal.loadError
                        ? "Não foi possível carregar as opções"
                        : positions.length > 0
                          ? `${positions.length} opções comprovadas disponíveis`
                          : "Edital localizado; opções aguardam confirmação"}
                </div>
                <div style={{ color: "#4A5A6E", lineHeight: 1.45 }}>
                  {selectorModal.initialMessage ||
                    (selectorModal.loading
                      ? "Estamos consultando as publicações oficiais vinculadas ao concurso."
                      : selectorModal.sourceUnavailable
                        ? "Não foi possível confirmar as opções agora. Consulte os documentos do concurso; não vamos presumir cargos ou vagas."
                        : selectorModal.loadError
                          ? selectorModal.loadError
                          : positions.length > 0
                            ? "Selecione seu cargo e sua área. O programa é verificado separadamente antes de liberar a preparação contextualizada."
                            : "Ainda não foi possível confirmar opções elegíveis. Consulte os documentos vinculados ao concurso ou envie um link oficial complementar.")}
                </div>
                {selectorModal.examTitle && (
                  <div className="mt-2 pt-2 border-top fw-semibold" style={{ color: "#082446", borderColor: "#EEF1F5" }}>
                    Concurso: {selectorModal.examTitle}
                  </div>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="alert alert-danger d-flex align-items-center gap-2 py-2 px-3 small rounded-3 mb-3">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {selectorModal.loading ? (
              <div className="py-5 text-center">
                <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2" style={{ color: "#EA731A" }} />
                <p className="fw-semibold small mb-0" style={{ color: "#082446" }}>
                  Buscando cargos e áreas na fonte oficial...
                </p>
              </div>
            ) : selectorModal.loadError ? (
              <div
                className="rounded-3 p-4 text-center small"
                style={{ backgroundColor: "#FEF2E6", border: "1px solid #F5C69A", color: "#9A4306" }}
              >
                <AlertCircle className="w-6 h-6 mx-auto mb-2" />
                <p className="fw-bold mb-1">Não foi possível carregar as opções</p>
                <p className="mb-3" style={{ color: "#526277" }}>
                  {selectorModal.loadError}
                </p>
                <button
                  type="button"
                  onClick={() => openSelectorModal(selectorModal.examId, selectorModal.examTitle)}
                  className="btn btn-sm fw-bold rounded-3 px-4 py-2"
                  style={{ backgroundColor: "#EA731A", color: "#FFFFFF", border: "none" }}
                >
                  Tentar novamente
                </button>
              </div>
            ) : positions.length === 0 ? (
              <div
                className="rounded-3 p-4 text-center small"
                style={{ backgroundColor: "#FEF2E6", border: "1px solid #F5C69A", color: "#9A4306" }}
              >
                <AlertCircle className="w-6 h-6 mx-auto mb-2" />
                <p className="fw-bold mb-1">Nenhuma opção comprovada disponível para seleção</p>
                <p className="mb-3" style={{ color: "#526277" }}>
                  A busca automática ainda não encontrou registros de cargo e área vinculados a este edital.
                  Abra os documentos do concurso para acompanhar ou complementar o link oficial.
                </p>
                <Link
                  href="/concursos/disponiveis"
                  onClick={closeSelectorModal}
                  className="btn btn-sm fw-semibold d-inline-flex align-items-center gap-1.5 rounded-3 px-3 py-2"
                  style={{ backgroundColor: "#082446", color: "#FFFFFF" }}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Abrir documentos do concurso
                </Link>
              </div>
            ) : (
              <div>
                <div className="mb-3">
                  <label
                    htmlFor="moy-position-select"
                    className="form-label fw-bold small d-flex align-items-center gap-1.5 mb-2"
                    style={{ color: "#082446" }}
                  >
                    <Briefcase className="w-4 h-4" style={{ color: "#EA731A" }} />
                    Selecione seu cargo e sua área ({positions.length} opções verificadas)
                  </label>
                  <div className="mb-2">
                    <input
                      type="search"
                      aria-label="Filtrar cargo ou área"
                      className="form-control form-control-sm rounded-3 py-2 px-3"
                      style={{ backgroundColor: "#FFFFFF", color: "#082446", border: "1px solid #CFD6E0" }}
                      placeholder="Filtrar cargo, área ou unidade..."
                      value={positionFilter}
                      onChange={(e) => setPositionFilter(e.target.value)}
                      disabled={submitting}
                    />
                  </div>
                  {filteredPositions.length === 0 ? (
                    <div
                      className="rounded-3 p-3 text-center small"
                      style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2DDD0", color: "#4A5A6E" }}
                      data-testid="modal-filter-no-match"
                    >
                      <p className="fw-bold mb-1" style={{ color: "#082446" }}>
                        Nenhuma opção corresponde ao filtro &ldquo;{positionFilter.trim()}&rdquo;
                      </p>
                      <p className="mb-2">
                        O edital possui {positions.length} opções verificadas, mas nenhuma coincide com o termo buscado.
                      </p>
                      <button
                        type="button"
                        onClick={() => setPositionFilter("")}
                        className="btn btn-sm fw-semibold rounded-3 px-3"
                        style={{ backgroundColor: "#082446", color: "#FFFFFF" }}
                      >
                        Limpar filtro
                      </button>
                    </div>
                  ) : (
                    <select
                      id="moy-position-select"
                      className="form-select form-select-lg rounded-3 fw-semibold py-2.5 px-3"
                      style={{ backgroundColor: "#FFFFFF", color: "#082446", border: "1px solid #BFC9D6", fontSize: "14px" }}
                      value={selectedPositionId}
                      onChange={(e) => setSelectedPositionId(e.target.value)}
                      disabled={submitting}
                    >
                      <option value="" disabled>
                        Selecione seu cargo e sua área
                      </option>
                      {filteredPositions.map((pos) => (
                        <option key={pos.id} value={pos.id}>
                          {pos.title}
                          {formatOptionMeta(pos)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {selectedPosition && (
                  <div
                    className="rounded-3 p-3"
                    style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2DDD0" }}
                  >
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-2 mb-2 border-bottom" style={{ borderColor: "#EEF1F5" }}>
                      <span className="fw-bold small" style={{ color: "#082446" }}>
                        Detalhes do cargo selecionado
                      </span>
                      <span
                        className="badge rounded-pill px-2.5 py-1 fw-semibold"
                        style={{
                          backgroundColor: (selectedPosition.vacancies_direct || 0) > 0 ? "#EAF3EE" : "#EEF4FA",
                          color: (selectedPosition.vacancies_direct || 0) > 0 ? "#1D4F38" : "#082446",
                          fontSize: "11px",
                        }}
                      >
                        {(selectedPosition.vacancies_direct || 0) > 0
                          ? `${selectedPosition.vacancies_direct} ${selectedPosition.vacancies_direct === 1 ? "vaga aberta" : "vagas abertas"}`
                          : selectedPosition.vacancies_cr
                            ? "Cadastro de reserva"
                            : "0 vagas registradas"}
                      </span>
                    </div>

                    <div className="row g-2 small">
                      {selectedPosition.locality && (
                        <div className="col-12 col-sm-6">
                          <span className="d-block" style={{ fontSize: "11px", color: "#526277" }}>
                            Unidade / Departamento
                          </span>
                          <strong className="d-inline-flex align-items-center gap-1" style={{ color: "#082446" }}>
                            <MapPin className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "#082446" }} />
                            {selectedPosition.locality}
                          </strong>
                        </div>
                      )}
                      {selectedPosition.workload && (
                        <div className="col-12 col-sm-6">
                          <span className="d-block" style={{ fontSize: "11px", color: "#526277" }}>
                            Carga horária
                          </span>
                          <strong className="d-inline-flex align-items-center gap-1" style={{ color: "#082446" }}>
                            <Clock className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "#082446" }} />
                            {selectedPosition.workload}
                          </strong>
                        </div>
                      )}
                      {selectedPosition.salary_raw && selectedPosition.salary_raw !== "não informado" && (
                        <div className="col-12 col-sm-6">
                          <span className="d-block" style={{ fontSize: "11px", color: "#526277" }}>
                            Remuneração
                          </span>
                          <strong className="d-inline-flex align-items-center gap-1" style={{ color: "#1D4F38" }}>
                            <DollarSign className="w-3.5 h-3.5 flex-shrink-0" />
                            {selectedPosition.salary_raw}
                          </strong>
                        </div>
                      )}
                    </div>

                    {selectedPosition.syllabus_pending && (
                      <div
                        className="mt-3 rounded-3 p-2.5 d-flex align-items-start gap-2 small"
                        style={{ backgroundColor: "#FEF2E6", border: "1px solid #F5C69A", color: "#9A4306" }}
                      >
                        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>
                          Você pode salvar este cargo agora. A geração de plano, resumos e flashcards
                          permanecerá bloqueada até que o programa oficial desta área seja validado.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            className="modal-footer py-3 px-4 d-flex align-items-center justify-content-between"
            style={{ backgroundColor: "#FFFFFF", borderTop: "1px solid #E2E6EC" }}
          >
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
              className="btn fw-bold px-4 py-2 rounded-3 d-flex align-items-center gap-2"
              style={{
                backgroundColor: "#EA731A",
                color: "#FFFFFF",
                border: "none",
                opacity: submitting || !selectedPositionId || positions.length === 0 ? 0.6 : 1,
              }}
              onClick={handleConfirm}
              disabled={submitting || !selectedPositionId || positions.length === 0}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvando seleção...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmar cargo e área
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
