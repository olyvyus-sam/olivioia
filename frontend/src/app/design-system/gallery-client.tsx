"use client";

import React, { useMemo, useState } from "react";
import {
  Landmark,
  FileText,
  Briefcase,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Timer,
  Layers,
  FileSpreadsheet,
  Headphones,
  GitBranch,
  PenTool,
  MessageSquare,
  TrendingUp,
  RotateCcw,
  Settings,
  CreditCard,
  LifeBuoy,
  FolderCheck,
  AlertTriangle,
  ShieldCheck,
  Search,
  Home,
  Bell,
  Lock,
} from "lucide-react";
import {
  MOY_BRAND_COLORS,
  MOY_CONTRAST_MATRIX,
  MOY_ICON_CATALOG,
  MOY_MOTION_TOKENS,
  MOY_SPACING_SCALE,
  MOY_TOKEN_COUNT,
  MOY_TYPOGRAPHY_SCALE,
} from "@/lib/design-system/tokens";
import { MOY_DOCUMENTARY_STATES } from "@/lib/design-system/document-states";
import {
  MoyAccordion,
  MoyActionLink,
  MoyAlert,
  MoyBadge,
  MoyBanner,
  MoyBottomSheet,
  MoyBrandSafeZone,
  MoyBreadcrumb,
  MoyButton,
  MoyCard,
  MoyCheckbox,
  MoyChip,
  MoyCircularProgress,
  MoyCombobox,
  MoyConfirmDialog,
  MoyDemoCompositionDocumentary,
  MoyDemoCompositionInstitutional,
  MoyDemoCompositionSubscriber,
  MoyDistractionFreeReader,
  MoyDocumentPendingCard,
  MoyDocumentTrustCard,
  MoyDrawer,
  MoyDropdownMenu,
  MoyEvolutionCard,
  MoyFileUpload,
  MoyInput,
  MoyList,
  MoyLogo,
  MoyModal,
  MoyNavItem,
  MoyNextActionCard,
  MoyPagination,
  MoyPopover,
  MoyProgressBar,
  MoyRadioGroup,
  MoyRecommendationReason,
  MoyResumeCard,
  MoySectionHeader,
  MoySelect,
  MoySkeleton,
  MoySpinner,
  MoyStartStudiesCard,
  MoyStateView,
  MoyStatMetric,
  MoyStepper,
  MoySwitch,
  MoyTable,
  MoyTabs,
  MoyTextarea,
  MoyTimeline,
  MoyToast,
  MoyTooltip,
} from "@/components/moy";

const ICON_COMPONENTS: Record<string, React.ComponentType<{ className?: string }>> = {
  Landmark,
  FileText,
  Briefcase,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Timer,
  Layers,
  FileSpreadsheet,
  Headphones,
  GitBranch,
  PenTool,
  MessageSquare,
  TrendingUp,
  RotateCcw,
  Settings,
  CreditCard,
  LifeBuoy,
  FolderCheck,
  AlertTriangle,
  ShieldCheck,
};

const SECTIONS = [
  { id: "sec-01", num: "01", label: "Visão geral da marca", cat: "Identidade" },
  { id: "sec-02", num: "02", label: "Logotipos e aplicações", cat: "Identidade" },
  { id: "sec-03", num: "03", label: "Paleta de cores", cat: "Fundamentos" },
  { id: "sec-04", num: "04", label: "Contraste e acessibilidade", cat: "Fundamentos" },
  { id: "sec-05", num: "05", label: "Tipografia", cat: "Fundamentos" },
  { id: "sec-06", num: "06", label: "Grid e espaçamento", cat: "Fundamentos" },
  { id: "sec-07", num: "07", label: "Formas e elevações", cat: "Fundamentos" },
  { id: "sec-08", num: "08", label: "Iconografia", cat: "Fundamentos" },
  { id: "sec-09", num: "09", label: "Motion branding", cat: "Fundamentos" },
  { id: "sec-10", num: "10", label: "Botões", cat: "Componentes" },
  { id: "sec-11", num: "11", label: "Formulários", cat: "Componentes" },
  { id: "sec-12", num: "12", label: "Upload de documentos", cat: "Componentes" },
  { id: "sec-13", num: "13", label: "Cards e dados", cat: "Componentes" },
  { id: "sec-14", num: "14", label: "Feedback", cat: "Componentes" },
  { id: "sec-15", num: "15", label: "Tabelas", cat: "Componentes" },
  { id: "sec-16", num: "16", label: "Navegação", cat: "Componentes" },
  { id: "sec-17", num: "17", label: "Modais e drawers", cat: "Componentes" },
  { id: "sec-18", num: "18", label: "Estados documentais", cat: "MOY" },
  { id: "sec-19", num: "19", label: "Componentes exclusivos MOY", cat: "MOY" },
  { id: "sec-20", num: "20", label: "Experiência pedagógica", cat: "MOY" },
  { id: "sec-21", num: "21", label: "Responsividade", cat: "Qualidade" },
  { id: "sec-22", num: "22", label: "Demonstrações integradas", cat: "MOY" },
] as const;

export function DesignSystemGalleryClient() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Interactive demo states
  const [btnLoading, setBtnLoading] = useState(false);
  const [comboVal, setComboVal] = useState("analista");
  const [checkA, setCheckA] = useState(true);
  const [checkIndet, setCheckIndet] = useState(true);
  const [radioVal, setRadioVal] = useState("manha");
  const [switchVal, setSwitchVal] = useState(true);
  const [simulateFormError, setSimulateFormError] = useState(false);
  const [uploadedDemo, setUploadedDemo] = useState<string | null>(null);
  const [chipSelected, setChipSelected] = useState("Direito Constitucional");
  const [pageNum, setPageNum] = useState(2);
  const [navActive, setNavActive] = useState("inicio");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [docSeverityFilter, setDocSeverityFilter] = useState<string>("all");
  const [motionPulse, setMotionPulse] = useState(0);

  const visibleSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SECTIONS.filter((s) => {
      const okCat = categoryFilter === "Todas" || s.cat === categoryFilter;
      const okQ = !q || s.label.toLowerCase().includes(q) || s.num.includes(q) || s.cat.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [searchQuery, categoryFilter]);

  const visibleIds = useMemo(() => new Set<string>(visibleSections.map((s) => s.id)), [visibleSections]);
  const showSec = (id: string) => visibleIds.has(id);

  const filteredDocStates = useMemo(() => {
    if (docSeverityFilter === "all") return MOY_DOCUMENTARY_STATES;
    return MOY_DOCUMENTARY_STATES.filter((st) => st.severity === docSeverityFilter);
  }, [docSeverityFilter]);

  const notify = (msg: string) => setToastMsg(msg);

  return (
    <div className="moy-ds min-h-screen w-full overflow-x-hidden">
      <a
        href="#ds-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-[var(--radius-sm)] focus:bg-[var(--moy-navy)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--moy-ivory)]"
      >
        Ir para o conteúdo principal
      </a>

      {/* Header institucional privado */}
      <header className="border-b-4 border-[var(--moy-orange)] bg-[var(--moy-navy)] text-[var(--moy-ivory)]">
        <div className="mx-auto flex max-w-[var(--container-wide)] flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <MoyLogo variant="wordmark-text" size="md" onDarkSurface />
              <MoyBadge tone="accent">Etapa 06-C · Preview Privado</MoyBadge>
            </div>
            <h1 className="text-2xl font-extrabold text-white moy-font-display sm:text-3xl">
              Design System Oficial MOY — Mind Over Yesterday
            </h1>
            <p className="max-w-2xl text-sm text-[var(--moy-ivory-200)]">
              Supere o ontem. Conquiste o amanhã. Ambiente isolado exclusivo para avaliação visual,
              acessibilidade WCAG 2.2 AA e homologação independente O.SAM.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-3">
            <div className="rounded-[var(--radius-sm)] bg-white/10 px-3 py-2">
              <div className="text-lg font-extrabold tabular-nums text-white">{MOY_TOKEN_COUNT}</div>
              <div className="text-[11px] text-[var(--moy-ivory-200)]">Tokens CSS</div>
            </div>
            <div className="rounded-[var(--radius-sm)] bg-white/10 px-3 py-2">
              <div className="text-lg font-extrabold tabular-nums text-white">22</div>
              <div className="text-[11px] text-[var(--moy-ivory-200)]">Seções</div>
            </div>
            <div className="col-span-2 rounded-[var(--radius-sm)] bg-white/10 px-3 py-2 sm:col-span-1">
              <div className="text-lg font-extrabold tabular-nums text-[var(--moy-orange)]">
                {MOY_DOCUMENTARY_STATES.length}
              </div>
              <div className="text-[11px] text-[var(--moy-ivory-200)]">Estados SSOT</div>
            </div>
          </div>
        </div>
      </header>

      {/* Barra de pesquisa e navegação de categorias */}
      <div className="sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--moy-ivory)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[var(--container-wide)] flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por categoria">
            {["Todas", "Identidade", "Fundamentos", "Componentes", "MOY", "Qualidade"].map((cat) => (
              <MoyChip
                key={cat}
                label={cat}
                selected={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
              />
            ))}
          </div>
          <div className="relative w-full lg:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Pesquisar seções e componentes do Design System"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar componente ou seção..."
              className="min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-white pl-9 pr-3 text-sm text-[var(--moy-navy)]"
            />
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[var(--container-wide)] grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12">
        {/* Índice lateral (desktop) */}
        <aside className="hidden lg:col-span-3 lg:block" aria-label="Navegação das 22 seções">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-white p-3">
            <div className="px-2 pb-2 text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              Seções ({visibleSections.length}/22)
            </div>
            <nav className="space-y-0.5">
              {visibleSections.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="flex min-h-[38px] items-center gap-2 rounded-[var(--radius-xs)] px-2.5 text-xs font-semibold text-[var(--moy-navy)] hover:bg-[var(--moy-ivory-200)]"
                >
                  <span className="font-mono text-[var(--moy-orange-700)]">{s.num}</span>
                  <span>{s.label}</span>
                </a>
              ))}
            </nav>
          </div>
        </aside>

        {/* Conteúdo principal */}
        <main id="ds-main-content" className="space-y-12 lg:col-span-9">
          {visibleSections.length === 0 && (
            <MoyStateView
              kind="empty"
              title="Nenhuma seção encontrada"
              description="Ajuste o termo de pesquisa ou limpe o filtro de categoria para visualizar as 22 seções do Design System MOY."
              actionLabel="Limpar filtros"
              onAction={() => {
                setSearchQuery("");
                setCategoryFilter("Todas");
              }}
            />
          )}

          {/* 01. Visão geral da marca */}
          {showSec("sec-01") && (
            <section id="sec-01" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="01 · Identidade Institucional"
                title="Visão geral da marca MOY"
                description="Mind Over Yesterday — Uma mente que supera o ontem. Direção estética proprietária orientada à transformação progressiva e à clareza cognitiva."
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <MoyStatMetric label="Slogan Institucional" value="Supere o ontem." hint="Conquiste o amanhã." />
                <MoyStatMetric label="Posicionamento" value="MOY (Mói)" hint="A inteligência da sua aprovação." accent />
                <MoyStatMetric label="Arquétipos" value="Herói + Sábio" hint="Conhecimento, evolução, ética e confiança." />
              </div>
            </section>
          )}

          {/* 02. Logotipos e aplicações */}
          {showSec("sec-02") && (
            <section id="sec-02" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="02 · Ativos Oficiais (NC-01)"
                title="Logotipos, monograma, favicon e aplicações permitidas"
                description="Exclusivamente ativos raster oficiais preservados sem redesenho nem SVG improvisado. Aplicação monocromática não incluída por ausência de ativo oficial aprovado."
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <MoyCard className="space-y-3">
                  <div className="text-xs font-bold uppercase text-[var(--color-text-muted)]">
                    Assinatura horizontal com slogan · Fundo claro (PNG 1024×341)
                  </div>
                  <MoyBrandSafeZone>
                    <MoyLogo variant="lockup-official" size="md" />
                  </MoyBrandSafeZone>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Ativo oficial possui fundo claro incorporado (#FEFEFE, 0 pixels transparentes); nunca apresentado como transparente. Aplicado exclusivamente sobre superfície branca controlada até entrega de PNG transparente/SVG.
                  </p>
                </MoyCard>
                <MoyCard className="space-y-3">
                  <div className="text-xs font-bold uppercase text-[var(--color-text-muted)]">
                    Monograma / App Icon (JPEG 1024×1024), Favicon e Fundo escuro
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <MoyLogo variant="app-icon" size="lg" showClearSpace />
                    <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-white p-3">
                      <div className="mb-1 text-[11px] font-bold text-[var(--color-text-muted)]">Favicon (32px / 16px)</div>
                      <MoyLogo variant="favicon" />
                    </div>
                    <div data-surface="dark" className="rounded-[var(--radius-md)] bg-[var(--moy-navy)] px-4 py-3">
                      <MoyLogo variant="wordmark-text" size="md" onDarkSurface />
                    </div>
                  </div>
                  <MoyAlert
                    tone="warning"
                    title="Dependência externa PND-01 registrada"
                    description="SVG vetorial, PNG com transparência real e versão monocromática oficial seguem pendentes. O componente MoyLogo está pronto para troca imediata sem refatoração."
                  />
                </MoyCard>
              </div>
              <MoyTable
                caption="Tamanhos mínimos de reprodução e área de proteção"
                headers={["Aplicação", "Largura mín.", "Altura mín.", "Regra de aplicação"]}
                rows={[
                  ["Assinatura horizontal com slogan (PNG oficial)", "140 px", "46 px", "Superfície clara controlada; área de proteção mínima = altura do ponto laranja"],
                  ["Monograma / App Icon (JPEG oficial)", "32 px", "32 px", "Proporção 1:1 com recorte arredondado uniforme (22%)"],
                  ["Favicon (derivado do App Icon)", "16 px", "16 px", "16×16 e 32×32 em abas de navegador"],
                  ["Wordmark textual provisório (fundo escuro)", "68 px", "24 px", "Usado em superfícies escuras até fornecimento de SVG negativo oficial"],
                ]}
              />
            </section>
          )}

          {/* 03. Paleta de cores */}
          {showSec("sec-03") && (
            <section id="sec-03" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="03 · Paleta Oficial"
                title="Cores institucionais e semânticas"
                description="As três cores oficiais são imutáveis. Variantes tonais e cores semânticas existem exclusivamente para contraste WCAG 2.2 AA e estados funcionais."
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {Object.values(MOY_BRAND_COLORS).map((c) => (
                  <MoyCard key={c.hex} className="overflow-hidden p-0">
                    <div className="h-24 w-full" style={{ backgroundColor: c.hex }} />
                    <div className="space-y-1 p-4">
                      <div className="text-sm font-bold text-[var(--moy-navy)]">{c.name}</div>
                      <div className="font-mono text-xs text-[var(--color-text-muted)]">
                        {c.hex} · {c.token}
                      </div>
                      <p className="text-xs text-[var(--color-text-secondary)]">{c.role}</p>
                    </div>
                  </MoyCard>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-3 text-xs font-bold text-[var(--color-success)]">
                  Sucesso · #166534
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-xs font-bold text-[var(--color-warning)]">
                  Alerta · #8A4B08
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-3 text-xs font-bold text-[var(--color-danger)]">
                  Erro · #B42318
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-information-border)] bg-[var(--color-information-bg)] p-3 text-xs font-bold text-[var(--color-information)]">
                  Informação · #1849A9
                </div>
              </div>
            </section>
          )}

          {/* 04. Contraste e acessibilidade */}
          {showSec("sec-04") && (
            <section id="sec-04" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="04 · WCAG 2.2 AA (ACH-001)"
                title="Matriz real de contraste"
                description="Relações calculadas matematicamente por luminância relativa WCAG 2.2. Laranja #EA731A sobre Marfim #F4F1E8 (2.67:1) é bloqueado para texto; usa-se #B44D00 (4.98:1 AA) ou texto #082446 sobre #EA731A (5.16:1 AA)."
              />
              <MoyTable
                caption="Matriz de contraste verificada (14 combinações oficiais e semânticas)"
                headers={["ID", "Amostra", "Relação", "Normal", "Grande", "Uso permitido / Recomendação"]}
                rows={MOY_CONTRAST_MATRIX.map((c) => [
                  <code key={c.id} className="text-xs font-bold">{c.id}</code>,
                  <span
                    key={`${c.id}-sw`}
                    className="inline-block rounded px-2.5 py-1 text-xs font-bold"
                    style={{ color: c.fgHex, backgroundColor: c.bgHex, border: "1px solid #D6CEBA" }}
                  >
                    {c.fgName} / {c.bgName}
                  </span>,
                  <strong key={`${c.id}-r`} className="tabular-nums">{c.ratio.toFixed(2)}:1</strong>,
                  <MoyBadge key={`${c.id}-n`} tone={c.wcagNormal === "FAIL" ? "danger" : "success"}>{c.wcagNormal}</MoyBadge>,
                  <MoyBadge key={`${c.id}-l`} tone={c.wcagLarge === "FAIL" ? "danger" : "success"}>{c.wcagLarge}</MoyBadge>,
                  <span key={`${c.id}-rec`} className="text-xs">{c.recommendation}</span>,
                ])}
              />
            </section>
          )}

          {/* 05. Tipografia */}
          {showSec("sec-05") && (
            <section id="sec-05" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="05 · Sistema Tipográfico"
                title="Plus Jakarta Sans (Display) + Inter (Leitura e UI)"
                description="Fontes variáveis hospedadas localmente em /public/fonts/ (WOFF2), suporte completo ao português brasileiro (acentuação, cedilha, R$, tabular-nums) e zero requisições externas."
              />
              <MoyCard className="space-y-4">
                <div className="moy-font-display text-3xl font-extrabold text-[var(--moy-navy)] sm:text-4xl">
                  Supere o ontem. Conquiste o amanhã.
                </div>
                <p className="moy-reading-surface">
                  Leitura pedagógica longa (17px, entrelinha 1.75, medida máxima 66ch): a organização
                  tipográfica reduz a fadiga ocular em sessões prolongadas de resolução de questões,
                  revisão de resumos e análise de legislação aplicada a concursos públicos brasileiros.
                </p>
              </MoyCard>
              <MoyTable
                headers={["Nível", "Família", "Peso", "Tamanho", "Entrelinha", "Aplicação"]}
                rows={MOY_TYPOGRAPHY_SCALE.map((t) => [
                  <strong key={t.level}>{t.level}</strong>,
                  t.family,
                  t.weight,
                  <code key={`${t.level}-sz`} className="text-xs">{t.size}</code>,
                  t.lineHeight,
                  t.usage,
                ])}
              />
            </section>
          )}

          {/* 06. Grid e espaçamento */}
          {showSec("sec-06") && (
            <section id="sec-06" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="06 · Espaçamento e Grid"
                title="Escala 4/8px e grid 4 / 8 / 12 colunas"
                description="Mobile 4 colunas, tablet 8 colunas e desktop 12 colunas com largura máxima controlada para preservar foco e leitura."
              />
              <MoyCard className="space-y-2.5">
                {MOY_SPACING_SCALE.map((sp) => (
                  <div key={sp.token} className="flex flex-wrap items-center gap-3 text-xs">
                    <code className="w-24 font-bold">{sp.token}</code>
                    <span className="w-16 tabular-nums text-[var(--color-text-muted)]">{sp.px}px</span>
                    <div
                      className="h-3 rounded bg-[var(--moy-orange)]"
                      style={{ width: `${Math.min(sp.px, 144)}px` }}
                      aria-hidden="true"
                    />
                    <span className="text-[var(--color-text-secondary)]">{sp.usage}</span>
                  </div>
                ))}
              </MoyCard>
            </section>
          )}

          {/* 07. Formas e elevações */}
          {showSec("sec-07") && (
            <section id="sec-07" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="07 · Formas e Elevações"
                title="Superfícies, raios e hierarquia de camadas"
                description="Espaçamento, contraste e tipografia organizam o layout; sombras ficam restritas a cartões interativos, dropdowns e sobreposições."
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--moy-ivory-100)] p-4">
                  <div className="text-sm font-bold">Superfície Secundária</div>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">Sem sombra · radius-sm (8px)</p>
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-white p-4 shadow-[var(--shadow-md)]">
                  <div className="text-sm font-bold">Cartão Elevado</div>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">shadow-md · radius-md (12px)</p>
                </div>
                <div className="rounded-[var(--radius-lg)] border border-[var(--moy-navy)] bg-white p-4 shadow-[var(--shadow-overlay)]">
                  <div className="text-sm font-bold">Modal / Overlay</div>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">shadow-overlay · z-index 80</p>
                </div>
              </div>
            </section>
          )}

          {/* 08. Iconografia */}
          {showSec("sec-08") && (
            <section id="sec-08" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="08 · Iconografia (lucide-react)"
                title="Catálogo oficial de 21 funcionalidades"
                description="Reutilização exclusiva de lucide-react (traço 1.75–2px, área de toque >= 44px quando interativo e aria-hidden quando decorativo)."
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {MOY_ICON_CATALOG.map((item) => {
                  const Icon = ICON_COMPONENTS[item.iconName] || BookOpen;
                  return (
                    <div
                      key={item.feature}
                      className="flex items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-white px-3 py-2.5"
                    >
                      <Icon className="h-5 w-5 shrink-0 text-[var(--moy-navy)]" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[var(--moy-navy)]">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 09. Motion branding */}
          {showSec("sec-09") && (
            <section id="sec-09" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="09 · Motion Branding (NC-01)"
                title="Tokens de movimento de interface e prefers-reduced-motion"
                description="Animações de interface (transform e opacity) implementadas e funcionais. A metamorfose institucional do monograma NÃO é declarada implementada nesta etapa pois depende dos arquivos vetoriais oficiais (PND-01)."
                action={
                  <MoyButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setMotionPulse((p) => p + 1)}
                  >
                    Reproduzir transição
                  </MoyButton>
                }
              />
              <MoyAlert
                tone="info"
                title="Distinção explícita: Motion de UI (implementado) vs. Metamorfose do Monograma (pendente PND-01)"
                description="Os 4 tokens abaixo controlam microinterações e transições de interface respeitando prefers-reduced-motion. A animação institucional do monograma só será implementada após entrega dos vetores oficiais."
              />
              <div key={motionPulse} className="moy-progressive-enter grid grid-cols-1 gap-3 sm:grid-cols-2">
                {MOY_MOTION_TOKENS.map((m) => (
                  <MoyCard key={m.token}>
                    <div className="flex items-center justify-between">
                      <code className="text-xs font-bold">{m.token}</code>
                      <MoyBadge tone="accent">{m.value}</MoyBadge>
                    </div>
                    <p className="mt-2 text-xs text-[var(--color-text-secondary)]">{m.usage}</p>
                  </MoyCard>
                ))}
              </div>
            </section>
          )}

          {/* 10. Botões */}
          {showSec("sec-10") && (
            <section id="sec-10" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="10 · Grupo B — Ações"
                title="Botões e links de ação"
                description="Todos os controles possuem altura mínima de 44px e estados explícitos (default, hover, focus-visible, loading e disabled)."
              />
              <MoyCard className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <MoyButton variant="primary" onClick={() => notify("Botão primário acionado.")}>
                    Primário
                  </MoyButton>
                  <MoyButton variant="accent" onClick={() => notify("Botão de destaque MOY acionado.")}>
                    Destaque MOY
                  </MoyButton>
                  <MoyButton variant="secondary" onClick={() => notify("Botão secundário acionado.")}>
                    Secundário
                  </MoyButton>
                  <MoyButton variant="tertiary" onClick={() => notify("Botão terciário acionado.")}>
                    Terciário
                  </MoyButton>
                  <MoyButton variant="destructive" onClick={() => setConfirmOpen(true)}>
                    Destrutivo
                  </MoyButton>
                  <MoyButton
                    variant="icon"
                    aria-label="Notificações"
                    onClick={() => notify("Botão somente ícone com nome acessível.")}
                  >
                    <Bell className="h-5 w-5" />
                  </MoyButton>
                </div>
                <div className="flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] pt-4">
                  <MoyButton
                    variant="primary"
                    loading={btnLoading}
                    loadingText="Salvando..."
                    onClick={() => {
                      setBtnLoading(true);
                      setTimeout(() => {
                        setBtnLoading(false);
                        notify("Simulação de carregamento concluída.");
                      }, 700);
                    }}
                  >
                    Simular carregamento
                  </MoyButton>
                  <MoyButton variant="primary" disabled>
                    Desabilitado
                  </MoyButton>
                  <MoyActionLink href="#sec-22">Ir para composições integradas</MoyActionLink>
                </div>
              </MoyCard>
            </section>
          )}

          {/* 11. Formulários */}
          {showSec("sec-11") && (
            <section id="sec-11" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="11 · Grupo C — Formulários"
                title="Campos, seleção, validação e estados"
                action={
                  <MoySwitch
                    label="Simular erro de validação"
                    checked={simulateFormError}
                    onChange={setSimulateFormError}
                  />
                }
              />
              <MoyCard className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <MoyInput
                  label="Nome completo"
                  placeholder="Ex.: Maria Clara Silva"
                  required
                  error={simulateFormError ? "Informe seu nome completo para continuar." : undefined}
                  helperText="Como aparecerá no seu plano de estudos."
                />
                <MoyInput
                  label="E-mail"
                  type="email"
                  placeholder="estudante@exemplo.com"
                  error={simulateFormError ? "Endereço de e-mail inválido." : undefined}
                />
                <MoyInput
                  label="Senha"
                  type="password"
                  defaultValue="SenhaExemplo123"
                  helperText="Use o botão ao lado para alternar visibilidade."
                />
                <MoyInput
                  label="Data prevista da prova"
                  type="date"
                  defaultValue="2026-11-15"
                />
                <MoyInput
                  label="Campo somente leitura"
                  readOnly
                  value="Edital 01/2026 — Versão conferida"
                />
                <MoySelect
                  label="Banca examinadora"
                  options={[
                    { value: "cebraspe", label: "Cebraspe" },
                    { value: "fgv", label: "FGV" },
                    { value: "fcc", label: "FCC" },
                  ]}
                />
                <MoyCombobox
                  label="Cargo desejado (pesquisável)"
                  value={comboVal}
                  onChange={setComboVal}
                  options={[
                    { value: "analista", label: "Analista Administrativo" },
                    { value: "tecnico", label: "Técnico Judiciário" },
                    { value: "auditor", label: "Auditor Fiscal" },
                  ]}
                />
                <MoyTextarea
                  label="Observações da sua rotina"
                  placeholder="Descreva seus melhores horários de estudo..."
                />
                <div className="space-y-1">
                  <MoyCheckbox
                    label="Lembrar minhas preferências de revisão"
                    checked={checkA}
                    onChange={setCheckA}
                  />
                  <MoyCheckbox
                    label="Seleção parcial de disciplinas (indeterminate)"
                    checked={false}
                    indeterminate={checkIndet}
                    onChange={() => setCheckIndet((v) => !v)}
                  />
                  <MoySwitch
                    label="Modo foco silencioso"
                    checked={switchVal}
                    onChange={setSwitchVal}
                  />
                </div>
                <MoyRadioGroup
                  legend="Turno principal de estudo"
                  name="turno-demo"
                  value={radioVal}
                  onChange={setRadioVal}
                  options={[
                    { value: "manha", label: "Manhã (06h–12h)" },
                    { value: "noite", label: "Noite (19h–23h)" },
                  ]}
                />
              </MoyCard>
            </section>
          )}

          {/* 12. Upload de documentos */}
          {showSec("sec-12") && (
            <section id="sec-12" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="12 · Upload Documental"
                title="Envio com arrastar-e-soltar e alternativa por teclado"
              />
              <MoyCard className="space-y-3">
                <MoyFileUpload
                  selectedFileName={uploadedDemo}
                  onSelectFile={(name) => {
                    setUploadedDemo(name);
                    notify(`Upload simulado localmente: ${name}`);
                  }}
                  onClear={() => setUploadedDemo(null)}
                />
                <div className="flex flex-wrap gap-2">
                  <MoyButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setUploadedDemo("programa_oficial_demo.pdf")}
                  >
                    Simular seleção de PDF
                  </MoyButton>
                </div>
              </MoyCard>
            </section>
          )}

          {/* 13. Cards e dados */}
          {showSec("sec-13") && (
            <section id="sec-13" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="13 · Grupo D — Informação"
                title="Cards, badges, chips, progresso, timeline, tabs e accordion"
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <MoyCard className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <MoyBadge tone="navy">Oficial</MoyBadge>
                    <MoyBadge tone="accent">Evolução</MoyBadge>
                    <MoyBadge tone="success">Validado</MoyBadge>
                    <MoyBadge tone="warning">Pendente</MoyBadge>
                    <MoyBadge tone="danger">Conflito</MoyBadge>
                    <MoyBadge tone="info">Em análise</MoyBadge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {["Direito Constitucional", "Português", "Raciocínio Lógico"].map((c) => (
                      <MoyChip
                        key={c}
                        label={c}
                        selected={chipSelected === c}
                        onClick={() => setChipSelected(c)}
                      />
                    ))}
                  </div>
                  <MoyProgressBar label="Meta da semana" value={72} accent />
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <MoyCircularProgress value={72} label="Evolução" />
                    <MoyTooltip
                      label="O que é este índice?"
                      content="Calculado apenas sobre tópicos concluídos e validados do seu plano atual."
                    />
                    <MoyPopover
                      triggerLabel="Detalhes do edital"
                      title="Versão ativa"
                      body="Dados sintéticos para validação visual do componente Popover."
                    />
                  </div>
                </MoyCard>
                <MoyCard className="space-y-4">
                  <MoyTimeline
                    items={[
                      { id: "t1", date: "Etapa 1", title: "Edital recebido", description: "Arquivo oficial validado.", done: true },
                      { id: "t2", date: "Etapa 2", title: "Cargo selecionado", description: "Analista Administrativo.", done: true },
                      { id: "t3", date: "Etapa 3", title: "Plano pronto", description: "Rotina diária disponível.", done: false },
                    ]}
                  />
                </MoyCard>
              </div>
              <MoyTabs
                tabs={[
                  { id: "tb1", label: "Resumo", content: "Conteúdo demonstrativo da aba Resumo com suporte a navegação por setas do teclado." },
                  { id: "tb2", label: "Questões", content: "Conteúdo demonstrativo da aba Questões alinhadas ao cargo selecionado." },
                  { id: "tb3", label: "Revisão", content: "Conteúdo demonstrativo da aba Revisão espaçada." },
                ]}
              />
              <MoyAccordion
                items={[
                  { id: "ac1", title: "Como a MOY garante fidelidade ao edital?", content: "Todas as disciplinas e tópicos são conferidos em documentos oficiais antes de liberar gerações contextualizadas." },
                  { id: "ac2", title: "Posso estudar pelo celular?", content: "Sim. O Design System é mobile-first, com alvos de toque de 44px e reflow garantido a partir de 320px." },
                ]}
              />
            </section>
          )}

          {/* 14. Feedback */}
          {showSec("sec-14") && (
            <section id="sec-14" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="14 · Grupo E — Feedback"
                title="Alertas, banners, skeletons, spinners e estados de tela"
                action={
                  <MoyButton variant="secondary" size="sm" onClick={() => notify("Toast MOY exibido com sucesso.")}>
                    Testar Toast
                  </MoyButton>
                }
              />
              <MoyBanner
                title="Versão atualizada do edital disponível (exemplo)"
                description="Envie a retificação mais recente para manter seu cronograma sincronizado."
                actionLabel="Ver detalhes"
                onAction={() => notify("Banner contextual acionado.")}
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <MoyAlert tone="success" title="Conferido" description="Cargo e conteúdo programático confirmados." />
                <MoyAlert tone="warning" title="Atenção" description="Anexo complementar pendente para este cargo." />
                <MoyAlert tone="danger" title="Não foi possível concluir" description="Verifique o arquivo enviado e tente novamente." />
                <MoyAlert tone="info" title="Análise em andamento" description="Estamos organizando os tópicos do documento." />
              </div>
              <MoyCard className="space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <MoySpinner label="Preparando sua próxima atividade..." />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <MoySkeleton className="h-14" />
                  <MoySkeleton className="h-14" />
                  <MoySkeleton className="h-14" />
                </div>
              </MoyCard>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <MoyStateView kind="empty" title="Sem revisões pendentes" description="Você concluiu todas as revisões programadas para hoje." />
                <MoyStateView kind="error" title="Erro ao carregar" description="Tente novamente em alguns instantes." actionLabel="Tentar novamente" onAction={() => notify("Nova tentativa simulada.")} />
                <MoyStateView kind="unavailable" title="Serviço indisponível" description="Ambiente de preview sem backend conectado (HTTP 503 controlado)." />
              </div>
            </section>
          )}

          {/* 15. Tabelas */}
          {showSec("sec-15") && (
            <section id="sec-15" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="15 · Tabelas Responsivas"
                title="Rolagem horizontal isolada sem overflow de página"
              />
              <MoyTable
                caption="Cronograma demonstrativo (dados sintéticos)"
                headers={["Disciplina", "Tópico", "Carga", "Status", "Última revisão"]}
                rows={[
                  ["Direito Administrativo", "Atos Administrativos", "35 min", <MoyBadge key="r1" tone="success">Concluído</MoyBadge>, "Hoje"],
                  ["Língua Portuguesa", "Concordância Verbal", "20 min", <MoyBadge key="r2" tone="accent">Em andamento</MoyBadge>, "Ontem"],
                  ["Direito Constitucional", "Direitos Fundamentais", "40 min", <MoyBadge key="r3" tone="neutral">Planejado</MoyBadge>, "—"],
                ]}
              />
            </section>
          )}

          {/* 16. Navegação */}
          {showSec("sec-16") && (
            <section id="sec-16" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="16 · Grupo G — Navegação"
                title="Breadcrumb, paginação, stepper e itens de navegação"
              />
              <MoyCard className="space-y-5">
                <MoyBreadcrumb
                  items={[
                    { label: "Início", href: "#sec-01" },
                    { label: "Concursos", href: "#sec-18" },
                    { label: "Design System" },
                  ]}
                />
                <MoyStepper steps={["Enviar edital", "Escolher cargo", "Conferir programa", "Estudar"]} currentIndex={2} />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-2">
                    <MoyNavItem label="Central de Estudos" icon={<Home className="h-4 w-4" />} active={navActive === "inicio"} onClick={() => setNavActive("inicio")} />
                    <MoyNavItem label="Meus Concursos" icon={<Landmark className="h-4 w-4" />} active={navActive === "concursos"} onClick={() => setNavActive("concursos")} />
                  </div>
                  <div className="flex flex-col justify-between gap-3">
                    <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-2">
                      <MoyNavItem variant="mobile" label="Início" icon={<Home className="h-4 w-4" />} active={navActive === "inicio"} onClick={() => setNavActive("inicio")} />
                      <MoyNavItem variant="mobile" label="Editais" icon={<FileText className="h-4 w-4" />} active={navActive === "concursos"} onClick={() => setNavActive("concursos")} />
                    </div>
                    <MoyPagination page={pageNum} totalPages={4} onChange={setPageNum} />
                  </div>
                </div>
              </MoyCard>
            </section>
          )}

          {/* 17. Modais e drawers */}
          {showSec("sec-17") && (
            <section id="sec-17" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="17 · Grupo F — Sobreposição"
                title="Modal, confirmação, drawer, bottom sheet e dropdown"
                description="Todos os diálogos fecham com Escape e retornam o foco automaticamente para o botão de origem."
              />
              <MoyCard className="flex flex-wrap items-center gap-3">
                <MoyButton variant="primary" onClick={() => setModalOpen(true)}>
                  Abrir Modal
                </MoyButton>
                <MoyButton variant="secondary" onClick={() => setConfirmOpen(true)}>
                  Abrir Confirmação
                </MoyButton>
                <MoyButton variant="secondary" onClick={() => setDrawerOpen(true)}>
                  Abrir Drawer
                </MoyButton>
                <MoyButton variant="secondary" onClick={() => setSheetOpen(true)}>
                  Abrir Bottom Sheet
                </MoyButton>
                <MoyDropdownMenu
                  label="Ações do concurso"
                  items={[
                    { id: "d1", label: "Enviar retificação", onSelect: () => notify("Ação do menu: Enviar retificação.") },
                    { id: "d2", label: "Trocar cargo ativo", onSelect: () => notify("Ação do menu: Trocar cargo ativo.") },
                  ]}
                />
              </MoyCard>
            </section>
          )}

          {/* 18. Estados documentais */}
          {showSec("sec-18") && (
            <section id="sec-18" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="18 · Integridade Documental (ACH-006)"
                title={`Estados documentais reais (${MOY_DOCUMENTARY_STATES.length} mapeados)`}
                description="Mapeamento fiel aos contratos do backend (SSOTStateEnum + SYLLABUS_PENDING_VALIDATION + DOCUMENT_VERSION_PENDING + LEGACY_UNVERIFIED), sem termos técnicos na interface do estudante e preservando fail-closed."
              />
              <div className="flex flex-wrap gap-2">
                {[
                  { k: "all", l: `Todos (${MOY_DOCUMENTARY_STATES.length})` },
                  { k: "info", l: "Em progresso / Info" },
                  { k: "success", l: "Validado" },
                  { k: "warning", l: "Pendência / Bloqueio" },
                  { k: "danger", l: "Conflito / Falha" },
                ].map((f) => (
                  <MoyChip
                    key={f.k}
                    label={f.l}
                    selected={docSeverityFilter === f.k}
                    onClick={() => setDocSeverityFilter(f.k)}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredDocStates.map((st) => (
                  <MoyCard key={st.code} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <MoyBadge tone={st.severity}>{st.userTitle}</MoyBadge>
                      {st.blocksGeneration && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--color-warning)]">
                          <Lock className="h-3 w-3" aria-hidden="true" /> Fail-closed
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[var(--color-text-primary)]">{st.userMessage}</p>
                    <div className="border-t border-[var(--color-border)] pt-2 text-[11px] text-[var(--color-text-muted)]">
                      <strong>Ação recomendada:</strong> {st.recommendedAction} · <code>{st.code}</code>
                    </div>
                  </MoyCard>
                ))}
              </div>
            </section>
          )}

          {/* 19. Componentes exclusivos MOY */}
          {showSec("sec-19") && (
            <section id="sec-19" className="scroll-mt-28 space-y-5">
              <MoySectionHeader
                eyebrow="19 · Diferenciação MOY"
                title="Componentes exclusivos da experiência MOY"
                description="Protótipos funcionais com dados sintéticos para validar a personalidade própria da plataforma."
              />
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <MoyStartStudiesCard
                  discipline="Direito Constitucional"
                  activityTitle="Princípios Fundamentais e Direitos Individuais"
                  estimatedMinutes={30}
                  goal="Consolidar o artigo 5º com foco nas cobranças recorrentes da banca."
                  onStart={() => notify("Início de atividade demonstrativa.")}
                />
                <MoyEvolutionCard
                  weeklyPercent={75}
                  streakDays={8}
                  completedTopics={18}
                  totalTopics={24}
                  goalLabel="Progresso semanal"
                />
              </div>
              <MoyNextActionCard
                title="Envie o anexo do conteúdo programático"
                reason="O edital principal já foi conferido; falta apenas o anexo do seu cargo para liberar os flashcards."
                actionLabel="Enviar anexo"
                onAction={() => notify("Ação de envio demonstrativa acionada.")}
              />
              <MoyResumeCard
                subject="Língua Portuguesa"
                topic="Interpretação e Coesão Textual"
                progressLabel="Questão 6 de 10 concluída"
                lastStoppedAt="há 2 horas"
                onResume={() => notify("Retomada demonstrativa acionada.")}
              />
              <MoyRecommendationReason
                reason="Você apresentou mais dificuldade neste assunto nas últimas atividades."
                evidenceNote="Justificativa demonstrativa — exibida apenas quando houver histórico real disponível."
              />
              <MoyDocumentTrustCard
                documentName="Edital 01/2026 + Programa Oficial (Exemplo)"
                sourceInstitution="Instituição Exemplo"
                versionLabel="Versão 1"
                updatedAt="13/12/2026"
                roleName="Analista Administrativo"
                confirmedItems={["Cargo e banca confirmados", "Disciplinas e tópicos validados"]}
                pendingItems={[]}
              />
              <MoyDocumentPendingCard
                foundSummary="Edital principal lido e cargo identificado."
                missingSummary="Conteúdo programático informado em documento separado."
                whyNeeded="Garante que suas questões e resumos correspondam exatamente à sua prova."
                lockedTools={["Flashcards", "Resumos", "Cronograma"]}
                howToResolve="Envie o PDF complementar para liberar todas as ferramentas."
                onUploadClick={() => notify("Fluxo de upload complementar acionado (demo).")}
              />
            </section>
          )}

          {/* 20. Experiência pedagógica */}
          {showSec("sec-20") && (
            <section id="sec-20" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="20 · Leitura e Foco"
                title="Estudo sem distrações (19.8)"
                description="Superfície editorial em marfim suave, largura confortável (66ch) e ajuste de tamanho de fonte em tempo real."
              />
              <MoyDistractionFreeReader
                discipline="Direito Administrativo (Texto Demonstrativo)"
                title="Atributos do Ato Administrativo"
                paragraphs={[
                  "A presunção de legitimidade indica que os atos administrativos nascem em conformidade com a lei até prova em contrário, transferindo ao interessado o ônus de demonstrar eventual vício.",
                  "A autoexecutoriedade permite que a Administração Pública execute diretamente determinadas decisões previstas em lei ou em situações de urgência, sem depender de autorização judicial prévia.",
                ]}
              />
            </section>
          )}

          {/* 21. Responsividade */}
          {showSec("sec-21") && (
            <section id="sec-21" className="scroll-mt-28 space-y-4">
              <MoySectionHeader
                eyebrow="21 · Mobile-First (ACH-011)"
                title="Validação de responsividade e áreas de toque"
                description="Reflow testado de 320px até 1920px com áreas de toque principais de 44x44 CSS pixels e rolagem isolada em tabelas."
              />
              <MoyCard>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {["320×568", "360×800", "390×844", "412×915", "768×1024", "1024×768", "1366×768", "1440×900", "1920×1080"].map((vp) => (
                    <div
                      key={vp}
                      className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--moy-ivory-100)] px-3 py-2 text-center text-xs font-bold tabular-nums text-[var(--moy-navy)]"
                    >
                      {vp}
                    </div>
                  ))}
                </div>
              </MoyCard>
            </section>
          )}

          {/* 22. Demonstrações integradas */}
          {showSec("sec-22") && (
            <section id="sec-22" className="scroll-mt-28 space-y-8">
              <MoySectionHeader
                eyebrow="22 · Composições Demonstrativas Integradas"
                title="Três composições para avaliação visual do proprietário"
                description="Composição A (Institucional), Composição B (Assinante) e Composição C (Documental) utilizando exclusivamente dados sintéticos."
              />
              <MoyDemoCompositionInstitutional onFeedback={notify} />
              <MoyDemoCompositionSubscriber onFeedback={notify} />
              <MoyDemoCompositionDocumentary onFeedback={notify} />
            </section>
          )}
        </main>
      </div>

      {/* Overlays interativos */}
      <MoyModal
        open={modalOpen}
        title="Modal MOY com retorno de foco"
        description="Pressione Escape ou clique em Fechar para validar o retorno automático do foco ao botão disparador."
        onClose={() => setModalOpen(false)}
        footer={
          <MoyButton variant="primary" onClick={() => setModalOpen(false)}>
            Entendi
          </MoyButton>
        }
      >
        <p>Este modal respeita o contraste WCAG 2.2 AA, o z-index dedicado e a redução de movimento.</p>
      </MoyModal>

      <MoyConfirmDialog
        open={confirmOpen}
        title="Confirmar ação demonstrativa?"
        message="Nenhuma alteração real é aplicada; esta confirmação valida o comportamento acessível do diálogo."
        confirmLabel="Confirmar ação"
        destructive
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          notify("Ação confirmada localmente.");
        }}
      />

      <MoyDrawer open={drawerOpen} title="Drawer lateral MOY" onClose={() => setDrawerOpen(false)}>
        <p className="text-[var(--color-text-secondary)]">
          Painel lateral para inspeção de evidências documentais, filtros avançados ou histórico de revisões.
        </p>
      </MoyDrawer>

      <MoyBottomSheet open={sheetOpen} title="Folha inferior (Mobile)" onClose={() => setSheetOpen(false)}>
        <p className="text-[var(--color-text-secondary)]">
          Ideal para seleção de cargo, filtros e ações rápidas em telas menores com ergonomia de polegar.
        </p>
      </MoyBottomSheet>

      {toastMsg && <MoyToast tone="success" message={toastMsg} onClose={() => setToastMsg(null)} />}
    </div>
  );
}
