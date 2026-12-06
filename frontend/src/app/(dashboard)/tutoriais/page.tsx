"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Headphones,
  Layers,
  PlayCircle,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";

interface TutorialLesson {
  id: string;
  module: string;
  title: string;
  duration: string;
  description: string;
  href: string;
  actionLabel: string;
  icon: any;
}

const LESSONS: TutorialLesson[] = [
  {
    id: "m1-edital",
    module: "Módulo 1 • Primeiros Passos",
    title: "Escolha seu concurso ou envie seu edital em PDF",
    duration: "2 min",
    description:
      "Selecione um concurso já processado no catálogo ou suba seu PDF. A OLIVIO AI extrai disciplinas, pesos e monta seu cronograma automaticamente.",
    href: "/concursos",
    actionLabel: "Ir para Concursos",
    icon: BookOpen,
  },
  {
    id: "m1-vertical",
    module: "Módulo 1 • Primeiros Passos",
    title: "Domine o Edital Verticalizado Vivo",
    duration: "2 min",
    description:
      "Acompanhe tópico por tópico o que já está no cronograma, quais assuntos estão abaixo de 60% de acerto e acione o Tutor Virtual em 1 clique.",
    href: "/edital-verticalizado",
    actionLabel: "Abrir Edital Verticalizado",
    icon: CheckCircle2,
  },
  {
    id: "m2-vademecum",
    module: "Módulo 2 • Legislação & Memorização",
    title: "Estude leis no Vade Mecum e crie Flashcards",
    duration: "3 min",
    description:
      "Leia CF/88, 8.112, 14.133, LGPD ou importe qualquer lei municipal/estadual. Marque artigos lidos, anote pegadinhas e transforme qualquer artigo em flashcard.",
    href: "/vade-mecum",
    actionLabel: "Abrir Vade Mecum",
    icon: Scale,
  },
  {
    id: "m2-fsrs",
    module: "Módulo 2 • Legislação & Memorização",
    title: "Flashcards com atalhos de teclado",
    duration: "3 min",
    description:
      "Use Espaço para virar o cartão e as teclas 1, 2, 3 ou 4 para avaliar. A revisão inteligente agenda cada flashcard no momento certo para você lembrar por mais tempo.",
    href: "/flashcards",
    actionLabel: "Abrir Flashcards",
    icon: Layers,
  },
  {
    id: "m3-erros",
    module: "Módulo 3 • Alta Performance",
    title: "Caderno de Erros Automático + Padrão da Banca",
    duration: "3 min",
    description:
      "Toda questão errada entra no Caderno de Erros. Refaça até dominar ou converta todos os erros em Flashcards com 1 clique.",
    href: "/caderno-erros",
    actionLabel: "Abrir Caderno de Erros",
    icon: RotateCcw,
  },
  {
    id: "m4-audio",
    module: "Módulo 4 • Estudo em Áudio e Voz",
    title: "Resumos em Áudio, Mapas Mentais e Tutor Virtual por Voz",
    duration: "3 min",
    description:
      "Ouça seus resumos em até 2.0x no trânsito, visualize-os como Mapa Mental Interativo e tire dúvidas falando no microfone com o Tutor Virtual.",
    href: "/resumos",
    actionLabel: "Explorar Resumos",
    icon: Headphones,
  },
];

export default function TutoriaisPage() {
  const [doneIds, setDoneIds] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = JSON.parse(localStorage.getItem("olivio-tutorials-done") || "[]");
        if (Array.isArray(saved)) setDoneIds(saved);
      } catch {
        // noop
      }
    }
  }, []);

  const toggleDone = (id: string) => {
    setDoneIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (typeof window !== "undefined") {
        localStorage.setItem("olivio-tutorials-done", JSON.stringify(next));
      }
      return next;
    });
  };

  const pct = Math.round((doneIds.length / LESSONS.length) * 100);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-forest text-gold border border-gold px-3 py-1 mb-2" style={{ width: "fit-content" }}>
          <PlayCircle className="w-3.5 h-3.5" />
          <span>CENTRAL DE TUTORIAIS • GUIA RÁPIDO</span>
        </div>
        <h1 className="h4 fw-extrabold text-cream mb-1">
          Domine todas as ferramentas da <span className="text-gold">OLIVIO AI</span> em 15 minutos
        </h1>
        <p className="small text-cream opacity-75 mb-3">
          Siga o roteiro abaixo e marque cada etapa concluída para extrair o máximo da sua preparação.
        </p>
        <div className="d-flex justify-content-between small fw-bold mb-1">
          <span className="text-gold-light">Seu Progresso no Guia</span>
          <span>
            {doneIds.length} de {LESSONS.length} concluídos ({pct}%)
          </span>
        </div>
        <div className="progress bg-navy-deep" style={{ height: "8px" }}>
          <div className="progress-bar bg-emerald" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="row g-3">
        {LESSONS.map((lesson) => {
          const Icon = lesson.icon;
          const isDone = doneIds.includes(lesson.id);
          return (
            <div className="col-12 col-md-6" key={lesson.id}>
              <div
                className={`card h-100 rounded-4 p-4 shadow-sm border ${
                  isDone ? "bg-success bg-opacity-10 border-success" : "bg-white border-gold"
                }`}
              >
                <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                  <span className="badge bg-cream text-navy border border-gold" style={{ fontSize: "10px" }}>
                    {lesson.module}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleDone(lesson.id)}
                    className={`btn btn-sm rounded-pill fw-bold d-inline-flex align-items-center gap-1 ${
                      isDone ? "btn-success" : "btn-outline-secondary"
                    }`}
                    style={{ fontSize: "11px" }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isDone ? "Concluído" : "Marcar visto"}</span>
                  </button>
                </div>

                <div className="d-flex align-items-center gap-2 mb-2">
                  <div
                    className="rounded-3 bg-navy text-gold border border-gold d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: "36px", height: "36px" }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="h6 fw-extrabold text-navy mb-0">{lesson.title}</h2>
                    <small className="text-secondary">{lesson.duration} de leitura/prática</small>
                  </div>
                </div>

                <p className="small text-secondary mb-3 flex-grow-1">{lesson.description}</p>

                <div>
                  <Link
                    href={lesson.href}
                    className="btn btn-sm btn-gold text-navy fw-extrabold d-inline-flex align-items-center gap-1"
                  >
                    <span>{lesson.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card bg-forest text-cream border border-gold rounded-4 p-4 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-3">
          <Sparkles className="w-6 h-6 text-gold flex-shrink-0" />
          <div>
            <div className="fw-extrabold">Dica Pro: use Ctrl+K em qualquer tela</div>
            <div className="small text-cream opacity-80">
              Abra a busca rápida global para saltar instantaneamente entre Vade Mecum, Caderno de Erros, Tutor Virtual e Simulados Inteligentes.
            </div>
          </div>
        </div>
        <Link href="/tutor" className="btn btn-gold text-navy fw-extrabold flex-shrink-0">
          Falar com o Tutor Virtual →
        </Link>
      </div>
    </div>
  );
}
