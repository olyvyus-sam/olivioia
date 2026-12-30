"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  CheckCircle2,
  ExternalLink,
  Layers,
  MessageSquarePlus,
  Plus,
  Scale,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useQuestionModal } from "@/contexts/question-modal-context";
import { normalizeQuestion } from "@/types/question-modal";
import { PlanLockBadge, useEntitlements } from "@/contexts/entitlements-context";
import { subscriberStyles } from "@/components/subscriber";

interface LegalNormSummary {
  id: string;
  slug: string;
  title: string;
  short_name: string;
  norm_number: string;
  category: string;
  sphere: string;
  year: number;
  official_url?: string;
  description?: string;
  total_articles: number;
  read_articles: number;
  notes_count: number;
  progress_pct: number;
}

interface LegalArticleItem {
  id: string;
  article_number: string;
  chapter_title?: string;
  text: string;
  exam_relevance: string;
  is_read: boolean;
  note: string;
}

interface LegalNormDetail extends LegalNormSummary {
  articles: LegalArticleItem[];
}

export default function LeiSecaPage() {
  const [norms, setNorms] = useState<LegalNormSummary[]>([]);
  const [selectedNorm, setSelectedNorm] = useState<LegalNormDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [loadingNorms, setLoadingNorms] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importing, setImporting] = useState(false);
  const { openQuestionModal, updateQuestionModal } = useQuestionModal();

  const handleArticleToQuestion = async (art: LegalArticleItem) => {
    const normShort = selectedNorm?.short_name || "Vade Mecum";
    const generateOne = async () => {
      const q = await fetchApi<any>(`/vade-mecum/articles/${art.id}/to-question`, { method: "POST" });
      return normalizeQuestion({
        ...q,
        discipline_name: selectedNorm?.category || q.discipline_name,
      });
    };
    openQuestionModal({
      title: `Questão do Vade Mecum • ${normShort} (${art.article_number})`,
      subtitle: art.chapter_title || selectedNorm?.category || "Vade Mecum Interativo",
      mode: "practice",
      questions: [],
      isLoading: true,
      loadingMessage: `Elaborando questão calibrada sobre o ${art.article_number} da ${normShort}...`,
      onGenerateAnother: generateOne,
    });
    try {
      const nq = await generateOne();
      updateQuestionModal({ questions: [nq], initialIndex: 0, isLoading: false });
    } catch {
      updateQuestionModal({ isLoading: false });
      showToast("Não foi possível gerar questão deste artigo agora.");
    }
  };
  const [importForm, setImportForm] = useState({
    title: "",
    short_name: "",
    norm_number: "",
    category: "Legislação Especial",
    sphere: "Federal",
    year: new Date().getFullYear(),
    official_url: "",
    raw_text: "",
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  };

  const handleImportNorm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importForm.title.trim() || !importForm.raw_text.trim()) return;
    setImporting(true);
    try {
      const res = await fetchApi<{ norm_id: string; articles_created: number; message: string }>(
        "/vade-mecum/norms/import",
        {
          method: "POST",
          body: JSON.stringify(importForm),
        }
      );
      showToast(res.message);
      setShowImportModal(false);
      setImportForm({
        title: "",
        short_name: "",
        norm_number: "",
        category: "Legislação Especial",
        sphere: "Federal",
        year: new Date().getFullYear(),
        official_url: "",
        raw_text: "",
      });
      await loadNorms("", "Todas");
      if (res.norm_id) {
        await loadNormDetail(res.norm_id);
      }
    } catch {
      showToast("Erro ao importar norma. Verifique os campos e tente novamente.");
    } finally {
      setImporting(false);
    }
  };

  const loadNorms = async (q = searchQuery, cat = category) => {
    setLoadingNorms(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (cat && cat !== "Todas") params.set("category", cat);
      const data = await fetchApi<LegalNormSummary[]>(`/vade-mecum/norms?${params.toString()}`);
      setNorms(data);
      if (!selectedNorm && data.length > 0) {
        loadNormDetail(data[0].id);
      }
    } catch (err) {
      console.error("Erro ao carregar normas:", err);
    } finally {
      setLoadingNorms(false);
    }
  };

  const loadNormDetail = async (normId: string) => {
    setLoadingDetail(true);
    try {
      const detail = await fetchApi<LegalNormDetail>(`/vade-mecum/norms/${normId}`);
      setSelectedNorm(detail);
      const drafts: Record<string, string> = {};
      detail.articles.forEach((a) => {
        drafts[a.id] = a.note || "";
      });
      setNoteDrafts(drafts);
    } catch (err) {
      console.error("Erro ao carregar norma:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    loadNorms("", "Todas");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleRead = async (article: LegalArticleItem) => {
    if (!selectedNorm) return;
    const nextRead = !article.is_read;
    try {
      await fetchApi(`/vade-mecum/articles/${article.id}/progress`, {
        method: "POST",
        body: JSON.stringify({ is_read: nextRead }),
      });
      const updatedArticles = selectedNorm.articles.map((a) =>
        a.id === article.id ? { ...a, is_read: nextRead } : a
      );
      const readCount = updatedArticles.filter((a) => a.is_read).length;
      const pct = updatedArticles.length > 0 ? Math.round((readCount / updatedArticles.length) * 1000) / 10 : 0;
      setSelectedNorm({
        ...selectedNorm,
        articles: updatedArticles,
        read_articles: readCount,
        progress_pct: pct,
      });
      setNorms((prev) =>
        prev.map((n) =>
          n.id === selectedNorm.id ? { ...n, read_articles: readCount, progress_pct: pct } : n
        )
      );
    } catch {
      showToast("Erro ao salvar progresso de leitura.");
    }
  };

  const handleSaveNote = async (articleId: string) => {
    if (!selectedNorm) return;
    const note = noteDrafts[articleId] || "";
    try {
      await fetchApi(`/vade-mecum/articles/${articleId}/progress`, {
        method: "POST",
        body: JSON.stringify({ note }),
      });
      setSelectedNorm({
        ...selectedNorm,
        articles: selectedNorm.articles.map((a) => (a.id === articleId ? { ...a, note } : a)),
      });
      setOpenNoteId(null);
      showToast("Anotação salva com sucesso!");
    } catch {
      showToast("Erro ao salvar anotação.");
    }
  };

  const { hasFeature, openUpgradeModal } = useEntitlements();
  const canToFlashcard = hasFeature("vade_mecum_to_flashcard");

  const handleToFlashcard = async (articleId: string) => {
    if (!canToFlashcard) {
      openUpgradeModal({ feature: "vade_mecum_to_flashcard" });
      return;
    }
    try {
      const res = await fetchApi<{ created: boolean; message: string }>(
        `/vade-mecum/articles/${articleId}/to-flashcard`,
        { method: "POST" }
      );
      showToast(res.message);
    } catch {
      showToast("Erro ao converter artigo em flashcard.");
    }
  };

  const categories = [
    "Todas",
    "Direito Constitucional",
    "Direito Administrativo",
    "Legislação Especial / TI",
    "Legislação Especial / Penal",
  ];

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full pb-10 d-flex flex-column gap-4`}>
      {/* Cabeçalho */}
      <div className="rounded-2xl bg-white text-[#082446] border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)]">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 px-3 py-1 mb-2">
              <Scale className="w-3.5 h-3.5" />
              <span>VADE MECUM INTERATIVO • LEGISLAÇÃO</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-[#082446] tracking-tight mb-1">
              Vade Mecum
            </h1>
            <p className="small text-[#082446]/68 mb-0">
              Leia os artigos mais cobrados em concursos, marque seu progresso, faça anotações e transforme qualquer artigo em flashcard com 1 clique.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadNorms(searchQuery, category);
            }}
            className="d-flex gap-2"
            style={{ minWidth: "min(280px, 100%)" }}
          >
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-navy-deep border-[#082446]/12 text-[#EA731A]">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar lei ou texto de artigo..."
                className="form-control bg-navy-deep text-cream border-[#082446]/12"
              />
            </div>
            <button type="submit" className="btn btn-sm btn-primary fw-bold px-3">
              Buscar
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="btn btn-sm btn-outline-light border-[#082446]/12 text-[#EA731A] fw-bold d-inline-flex align-items-center gap-1 flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Importar Lei</span>
            </button>
          </form>
        </div>

        {/* Filtros de categoria */}
        <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top border-secondary border-opacity-25">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                loadNorms(searchQuery, cat);
              }}
              className={`btn btn-sm rounded-pill px-3 fw-semibold ${
                category === cat
                  ? "btn-primary text-white"
                  : "btn-outline-light border-secondary text-[#082446]/68"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {toastMsg && (
        <div className="alert alert-success border border-success rounded-3 py-2 px-3 small fw-semibold d-flex align-items-center gap-2 mb-0 shadow-sm">
          <Sparkles className="w-4 h-4" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className="row g-4">
        {/* Lista de Normas */}
        <div className="col-12 col-lg-4">
          <div className="card bg-white border border-[#082446]/12 rounded-4 p-3 shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center justify-content-between">
              <span className="d-flex align-items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#EA731A]" />
                Normas Disponíveis
              </span>
              <span className="badge bg-navy text-[#EA731A] rounded-pill">{norms.length}</span>
            </h2>

            {loadingNorms ? (
              <div className="text-center py-4 small text-secondary">Carregando legislação...</div>
            ) : norms.length === 0 ? (
              <div className="text-center py-4 small text-secondary">
                Nenhuma norma encontrada para o filtro informado.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {norms.map((norm) => {
                  const active = selectedNorm?.id === norm.id;
                  return (
                    <button
                      key={norm.id}
                      type="button"
                      onClick={() => loadNormDetail(norm.id)}
                      className={`text-start p-3 rounded-3 border transition-all ${
                        active
                          ? "bg-navy text-cream border-[#082446]/12 shadow-sm"
                          : "bg-cream text-charcoal border-light hover:border-[#082446]/12"
                      }`}
                    >
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                        <span className={`fw-extrabold small ${active ? "text-[#EA731A]" : "text-navy"}`}>
                          {norm.short_name}
                        </span>
                        <span
                          className={`badge rounded-pill ${
                            active ? "bg-[#082446] text-emerald" : "bg-white text-secondary border"
                          }`}
                          style={{ fontSize: "10px" }}
                        >
                          {norm.read_articles}/{norm.total_articles} lidos
                        </span>
                      </div>
                      <div className={`small mb-2 ${active ? "text-cream opacity-85" : "text-secondary"}`} style={{ fontSize: "12px" }}>
                        {norm.norm_number} • {norm.category}
                      </div>
                      <div className="progress" style={{ height: "5px" }}>
                        <div
                          className="progress-bar bg-emerald"
                          style={{ width: `${norm.progress_pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Leitor de Artigos */}
        <div className="col-12 col-lg-8">
          {loadingDetail || !selectedNorm ? (
            <div className="card bg-white border border-[#082446]/12 rounded-4 p-5 text-center text-secondary shadow-sm">
              {loadingDetail ? "Carregando artigos da norma..." : "Selecione uma norma ao lado para iniciar a leitura."}
            </div>
          ) : (
            <div className="card bg-white border border-[#082446]/12 rounded-4 p-4 shadow-sm">
              <div className="d-flex flex-column flex-md-row align-items-md-start justify-content-between gap-3 pb-3 mb-4 border-bottom">
                <div>
                  <span className="badge bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 mb-2">
                    {selectedNorm.category} • {selectedNorm.sphere} ({selectedNorm.year})
                  </span>
                  <h2 className="h5 fw-extrabold text-navy mb-1">{selectedNorm.title}</h2>
                  {selectedNorm.description && (
                    <p className="small text-secondary mb-0">{selectedNorm.description}</p>
                  )}
                </div>
                {selectedNorm.official_url && (
                  <a
                    href={selectedNorm.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 flex-shrink-0"
                  >
                    <span>Planalto Oficial</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {/* Progresso da Lei */}
              <div className="p-3 rounded-3 bg-cream border border-[#082446]/12 mb-4">
                <div className="d-flex justify-content-between small fw-bold text-navy mb-1">
                  <span>Progresso de Leitura</span>
                  <span className="text-[#1CA45D]">
                    {selectedNorm.read_articles} de {selectedNorm.total_articles} artigos ({selectedNorm.progress_pct}%)
                  </span>
                </div>
                <div className="progress bg-white" style={{ height: "8px" }}>
                  <div
                    className="progress-bar bg-emerald"
                    style={{ width: `${selectedNorm.progress_pct}%` }}
                  />
                </div>
              </div>

              {/* Artigos */}
              <div className="d-flex flex-column gap-3">
                {selectedNorm.articles.map((art) => (
                  <div
                    key={art.id}
                    className={`p-3 rounded-3 border ${
                      art.is_read ? "bg-success bg-opacity-10 border-success" : "bg-white border-secondary border-opacity-25"
                    }`}
                  >
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                      <div className="d-flex align-items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleRead(art)}
                          className={`btn btn-sm rounded-pill d-inline-flex align-items-center gap-1 fw-bold ${
                            art.is_read ? "btn-success" : "btn-outline-secondary"
                          }`}
                          style={{ fontSize: "11px" }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{art.is_read ? "Lido" : "Marcar lido"}</span>
                        </button>
                        <span className="fw-extrabold text-navy">{art.article_number}</span>
                        {art.chapter_title && (
                          <span className="small text-secondary d-none sm:inline">• {art.chapter_title}</span>
                        )}
                      </div>

                      <div className="d-flex align-items-center gap-2">
                        <span
                          className="badge bg-navy text-[#EA731A]"
                          style={{ fontSize: "10px" }}
                          title="Incidência em provas"
                        >
                          Incidência: {art.exam_relevance}
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpenNoteId(openNoteId === art.id ? null : art.id)}
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                          style={{ fontSize: "11px" }}
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          <span>{art.note ? "Ver nota" : "Anotar"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArticleToQuestion(art)}
                          className="btn btn-sm btn-emerald fw-bold d-inline-flex align-items-center gap-1"
                          style={{ fontSize: "11px" }}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Gerar Questão</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToFlashcard(art.id)}
                          className="btn btn-sm btn-primary text-white fw-bold d-inline-flex align-items-center gap-1"
                          style={{ fontSize: "11px" }}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Criar Flashcard</span>
                          {!canToFlashcard && <PlanLockBadge plan="SEMESTRAL" />}
                        </button>
                        <Link
                          href={`/tutor?q=${encodeURIComponent(
                            `Explique o ${art.article_number} da ${selectedNorm.short_name} com exemplo prático e as principais pegadinhas de banca: "${art.text.slice(0, 350)}"`
                          )}`}
                          className="btn btn-sm bg-[#082446] text-white fw-bold d-inline-flex align-items-center gap-1"
                          style={{ fontSize: "11px" }}
                        >
                          <Bot className="w-3.5 h-3.5" />
                          <span>Tutor IA</span>
                        </Link>
                      </div>
                    </div>

                    <p className="mb-0 text-charcoal olivio-reading-text" style={{ fontSize: "14.5px" }}>
                      {art.text}
                    </p>

                    {art.note && openNoteId !== art.id && (
                      <div className="mt-2 p-2 rounded bg-cream border border-[#082446]/12 small text-navy">
                        <strong>Minha nota:</strong> {art.note}
                      </div>
                    )}

                    {openNoteId === art.id && (
                      <div className="mt-3 pt-2 border-top">
                        <textarea
                          rows={2}
                          value={noteDrafts[art.id] ?? ""}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [art.id]: e.target.value }))
                          }
                          placeholder="Escreva seu mnemônico, jurisprudência ou pegadinha de banca sobre este artigo..."
                          className="form-control form-control-sm mb-2"
                        />
                        <div className="d-flex justify-content-end gap-2">
                          <button
                            type="button"
                            onClick={() => setOpenNoteId(null)}
                            className="btn btn-sm btn-outline-secondary"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveNote(art.id)}
                            className="btn btn-sm bg-[#082446] text-white fw-bold"
                          >
                            Salvar Anotação
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showImportModal && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
          style={{ backgroundColor: "rgba(10, 20, 35, 0.65)", zIndex: 2000 }}
          onClick={() => setShowImportModal(false)}
        >
          <div
            className="card bg-white border-2 border-[#082446]/12 rounded-4 shadow-lg w-100 overflow-hidden"
            style={{ maxWidth: "640px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header bg-navy text-cream d-flex align-items-center justify-content-between py-3 px-4">
              <span className="fw-extrabold small d-flex align-items-center gap-2">
                <Scale className="w-4 h-4 text-[#EA731A]" />
                Importar Nova Lei / Norma no Vade Mecum
              </span>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="btn btn-sm btn-link text-cream p-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleImportNorm} className="p-4 d-flex flex-column gap-3">
              <div className="row g-2">
                <div className="col-12 col-md-8">
                  <label className="form-label small fw-bold text-navy mb-1">Título da Norma *</label>
                  <input
                    required
                    type="text"
                    value={importForm.title}
                    onChange={(e) => setImportForm({ ...importForm, title: e.target.value })}
                    placeholder="Ex.: Lei Orgânica do Município / Regimento Interno do TRT"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-bold text-navy mb-1">Sigla / Nome curto *</label>
                  <input
                    required
                    type="text"
                    value={importForm.short_name}
                    onChange={(e) => setImportForm({ ...importForm, short_name: e.target.value })}
                    placeholder="Ex.: LOM / RI-TRT"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-6 col-md-4">
                  <label className="form-label small fw-bold text-navy mb-1">Número</label>
                  <input
                    type="text"
                    value={importForm.norm_number}
                    onChange={(e) => setImportForm({ ...importForm, norm_number: e.target.value })}
                    placeholder="Ex.: Lei nº 12.527/2011"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-6 col-md-4">
                  <label className="form-label small fw-bold text-navy mb-1">Esfera</label>
                  <select
                    value={importForm.sphere}
                    onChange={(e) => setImportForm({ ...importForm, sphere: e.target.value })}
                    className="form-select form-select-sm"
                  >
                    <option value="Federal">Federal</option>
                    <option value="Estadual">Estadual</option>
                    <option value="Municipal">Municipal</option>
                    <option value="Interna">Regimento / Interna</option>
                  </select>
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-bold text-navy mb-1">Ano</label>
                  <input
                    type="number"
                    value={importForm.year}
                    onChange={(e) => setImportForm({ ...importForm, year: Number(e.target.value) || 2025 })}
                    className="form-control form-control-sm"
                  />
                </div>
              </div>
              <div>
                <label className="form-label small fw-bold text-navy mb-1">
                  Texto da Lei (cole os artigos — separação automática por &ldquo;Art. 1º, Art. 2º...&rdquo;) *
                </label>
                <textarea
                  required
                  rows={6}
                  value={importForm.raw_text}
                  onChange={(e) => setImportForm({ ...importForm, raw_text: e.target.value })}
                  placeholder={"Art. 1º Esta lei dispõe sobre...\nArt. 2º Para os efeitos desta lei..."}
                  className="form-control form-control-sm font-monospace"
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="btn btn-sm btn-outline-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="btn btn-sm btn-primary text-white fw-extrabold px-4"
                >
                  {importing ? "Importando artigos..." : "Importar e Estruturar Artigos"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

