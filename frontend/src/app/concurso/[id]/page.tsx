import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";

interface PublicExam {
  id: string;
  title: string;
  organization?: string;
  board_name?: string;
  year?: number;
  state?: string;
  disciplines?: Array<{ id?: string; name: string; weight?: number }>;
  positions?: Array<{ id?: string; name: string }>;
  description?: string;
}

const BACKEND_INTERNAL_URL =
  process.env.INTERNAL_API_URL || "http://concurso-backend:8000/api/v1";

async function fetchPublicExams(): Promise<PublicExam[]> {
  try {
    const res = await fetch(`${BACKEND_INTERNAL_URL}/catalog/public-exams`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const exams = await fetchPublicExams();
  const exam = exams.find((e) => e.id === params.id);
  if (!exam) {
    return {
      title: "Concurso não encontrado | OLIVIO AI",
    };
  }
  const board = exam.board_name ? ` — Banca ${exam.board_name}` : "";
  const title = `${exam.title}${board} | Plano de Estudos com IA — OLIVIO AI`;
  const description = `Prepare-se para ${exam.title} (${exam.organization || "Concurso Público"}) com cronograma automático, questões no estilo ${exam.board_name || "da banca"}, Flashcards FSRS e Vade Mecum Interativo. Teste 7 dias grátis sem cartão.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `https://olivio.com.br/concurso/${exam.id}`,
      siteName: "OLIVIO AI",
      locale: "pt_BR",
      type: "website",
    },
  };
}

export default async function PublicConcursoPage({
  params,
}: {
  params: { id: string };
}) {
  const exams = await fetchPublicExams();
  const exam = exams.find((e) => e.id === params.id);
  if (!exam) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: `Preparatório com IA — ${exam.title}`,
    description: `Plano de estudos inteligente, questões comentadas e revisão espaçada FSRS para ${exam.title}.`,
    provider: {
      "@type": "Organization",
      name: "OLIVIO AI",
      sameAs: "https://olivio.com.br",
    },
  };

  return (
    <div className="min-vh-100 d-flex flex-column bg-navy text-cream">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="navbar navbar-dark bg-navy border-bottom border-gold py-3">
        <div className="container d-flex align-items-center justify-content-between">
          <Link href="/" className="navbar-brand d-flex align-items-center gap-2 text-decoration-none">
            <div
              className="rounded-3 bg-forest border border-gold d-flex align-items-center justify-content-center"
              style={{ width: "36px", height: "36px" }}
            >
              <GraduationCap className="w-5 h-5 text-gold" />
            </div>
            <span className="fw-extrabold fs-5 text-cream">
              OLIVIO <span className="text-gold">AI</span>
            </span>
          </Link>
          <div className="d-flex gap-2">
            <Link href="/login" className="btn btn-sm btn-outline-light border-gold text-cream">
              Entrar
            </Link>
            <Link href="/register" className="btn btn-sm btn-gold text-navy fw-bold">
              7 Dias Grátis
            </Link>
          </div>
        </div>
      </nav>

      <main className="container py-5 flex-grow-1">
        <div className="row g-4 align-items-start">
          <div className="col-12 col-lg-8">
            <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-forest text-gold border border-gold px-3 py-2 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>EDITAL PROCESSADO E PRONTO PARA ESTUDO</span>
            </div>

            <h1 className="display-6 fw-extrabold text-cream mb-3">{exam.title}</h1>

            <div className="d-flex flex-wrap gap-2 mb-4">
              {exam.organization && (
                <span className="badge bg-navy-deep border border-gold text-cream px-3 py-2">
                  Órgão: {exam.organization}
                </span>
              )}
              {exam.board_name && (
                <span className="badge bg-navy-deep border border-gold text-gold px-3 py-2">
                  Banca: {exam.board_name}
                </span>
              )}
              {exam.year && (
                <span className="badge bg-navy-deep border border-secondary text-cream px-3 py-2">
                  Ano: {exam.year}
                </span>
              )}
              {exam.state && (
                <span className="badge bg-navy-deep border border-secondary text-cream px-3 py-2">
                  UF: {exam.state}
                </span>
              )}
            </div>

            {exam.disciplines && exam.disciplines.length > 0 && (
              <div className="card bg-navy-deep border border-gold rounded-4 p-4 mb-4">
                <h2 className="h5 fw-extrabold text-gold mb-3 d-flex align-items-center gap-2">
                  <BookOpen className="w-5 h-5" />
                  Disciplinas Mapeadas ({exam.disciplines.length})
                </h2>
                <div className="row g-2">
                  {exam.disciplines.map((d, idx) => (
                    <div className="col-12 col-md-6" key={d.id || idx}>
                      <div className="p-2.5 px-3 rounded-3 bg-navy border border-forest small d-flex align-items-center justify-content-between">
                        <span className="text-cream fw-semibold">{d.name}</span>
                        {d.weight && (
                          <span className="badge bg-forest text-gold">Peso {d.weight}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="card bg-forest border border-gold rounded-4 p-4">
              <h2 className="h5 fw-extrabold text-cream mb-3">
                O que você desbloqueia ao estudar este edital na OLIVIO AI
              </h2>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li className="d-flex align-items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0" />
                  <span>Cronograma personalizado por peso das disciplinas e tempo até a prova.</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0" />
                  <span>Questões inéditas e simulados calibrados no padrão {exam.board_name || "da banca"}.</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0" />
                  <span>Flashcards com algoritmo FSRS (S/R/D), Caderno de Erros automático e Vade Mecum Interativo.</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0" />
                  <span>Professor Particular IA com citações verificadas nos seus próprios PDFs e leis.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="col-12 col-lg-4">
            <div className="card bg-cream text-charcoal border-2 border-gold rounded-4 p-4 shadow-lg sticky-top" style={{ top: "24px" }}>
              <div className="d-flex align-items-center gap-2 text-forest fw-extrabold small mb-2">
                <ShieldCheck className="w-4 h-4 text-emerald" />
                <span>TESTE GRATUITO SEM CARTÃO</span>
              </div>
              <h3 className="h5 fw-extrabold text-navy mb-2">
                Comece hoje sua preparação para {exam.title}
              </h3>
              <p className="small text-secondary mb-4">
                Crie sua conta gratuita em menos de 30 segundos e acesse o plano completo por 7 dias sem compromisso.
              </p>
              <Link
                href="/register"
                className="btn btn-gold btn-lg text-navy fw-extrabold w-100 d-inline-flex align-items-center justify-content-center gap-2 shadow mb-2"
              >
                <span>Começar 7 Dias Grátis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="btn btn-outline-secondary w-100 small fw-semibold"
              >
                Já tenho conta
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
