"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Flame, Trophy } from "lucide-react";
import { fetchApi } from "@/lib/api";

interface RankEntry {
  position: number | null;
  display_name: string;
  total_answered: number;
  total_correct: number;
  accuracy_pct: number;
  score: number;
  is_me: boolean;
}

interface RankingResponse {
  month_label: string;
  resets_note: string;
  top_students: RankEntry[];
  my_rank: RankEntry;
}

export function RankingWidget() {
  const [ranking, setRanking] = useState<RankingResponse | null>(null);

  useEffect(() => {
    fetchApi<RankingResponse>("/analytics/ranking")
      .then(setRanking)
      .catch(() => {});
  }, []);

  const medalFor = (pos: number | null) => {
    if (pos === 1) return "🥇";
    if (pos === 2) return "🥈";
    if (pos === 3) return "🥉";
    return pos ? `#${pos}` : "—";
  };

  return (
    <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h3 className="h6 fw-extrabold text-navy mb-0 d-flex align-items-center gap-2">
            <Trophy className="w-4 h-4 text-gold" />
            Ranking do Mês ({ranking?.month_label || "--"})
          </h3>
          <small className="text-secondary" style={{ fontSize: "11px" }}>
            {ranking?.resets_note || "Reinicia todo dia 1º do mês"} • Baseado em questões respondidas
          </small>
        </div>
        <Link
          href="/questoes"
          className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
        >
          <span>Subir no Ranking</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {!ranking || ranking.top_students.length === 0 ? (
        <div className="p-3 rounded-3 bg-cream text-center small text-secondary">
          Responda questões este mês para inaugurar o pódio do Ranking OLIVIO AI!
        </div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {ranking.top_students.slice(0, 5).map((st) => (
            <div
              key={`${st.position}-${st.display_name}`}
              className={`d-flex align-items-center justify-content-between p-2.5 px-3 rounded-3 border ${
                st.is_me ? "bg-navy text-cream border-gold" : "bg-cream text-charcoal border-light"
              }`}
            >
              <div className="d-flex align-items-center gap-2">
                <span className="fw-extrabold" style={{ minWidth: "28px" }}>
                  {medalFor(st.position)}
                </span>
                <span className={`small fw-bold ${st.is_me ? "text-gold" : "text-navy"}`}>
                  {st.display_name} {st.is_me ? "(Você)" : ""}
                </span>
              </div>
              <div className="d-flex align-items-center gap-3 small">
                <span className={st.is_me ? "text-cream opacity-85" : "text-secondary"}>
                  {st.total_answered}q · {st.accuracy_pct}%
                </span>
                <span className={`badge rounded-pill ${st.is_me ? "bg-gold text-navy" : "bg-navy text-gold"}`}>
                  {st.score} pts
                </span>
              </div>
            </div>
          ))}

          {ranking.my_rank && (!ranking.my_rank.position || ranking.my_rank.position > 5) && (
            <div className="mt-1 pt-2 border-top d-flex align-items-center justify-content-between small text-navy fw-bold">
              <span className="d-flex align-items-center gap-1">
                <Flame className="w-4 h-4 text-gold" />
                Sua posição: {ranking.my_rank.position ? `#${ranking.my_rank.position}` : "Sem pontuação no mês"}
              </span>
              <span>
                {ranking.my_rank.total_answered}q · {ranking.my_rank.score} pts
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
