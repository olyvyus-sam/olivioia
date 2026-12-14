/**
 * Guarda Editorial de Linguagem Humana — MOY (Seções 17 e 18)
 *
 * Política permanente: toda comunicação destinada ao estudante/visitante
 * deve utilizar português brasileiro claro, humano e acolhedor, sem expor
 * jargões técnicos internos de engenharia, IA ou infraestrutura.
 */

export interface JargonRule {
  id: string;
  label: string;
  pattern: RegExp;
}

export const FORBIDDEN_STUDENT_JARGON: readonly JargonRule[] = [
  { id: "dados-sinteticos", label: "Dados sintéticos", pattern: /\bdados?\s+sint[eé]ticos?\b/i },
  { id: "pdf-sintetico", label: "PDF sintético", pattern: /\bpdf\s+sint[eé]tico\b/i },
  { id: "ingestao-rag", label: "Ingestão RAG", pattern: /\bingest[aã]o\s+rag\b/i },
  { id: "ingestao-documental", label: "Ingestão documental", pattern: /\bingest[aã]o\s+documental\b/i },
  { id: "rag", label: "RAG", pattern: /\brag\b/i },
  { id: "ssot", label: "SSOT", pattern: /\bssot\b/i },
  { id: "pipeline", label: "Pipeline", pattern: /\bpipeline\b/i },
  { id: "embeddings", label: "Embeddings", pattern: /\bembeddings?\b/i },
  { id: "chunking", label: "Chunking", pattern: /\bchunking\b/i },
  { id: "llm", label: "LLM", pattern: /\bllms?\b/i },
  { id: "ocr", label: "OCR", pattern: /\bocr\b/i },
  { id: "backend", label: "Backend", pattern: /\bback-?end\b/i },
  { id: "frontend", label: "Frontend", pattern: /\bfront-?end\b/i },
  { id: "endpoint", label: "Endpoint", pattern: /\bendpoints?\b/i },
  { id: "payload", label: "Payload", pattern: /\bpayloads?\b/i },
  { id: "webhook", label: "Webhook", pattern: /\bwebhooks?\b/i },
  { id: "timeout", label: "Timeout", pattern: /\btimeout\b/i },
  { id: "retry", label: "Retry", pattern: /\bretry\b/i },
  { id: "http-422", label: "HTTP 422", pattern: /\bhttp\s*422\b/i },
  { id: "http-500", label: "HTTP 500", pattern: /\bhttp\s*500\b/i },
  { id: "fail-closed", label: "Fail-closed", pattern: /\bfail-?closed\b/i },
  { id: "validacao-semantica", label: "Validação semântica", pattern: /\bvalida[cç][aã]o\s+sem[aâ]ntica\b/i },
  { id: "proveniencia-documental", label: "Proveniência documental", pattern: /\bproveni[eê]ncia\s+documental\b/i },
  { id: "entitlements", label: "Entitlements", pattern: /\bentitlements?\b/i },
  { id: "fsrs", label: "FSRS", pattern: /\bfsrs\b/i },
  { id: "dataset", label: "Dataset", pattern: /\bdatasets?\b/i },
  { id: "mock", label: "Mock", pattern: /\bmocks?\b/i },
  { id: "fixture", label: "Fixture", pattern: /\bfixtures?\b/i },
  { id: "parser", label: "Parser", pattern: /\bparsers?\b/i },
  { id: "processamento-assincrono", label: "Processamento assíncrono", pattern: /\bprocessamento\s+ass[ií]ncrono\b/i },
  { id: "cargo-demonstrativo", label: "Cargo demonstrativo", pattern: /\bcargo\s+demonstrativo\b/i },
  { id: "registro-integridade", label: "Registro com integridade", pattern: /\bregistro\s+com\s+integridade\b/i },
  { id: "preview", label: "Preview", pattern: /\bpreview\b/i },
  { id: "primeira-dobra", label: "Primeira dobra", pattern: /\bprimeira\s+dobra\b/i },
  { id: "ambiente-desenvolvimento", label: "Ambiente de desenvolvimento", pattern: /\bambiente\s+de\s+desenvolvimento\b/i },
];

export interface HumanLanguageAuditResult {
  passed: boolean;
  violations: Array<{ id: string; label: string; match: string }>;
}

/**
 * Audita qualquer texto renderizado destinado ao visitante/estudante
 * em busca de jargões técnicos proibidos.
 */
export function auditHumanLanguage(text: string): HumanLanguageAuditResult {
  const violations: Array<{ id: string; label: string; match: string }> = [];
  for (const rule of FORBIDDEN_STUDENT_JARGON) {
    const m = text.match(rule.pattern);
    if (m) {
      violations.push({ id: rule.id, label: rule.label, match: m[0] });
    }
  }
  return {
    passed: violations.length === 0,
    violations,
  };
}
