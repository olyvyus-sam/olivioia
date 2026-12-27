"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  FileSearch,
  Globe,
  Loader2,
  MapPin,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

type RadarTab = "list" | "role" | "city" | "search" | "exams" | "watchlist";

interface OpportunityItem {
  id?: string;
  opportunity_id?: string;
  external_id: string;
  provider_code: string;
  title: string;
  state?: string | null;
  city?: string | null;
  region?: string | null;
  location_scope?: string | null;
  positions_summary?: string | null;
  positions?: string[];
  positions_total?: number | null;
  education_level?: string | null;
  vacancies_salary_raw?: string | null;
  registration_start?: string | null;
  registration_end?: string | null;
  status_label?: string | null;
  is_open?: boolean | null;
  is_upcoming?: boolean | null;
  days_to_start?: number | null;
  days_to_end?: number | null;
  source_url?: string | null;
  official_url?: string | null;
  provenance_status?: string;
  gaps?: string[];
  linked_exam_id?: string | null;
}

interface PastExamItem {
  external_id: string;
  description: string;
  organization?: string | null;
  board_name?: string | null;
  year?: number | null;
  page_url?: string | null;
  pdf_direct_url?: string | null;
  answer_key_verified?: boolean;
  notice?: string;
}

const REGIONS = [
  { value: "", label: "Todas as regiões" },
  { value: "nordeste", label: "Nordeste" },
  { value: "sudeste", label: "Sudeste" },
  { value: "sul", label: "Sul" },
  { value: "centro-oeste", label: "Centro-Oeste" },
  { value: "norte", label: "Norte" },
];

const UFS = [
  "", "ac", "al", "ap", "am", "ba", "ce", "df", "es", "go", "ma", "mt", "ms",
  "mg", "pa", "pb", "pr", "pe", "pi", "rj", "rn", "rs", "ro", "rr", "sc",
  "sp", "se", "to",
];

export function MoyMcpRadar() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<RadarTab>("list");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [regiao, setRegiao] = useState("");
  const [professores, setProfessores] = useState(false);
  const [cargo, setCargo] = useState("professor");
  const [uf, setUf] = useState("");
  const [expandSynonyms, setExpandSynonyms] = useState(true);
  const [cidade, setCidade] = useState("João Pessoa");
  const [cidadeUf, setCidadeUf] = useState("pb");
  const [termo, setTermo] = useState("UFRN");
  const [provaTermo, setProvaTermo] = useState("UFRN");

  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [pastExams, setPastExams] = useState<PastExamItem[]>([]);
  const [watchlist, setWatchlist] = useState<OpportunityItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [metaInfo, setMetaInfo] = useState<{
    returned_count?: number;
    total_found?: number;
    is_partial_sample?: boolean;
    queried_at?: string;
    provider_message?: string | null;
    coverage_gap?: string | null;
    list_link?: string | null;
  }>({});
  const [busyOppId, setBusyOppId] = useState<string | null>(null);

  const loadWatchlist = useCallback(async () => {
    try {
      const data = await fetchApi<any>("/moy-mcp/watchlist");
      const list: OpportunityItem[] = data?.items || [];
      setWatchlist(list);
      setSavedIds(new Set(list.map((i) => i.opportunity_id || i.id || "").filter(Boolean)));
    } catch {
      // Carregamento auxiliar de ícones salvos
    }
  }, []);

  const runSearch = useCallback(
    async (tab: RadarTab = activeTab) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        if (tab === "watchlist") {
          const data = await fetchApi<any>("/moy-mcp/watchlist");
          const list: OpportunityItem[] = data?.items || [];
          setWatchlist(list);
          setSavedIds(new Set(list.map((i) => i.opportunity_id || i.id || "").filter(Boolean)));
          setMetaInfo({ returned_count: list.length, total_found: list.length });
          return;
        }

        let endpoint = "/moy-mcp/radar/list";
        const qs = new URLSearchParams();
        if (tab === "list") {
          if (regiao) qs.set("regiao", regiao);
          if (professores) qs.set("professores", "true");
        } else if (tab === "role") {
          endpoint = "/moy-mcp/radar/by-role";
          qs.set("cargo", cargo.trim() || "professor");
          if (uf) qs.set("uf", uf);
          if (expandSynonyms) qs.set("expand_synonyms", "true");
        } else if (tab === "city") {
          endpoint = "/moy-mcp/radar/by-city";
          qs.set("uf", cidadeUf || "pb");
          qs.set("cidade", cidade.trim() || "João Pessoa");
        } else if (tab === "search") {
          endpoint = "/moy-mcp/radar/search";
          qs.set("termo", termo.trim() || "UFRN");
          if (uf) qs.set("uf", uf);
        } else if (tab === "exams") {
          endpoint = "/moy-mcp/radar/exams-archive";
          qs.set("termo", provaTermo.trim() || "UFRN");
        }

        const data = await fetchApi<any>(`${endpoint}?${qs.toString()}`);
        if (tab === "exams") {
          setPastExams(data?.items || []);
        } else {
          setItems(data?.items || []);
        }
        setMetaInfo({
          returned_count: data?.returned_count ?? 0,
          total_found: data?.total_found ?? 0,
          is_partial_sample: Boolean(data?.is_partial_sample),
          queried_at: data?.queried_at,
          provider_message: data?.provider_message,
          coverage_gap: data?.coverage_gap,
          list_link: data?.meta?.list_link || data?.meta?.search_link || null,
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Fonte externa PCI Concursos temporariamente indisponível. Seus concursos salvos e estudos continuam ativos.";
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    },
    [activeTab, regiao, professores, cargo, uf, expandSynonyms, cidade, cidadeUf, termo, provaTermo]
  );

  useEffect(() => {
    loadWatchlist();
    runSearch("list");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleWatchlist = async (opp: OpportunityItem) => {
    const oppId = opp.opportunity_id || opp.id;
    if (!oppId) return;
    setBusyOppId(oppId);
    try {
      if (savedIds.has(oppId)) {
        await fetchApi<any>(`/moy-mcp/watchlist/${oppId}`, { method: "DELETE" });
        const next = new Set(savedIds);
        next.delete(oppId);
        setSavedIds(next);
        setWatchlist((prev) => prev.filter((x) => (x.opportunity_id || x.id) !== oppId));
      } else {
        await fetchApi<any>("/moy-mcp/watchlist", {
          method: "POST",
          body: JSON.stringify({ opportunity_id: oppId, notify_rectifications: true }),
        });
        const next = new Set(savedIds);
        next.add(oppId);
        setSavedIds(next);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao atualizar concurso salvo.");
    } finally {
      setBusyOppId(null);
    }
  };

  const handleStartJourney = async (opp: OpportunityItem) => {
    const oppId = opp.opportunity_id || opp.id;
    if (!oppId) return;
    setBusyOppId(oppId);
    try {
      const res = await fetchApi<any>(`/moy-mcp/opportunities/${oppId}/start-journey`, { method: "POST" });
      if (res?.dashboard_url) {
        router.push(res.dashboard_url);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao iniciar jornada para este concurso.");
    } finally {
      setBusyOppId(null);
    }
  };

  const displayedContests = activeTab === "watchlist" ? watchlist : items;

  return (
    <section
      aria-label="Radar Inteligente de Concursos MOY MCP"
      className="rounded-2xl border border-[#082446]/15 bg-[#F4F1E8] p-5 md:p-6 shadow-sm mb-8"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#082446]/10 pb-4 mb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#082446] text-[#F4F1E8] px-3 py-1 text-xs font-semibold tracking-wide mb-2">
            <Radar className="w-3.5 h-3.5 text-[#EA731A]" />
            MOY MCP INTELLIGENCE GATEWAY • FONTE PRIMÁRIA: PCI CONCURSOS
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-[#082446]">
            Radar Inteligente de Concursos &amp; Provas Anteriores
          </h2>
          <p className="text-sm text-[#082446]/75 mt-1">
            Descubra oportunidades reais pela PCI Concursos e valide o edital oficial no SSOT da MOY antes de gerar seu plano de estudos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => runSearch(activeTab)}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA731A] hover:bg-[#d66412] text-white px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Atualizar Radar
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {(
          [
            { id: "list", label: "Abertos & Em Breve", icon: Globe },
            { id: "role", label: "Por Cargo", icon: Briefcase },
            { id: "city", label: "Por Cidade / UF", icon: MapPin },
            { id: "search", label: "Por Órgão / Termo", icon: Search },
            { id: "exams", label: "Provas Anteriores", icon: FileSearch },
            { id: "watchlist", label: `Salvos (${savedIds.size})`, icon: BookmarkCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                runSearch(tab.id);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs md:text-sm font-semibold transition-colors ${
                active
                  ? "bg-[#082446] text-white shadow-sm"
                  : "bg-white text-[#082446] border border-[#082446]/15 hover:bg-[#082446]/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab !== "watchlist" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(activeTab);
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white rounded-xl p-4 border border-[#082446]/10 mb-5"
        >
          {activeTab === "list" && (
            <>
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-[#082446]/80 mb-1">Região</label>
                <select
                  value={regiao}
                  onChange={(e) => setRegiao(e.target.value)}
                  className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446] bg-white"
                >
                  {REGIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-4 flex items-end">
                <label className="inline-flex items-center gap-2 text-sm text-[#082446] font-medium pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={professores}
                    onChange={(e) => setProfessores(e.target.checked)}
                    className="rounded border-[#082446]/30"
                  />
                  Apenas concursos para professores
                </label>
              </div>
            </>
          )}

          {activeTab === "role" && (
            <>
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-[#082446]/80 mb-1">Cargo desejado</label>
                <input
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  placeholder="Ex: professor, contador, enfermeiro, auditor"
                  className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#082446]/80 mb-1">UF (opcional)</label>
                <select
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                  className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446] bg-white uppercase"
                >
                  {UFS.map((u) => (
                    <option key={u} value={u}>{u ? u.toUpperCase() : "Brasil"}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 flex items-end">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#082446] font-medium pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={expandSynonyms}
                    onChange={(e) => setExpandSynonyms(e.target.checked)}
                  />
                  Sinônimos controlados
                </label>
              </div>
            </>
          )}

          {activeTab === "city" && (
            <>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#082446]/80 mb-1">UF</label>
                <select
                  value={cidadeUf}
                  onChange={(e) => setCidadeUf(e.target.value)}
                  className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446] bg-white uppercase"
                >
                  {UFS.filter(Boolean).map((u) => (
                    <option key={u} value={u}>{u.toUpperCase()}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-[#082446]/80 mb-1">Município</label>
                <input
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  placeholder="Ex: João Pessoa, Recife, Natal, Garanhuns"
                  className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446]"
                />
              </div>
            </>
          )}

          {activeTab === "search" && (
            <>
              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-[#082446]/80 mb-1">Órgão, instituição ou termo</label>
                <input
                  value={termo}
                  onChange={(e) => setTermo(e.target.value)}
                  placeholder="Ex: UFRN, UFPB, INSS, Receita Federal, Tribunal"
                  className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#082446]/80 mb-1">UF (opcional)</label>
                <select
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                  className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446] bg-white uppercase"
                >
                  {UFS.map((u) => (
                    <option key={u} value={u}>{u ? u.toUpperCase() : "Brasil"}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {activeTab === "exams" && (
            <div className="md:col-span-9">
              <label className="block text-xs font-semibold text-[#082446]/80 mb-1">
                Cargo, órgão, banca ou ano (poucas palavras funcionam melhor)
              </label>
              <input
                value={provaTermo}
                onChange={(e) => setProvaTermo(e.target.value)}
                placeholder="Ex: UFRN, FGV, professor matemática, INSS 2022"
                className="w-full rounded-lg border border-[#082446]/20 px-3 py-2 text-sm text-[#082446]"
              />
            </div>
          )}

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#082446] hover:bg-[#0c3566] text-white px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Search className="w-4 h-4" />
              Pesquisar na PCI
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 mb-4 flex items-start gap-3 text-sm text-amber-950">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Degradação controlada do Radar externo</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {!loading && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#082446]/70 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Exibindo <strong>{metaInfo.returned_count ?? 0}</strong> de{" "}
              <strong>{metaInfo.total_found ?? 0}</strong> resultado(s)
              {metaInfo.is_partial_sample ? " (amostra parcial da fonte)" : ""}
            </span>
            {metaInfo.queried_at && (
              <span>• Consultado em {new Date(metaInfo.queried_at).toLocaleString("pt-BR")}</span>
            )}
          </div>
          {metaInfo.list_link && (
            <a
              href={metaInfo.list_link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#EA731A] hover:underline font-semibold"
            >
              Ver lista completa na PCI <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-10 text-[#082446]/75 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#EA731A]" />
          Consultando MOY MCP Intelligence Gateway (PCI Concursos)...
        </div>
      )}

      {!loading && activeTab === "exams" && (
        pastExams.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#082446]/25 bg-white p-6 text-center text-sm text-[#082446]/75">
            <p className="font-semibold text-[#082446]">Nenhuma prova localizada na PCI para este termo.</p>
            <p className="mt-1">
              {metaInfo.provider_message || "Lacuna de cobertura do provedor para os parâmetros informados. Tente menos palavras."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pastExams.slice(0, 12).map((exam) => (
              <div key={exam.external_id} className="rounded-xl bg-white border border-[#082446]/10 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#082446]/65 mb-1">
                    <span className="font-semibold text-[#082446]">{exam.organization || "Órgão não informado"}</span>
                    <span>{exam.year || "Ano N/I"}</span>
                  </div>
                  <h3 className="font-bold text-[#082446] text-sm">{exam.description}</h3>
                  <p className="text-xs text-[#082446]/75 mt-1">
                    Banca: <strong>{exam.board_name || "Não informada pela fonte"}</strong>
                  </p>
                  <p className="text-[11px] text-[#082446]/60 mt-2">
                    Referência PCI Concursos (página externa de download — a MOY não fabrica gabaritos nem espelha PDFs).
                  </p>
                </div>
                {exam.page_url && (
                  <a
                    href={exam.page_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA731A] hover:underline"
                  >
                    Abrir página da prova na PCI <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {!loading && activeTab !== "exams" && (
        displayedContests.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#082446]/25 bg-white p-6 text-center text-sm text-[#082446]/75">
            <p className="font-semibold text-[#082446]">
              {activeTab === "watchlist"
                ? "Você ainda não salvou concursos no Radar."
                : "Nenhum concurso com inscrições abertas ou em breve retornado pela PCI para este filtro."}
            </p>
            <p className="mt-1">
              {metaInfo.provider_message ||
                "A MOY não exibe dados artificiais. Caso possua o edital oficial, você pode enviá-lo diretamente abaixo."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedContests.slice(0, 12).map((opp) => {
              const oppId = opp.opportunity_id || opp.id || opp.external_id;
              const isSaved = savedIds.has(oppId);
              return (
                <article
                  key={opp.external_id}
                  className="rounded-xl bg-white border border-[#082446]/12 p-4 flex flex-col justify-between gap-3 hover:border-[#EA731A]/50 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            opp.is_open
                              ? "bg-emerald-100 text-emerald-800"
                              : opp.is_upcoming
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {opp.status_label || "Descoberto"}
                        </span>
                        {opp.state && (
                          <span className="rounded-full bg-[#082446]/10 text-[#082446] px-2 py-0.5 text-[11px] font-semibold">
                            {opp.state}
                          </span>
                        )}
                      </div>
                      {opp.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleWatchlist(opp)}
                          disabled={busyOppId === oppId}
                          title={isSaved ? "Remover dos salvos" : "Salvar e monitorar retificações"}
                          className="text-[#082446]/70 hover:text-[#EA731A] transition-colors"
                        >
                          {isSaved ? <BookmarkCheck className="w-5 h-5 text-[#EA731A]" /> : <Bookmark className="w-5 h-5" />}
                        </button>
                      )}
                    </div>

                    <h3 className="font-bold text-[#082446] text-base mt-2 leading-snug">{opp.title}</h3>
                    {opp.positions_summary && (
                      <p className="text-xs text-[#082446]/80 mt-1 line-clamp-2">{opp.positions_summary}</p>
                    )}

                    <div className="mt-3 space-y-1 text-xs text-[#082446]/75">
                      {opp.vacancies_salary_raw && (
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-[#EA731A]" />
                          <span>{opp.vacancies_salary_raw}</span>
                        </div>
                      )}
                      {(opp.registration_start || opp.registration_end) && (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#EA731A]" />
                          <span>
                            Inscrições: {opp.registration_start || "N/I"} até {opp.registration_end || "N/I"}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-[11px] text-[#082446]/65">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          Proveniência: {opp.provenance_status || "INFORMACAO_DESCOBERTA"} (conferir edital oficial)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#082446]/10">
                    {opp.source_url ? (
                      <a
                        href={opp.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#082446] hover:text-[#EA731A]"
                      >
                        Fonte PCI <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="text-xs text-[#082446]/50">Link indisponível</span>
                    )}

                    {opp.id && (
                      <button
                        type="button"
                        onClick={() => handleStartJourney(opp)}
                        disabled={busyOppId === oppId}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA731A] hover:bg-[#d66412] text-white px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Validar Edital &amp; Estudar
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}
    </section>
  );
}
