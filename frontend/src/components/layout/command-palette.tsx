"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  Compass,
  CreditCard,
  FileText,
  GraduationCap,
  Home,
  Layers,
  MessageSquareWarning,
  PenTool,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  Target,
  TrendingUp,
  UserCog,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

const COMMAND_ITEMS = [
  { name: "Painel Geral", href: "/dashboard", group: "Principal", icon: Home },
  { name: "Concursos Disponíveis", href: "/concursos", group: "Principal", icon: GraduationCap },
  { name: "Meu Cronograma", href: "/cronograma", group: "Principal", icon: Calendar },
  { name: "Edital Verticalizado Vivo", href: "/edital-verticalizado", group: "Principal", icon: CheckCircle2 },
  { name: "Biblioteca & Editais", href: "/biblioteca", group: "Principal", icon: BookOpen },
  { name: "Vade Mecum (Legislação Interativa)", href: "/vade-mecum", group: "Ferramentas", icon: Scale },
  { name: "Caderno de Erros Automático", href: "/caderno-erros", group: "Ferramentas", icon: RotateCcw },
  { name: "Banco de Questões & Treino IA", href: "/questoes", group: "Ferramentas", icon: CheckCircle2 },
  { name: "Simulados Cronometrados & Adaptativos", href: "/simulados", group: "Ferramentas", icon: Award },
  { name: "Cartões de Memorização (FSRS)", href: "/flashcards", group: "Ferramentas", icon: Layers },
  { name: "Resumos Práticos", href: "/resumos", group: "Ferramentas", icon: FileText },
  { name: "Redação & Discursivas", href: "/redacao", group: "Ferramentas", icon: PenTool },
  { name: "Professor Particular (Tutor IA)", href: "/tutor", group: "Inteligência Artificial", icon: Sparkles },
  { name: "Central de Estudos (Agentes)", href: "/agentes", group: "Inteligência Artificial", icon: Bot },
  { name: "Inteligência da Banca", href: "/inteligencia-banca", group: "Estratégia", icon: Compass },
  { name: "Estudar no Padrão da Banca", href: "/estudar-banca", group: "Estratégia", icon: Target },
  { name: "Meu Desempenho & Previsão", href: "/desempenho", group: "Conta", icon: TrendingUp },
  { name: "Perfil, Metas Diárias & Senha", href: "/perfil", group: "Conta", icon: UserCog },
  { name: "Assinatura & Cotas de IA", href: "/assinatura", group: "Conta", icon: CreditCard },
  { name: "Central de Tutoriais", href: "/tutoriais", group: "Conta", icon: BookOpen },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
        else window.dispatchEvent(new CustomEvent("olivio:open-command-palette"));
      }
      if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = COMMAND_ITEMS.filter(
    (it) =>
      !q ||
      it.name.toLowerCase().includes(q) ||
      it.group.toLowerCase().includes(q) ||
      it.href.toLowerCase().includes(q)
  );

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-start justify-content-center pt-5 px-3"
      style={{ backgroundColor: "rgba(10, 20, 35, 0.65)", zIndex: 2000 }}
      onClick={onClose}
    >
      <div
        className="card bg-white border-2 border-gold rounded-4 shadow-lg w-100 overflow-hidden"
        style={{ maxWidth: "560px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="d-flex align-items-center gap-2 px-3 py-2.5 border-bottom bg-navy text-cream">
          <Search className="w-4 h-4 text-gold" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ir para página, ferramenta, Vade Mecum, Caderno de Erros..."
            className="form-control form-control-sm bg-transparent border-0 text-cream shadow-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-link text-cream p-0"
            aria-label="Fechar busca rápida"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="list-group list-group-flush" style={{ maxHeight: "360px", overflowY: "auto" }}>
          {filtered.length === 0 ? (
            <div className="p-4 text-center small text-secondary">
              Nenhum atalho encontrado para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    onClose();
                    setQuery("");
                    router.push(item.href);
                  }}
                  className="list-group-item list-group-item-action d-flex align-items-center justify-content-between px-3 py-2.5"
                >
                  <span className="d-flex align-items-center gap-2 small fw-semibold text-navy">
                    <Icon className="w-4 h-4 text-gold" />
                    {item.name}
                  </span>
                  <span className="badge bg-cream text-secondary border" style={{ fontSize: "10px" }}>
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function FeedbackModal({
  open,
  onClose,
  currentPath,
}: {
  open: boolean;
  onClose: () => void;
  currentPath: string;
}) {
  const [category, setCategory] = useState("bug");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentMsg, setSentMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetchApi<{ message: string }>("/analytics/feedback", {
        method: "POST",
        body: JSON.stringify({
          page_path: currentPath || "/dashboard",
          category,
          message,
        }),
      });
      setSentMsg(res.message);
      setMessage("");
      setTimeout(() => {
        setSentMsg(null);
        onClose();
      }, 1600);
    } catch {
      setSentMsg("Erro ao enviar relato. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
      style={{ backgroundColor: "rgba(10, 20, 35, 0.65)", zIndex: 2010 }}
      onClick={onClose}
    >
      <div
        className="card bg-white border-2 border-gold rounded-4 shadow-lg w-100 overflow-hidden"
        style={{ maxWidth: "460px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-header bg-navy text-cream d-flex align-items-center justify-content-between py-3 px-4">
          <span className="fw-extrabold small d-flex align-items-center gap-2">
            <MessageSquareWarning className="w-4 h-4 text-gold" />
            Relatar Problema ou Sugestão
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-link text-cream p-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 d-flex flex-column gap-3">
          {sentMsg ? (
            <div className="alert alert-success small fw-bold mb-0">{sentMsg}</div>
          ) : (
            <>
              <div>
                <label className="form-label small fw-bold text-navy">Tipo</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="form-select form-select-sm"
                >
                  <option value="bug">Problema técnico / Erro na tela</option>
                  <option value="content">Sugestão de lei ou conteúdo</option>
                  <option value="feature">Ideia de nova ferramenta</option>
                </select>
              </div>
              <div>
                <label className="form-label small fw-bold text-navy">Mensagem</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Descreva o que aconteceu ou o que podemos melhorar..."
                  className="form-control form-control-sm"
                />
                <small className="text-secondary" style={{ fontSize: "11px" }}>
                  Página atual: <code>{currentPath}</code>
                </small>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" onClick={onClose} className="btn btn-sm btn-outline-secondary">
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-sm btn-gold text-navy fw-bold px-3"
                >
                  {submitting ? "Enviando..." : "Enviar Relato"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
