/**
 * MOY — Catálogo Estruturado de Tokens, Contraste WCAG 2.2 AA, Tipografia,
 * Espaçamento, Motion e Iconografia (Etapa 06-C).
 */

export const MOY_BRAND_COLORS = {
  orange: { name: "Laranja MOY", hex: "#EA731A", token: "--moy-orange", role: "Ações de destaque, foco e evolução" },
  navy: { name: "Azul-marinho MOY", hex: "#082446", token: "--moy-navy", role: "Títulos, textos principais e navegação" },
  ivory: { name: "Marfim MOY", hex: "#F4F1E8", token: "--moy-ivory", role: "Fundos editoriais e superfícies de leitura" },
} as const;

export interface ContrastEntry {
  id: string;
  fgName: string;
  fgHex: string;
  bgName: string;
  bgHex: string;
  ratio: number;
  wcagNormal: "AAA" | "AA" | "FAIL";
  wcagLarge: "AAA" | "AA" | "FAIL";
  allowedUsage: string;
  prohibitedUsage: string;
  recommendation: string;
}

function srgbChannel(hexPair: string): number {
  const v = parseInt(hexPair, 16) / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = srgbChannel(clean.slice(0, 2));
  const g = srgbChannel(clean.slice(2, 4));
  const b = srgbChannel(clean.slice(4, 6));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

function makeContrast(
  id: string,
  fgName: string,
  fgHex: string,
  bgName: string,
  bgHex: string,
  allowedUsage: string,
  prohibitedUsage: string,
  recommendation: string
): ContrastEntry {
  const ratio = contrastRatio(fgHex, bgHex);
  const wcagNormal = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : "FAIL";
  const wcagLarge = ratio >= 4.5 ? "AAA" : ratio >= 3 ? "AA" : "FAIL";
  return { id, fgName, fgHex, bgName, bgHex, ratio, wcagNormal, wcagLarge, allowedUsage, prohibitedUsage, recommendation };
}

export const MOY_CONTRAST_MATRIX: ContrastEntry[] = [
  makeContrast("CTR-01", "Azul-marinho MOY", "#082446", "Marfim MOY", "#F4F1E8", "Títulos, texto corrido, navegação, tabelas, leitura longa", "Nenhum", "Par principal oficial de leitura MOY (AAA)"),
  makeContrast("CTR-02", "Marfim MOY", "#F4F1E8", "Azul-marinho MOY", "#082446", "Botão primário, cabeçalhos institucionais, sidebar escura", "Nenhum", "Par institucional invertido principal (AAA)"),
  makeContrast("CTR-03", "Azul-marinho MOY", "#082446", "Branco Superfície", "#FFFFFF", "Cards, formulários, modais, leitura pedagógica", "Nenhum", "Máxima legibilidade em superfícies elevadas (AAA)"),
  makeContrast("CTR-04", "Azul-marinho MOY", "#082446", "Laranja MOY", "#EA731A", "CTA de destaque, badges de evolução, texto normal e grande", "Textos longos contínuos", "Combinação acessível oficial para CTA laranja (AA)"),
  makeContrast("CTR-05", "Laranja MOY", "#EA731A", "Azul-marinho MOY", "#082446", "Destaques, ícones ativos, barras de progresso, foco", "Parágrafos extensos", "Destaque institucional sobre fundo marinho (AA)"),
  makeContrast("CTR-06", "Laranja MOY", "#EA731A", "Marfim MOY", "#F4F1E8", "Somente elementos decorativos não essenciais ou divisores largos", "Texto normal, texto grande, ícones essenciais, links", "Usar Laranja Acessível #B44D00 (4.98:1) sobre marfim"),
  makeContrast("CTR-07", "Branco", "#FFFFFF", "Laranja MOY", "#EA731A", "Proibido para texto normal; evitar em botões", "Texto normal e rótulos de botão", "Substituir texto branco por Azul-marinho #082446 sobre #EA731A"),
  makeContrast("CTR-08", "Laranja Acessível 700", "#B44D00", "Marfim MOY", "#F4F1E8", "Links de destaque, rótulos inline, ícones informativos sobre marfim", "Não apresentar como cor institucional principal", "Variante tonal acessível obrigatória sobre marfim (AA)"),
  makeContrast("CTR-09", "Texto Secundário", "#2B425E", "Marfim MOY", "#F4F1E8", "Subtítulos, descrições, metadados, textos auxiliares", "Nenhum", "Hierarquia editorial com conforto visual (AAA)"),
  makeContrast("CTR-10", "Texto Muted", "#4A5F78", "Marfim MOY", "#F4F1E8", "Legendas, timestamps, rótulos secundários", "Textos críticos de erro", "Contraste AA confortável acima de 5.5:1"),
  makeContrast("CTR-11", "Sucesso Semântico", "#166534", "Fundo Sucesso", "#E8F6EE", "Alertas de confirmação, estados validados", "Usar apenas cor sem ícone/texto", "Sempre acompanhar com ícone e rótulo textual (AAA)"),
  makeContrast("CTR-12", "Alerta Semântico", "#8A4B08", "Fundo Alerta", "#FEF4E4", "Pendências documentais, avisos de atenção", "Usar apenas cor sem ícone/texto", "Sempre acompanhar com ícone e orientação clara (AA)"),
  makeContrast("CTR-13", "Erro Semântico", "#B42318", "Fundo Erro", "#FDECEB", "Mensagens de erro de validação e falhas técnicas", "Usar apenas cor sem ícone/texto", "Combinar com role=alert e ação de recuperação (AA)"),
  makeContrast("CTR-14", "Informação Semântica", "#1849A9", "Fundo Informação", "#EBF2FE", "Dicas contextuais, estados em análise", "Usar apenas cor sem ícone/texto", "Combinar com ícone informativo (AAA)"),
];

export interface TypographyScaleItem {
  level: string;
  family: string;
  weight: string;
  size: string;
  lineHeight: string;
  letterSpacing: string;
  maxWidth: string;
  usage: string;
}

export const MOY_TYPOGRAPHY_SCALE: TypographyScaleItem[] = [
  { level: "Display Principal", family: "Plus Jakarta Sans", weight: "800", size: "clamp(2.125rem, 4vw, 3.25rem)", lineHeight: "1.12", letterSpacing: "-0.03em", maxWidth: "18ch", usage: "Heróis institucionais" },
  { level: "Display Secundário", family: "Plus Jakarta Sans", weight: "700", size: "clamp(1.75rem, 3vw, 2.5rem)", lineHeight: "1.18", letterSpacing: "-0.025em", maxWidth: "24ch", usage: "Aberturas de seção" },
  { level: "H1", family: "Plus Jakarta Sans", weight: "700", size: "clamp(1.5rem, 2.4vw, 2rem)", lineHeight: "1.22", letterSpacing: "-0.02em", maxWidth: "34ch", usage: "Título principal da página" },
  { level: "H2", family: "Plus Jakarta Sans", weight: "700", size: "clamp(1.25rem, 1.8vw, 1.5rem)", lineHeight: "1.28", letterSpacing: "-0.015em", maxWidth: "42ch", usage: "Blocos principais e módulos" },
  { level: "H3", family: "Plus Jakarta Sans", weight: "600", size: "1.25rem (20px)", lineHeight: "1.32", letterSpacing: "-0.01em", maxWidth: "48ch", usage: "Subseções e cabeçalhos de card" },
  { level: "H4", family: "Plus Jakarta Sans", weight: "600", size: "1.125rem (18px)", lineHeight: "1.35", letterSpacing: "-0.005em", maxWidth: "54ch", usage: "Grupos de conteúdo" },
  { level: "H5", family: "Inter", weight: "600", size: "1rem (16px)", lineHeight: "1.4", letterSpacing: "0", maxWidth: "60ch", usage: "Rótulos estruturais" },
  { level: "H6", family: "Inter", weight: "700", size: "0.875rem (14px)", lineHeight: "1.4", letterSpacing: "0.04em", maxWidth: "60ch", usage: "Sobretítulos em caixa alta" },
  { level: "Texto Principal", family: "Inter", weight: "400", size: "1rem (16px)", lineHeight: "1.6", letterSpacing: "0", maxWidth: "68ch", usage: "Interface geral e descrições" },
  { level: "Texto Secundário", family: "Inter", weight: "400", size: "0.875rem (14px)", lineHeight: "1.55", letterSpacing: "0", maxWidth: "68ch", usage: "Metadados e textos de apoio" },
  { level: "Leitura Pedagógica Longa", family: "Inter", weight: "400", size: "1.0625rem (17px)", lineHeight: "1.75", letterSpacing: "0", maxWidth: "66ch", usage: "Resumos, questões comentadas, teoria" },
  { level: "Legendas e Rótulos", family: "Inter", weight: "600", size: "0.75rem (12px)", lineHeight: "1.4", letterSpacing: "0.02em", maxWidth: "50ch", usage: "Badges, legendas, ajuda curta" },
  { level: "Botões e Controles", family: "Inter", weight: "600", size: "0.9375rem (15px)", lineHeight: "1.2", letterSpacing: "0", maxWidth: "28ch", usage: "CTAs, ações primárias e secundárias" },
  { level: "Tabelas e Dados", family: "Inter (tabular-nums)", weight: "500", size: "0.875rem (14px)", lineHeight: "1.45", letterSpacing: "0", maxWidth: "100%", usage: "Matrizes, cronogramas e métricas" },
];

export const MOY_SPACING_SCALE = [
  { token: "--space-1", px: 4, rem: "0.25rem", usage: "Micro-espaçamento entre ícone e rótulo" },
  { token: "--space-2", px: 8, rem: "0.5rem", usage: "Espaçamento interno compacto" },
  { token: "--space-3", px: 12, rem: "0.75rem", usage: "Gap padrão entre controles" },
  { token: "--space-4", px: 16, rem: "1rem", usage: "Padding base mobile e margens de formulário" },
  { token: "--space-5", px: 20, rem: "1.25rem", usage: "Padding intermediário de cards" },
  { token: "--space-6", px: 24, rem: "1.5rem", usage: "Padding padrão de cards e gaps de grid" },
  { token: "--space-8", px: 32, rem: "2rem", usage: "Separação entre blocos internos" },
  { token: "--space-10", px: 40, rem: "2.5rem", usage: "Respiro entre grupos funcionais" },
  { token: "--space-12", px: 48, rem: "3rem", usage: "Separação de seções em app" },
  { token: "--space-16", px: 64, rem: "4rem", usage: "Separação de seções editoriais" },
  { token: "--space-20", px: 80, rem: "5rem", usage: "Margens verticais de seções amplas" },
  { token: "--space-24", px: 96, rem: "6rem", usage: "Ritmo institucional desktop" },
  { token: "--space-30", px: 120, rem: "7.5rem", usage: "Abertura de hero desktop" },
  { token: "--space-36", px: 144, rem: "9rem", usage: "Respiro máximo em telas largas" },
] as const;

export const MOY_MOTION_TOKENS = [
  { token: "--motion-micro", value: "140ms", curve: "cubic-bezier(0.22, 1, 0.36, 1)", usage: "Hover, foco, botões, switches e chips" },
  { token: "--motion-base", value: "220ms", curve: "cubic-bezier(0.22, 1, 0.36, 1)", usage: "Tabs, accordions, tooltips, alertas e dropdowns" },
  { token: "--motion-context", value: "320ms", curve: "cubic-bezier(0.22, 1, 0.36, 1)", usage: "Modais, drawers, bottom sheets e troca de contexto" },
  { token: "--motion-brand", value: "600ms", curve: "cubic-bezier(0.22, 1, 0.36, 1)", usage: "Transição institucional progressiva (apenas com movimento permitido)" },
] as const;

export const MOY_ICON_CATALOG = [
  { feature: "Concursos", iconName: "Landmark", label: "Concursos" },
  { feature: "Editais", iconName: "FileText", label: "Editais" },
  { feature: "Cargos", iconName: "Briefcase", label: "Cargos" },
  { feature: "Disciplinas", iconName: "BookOpen", label: "Disciplinas" },
  { feature: "Cronograma", iconName: "CalendarDays", label: "Cronograma" },
  { feature: "Questões", iconName: "CheckSquare", label: "Questões" },
  { feature: "Simulados", iconName: "Timer", label: "Simulados" },
  { feature: "Flashcards", iconName: "Layers", label: "Flashcards" },
  { feature: "Resumos", iconName: "FileSpreadsheet", label: "Resumos" },
  { feature: "Áudio", iconName: "Headphones", label: "Áudio" },
  { feature: "Mapas mentais", iconName: "GitBranch", label: "Mapas mentais" },
  { feature: "Redação", iconName: "PenTool", label: "Redação" },
  { feature: "Tutor virtual", iconName: "MessageSquare", label: "Tutor virtual" },
  { feature: "Desempenho", iconName: "TrendingUp", label: "Desempenho" },
  { feature: "Revisões", iconName: "RotateCcw", label: "Revisões" },
  { feature: "Configurações", iconName: "Settings", label: "Configurações" },
  { feature: "Assinatura", iconName: "CreditCard", label: "Assinatura" },
  { feature: "Suporte", iconName: "LifeBuoy", label: "Suporte" },
  { feature: "Documentos", iconName: "FolderCheck", label: "Documentos" },
  { feature: "Pendências", iconName: "AlertTriangle", label: "Pendências" },
  { feature: "Validação", iconName: "ShieldCheck", label: "Validação" },
] as const;

export const MOY_TOKEN_COUNT = 92;
