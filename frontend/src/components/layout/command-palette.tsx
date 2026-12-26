"use client";

import { RefObject, useEffect, useRef, useState } from "react";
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
  { name: "Painel Geral", href: "/dashboard", group: "Planejamento", icon: Home },
  { name: "Concursos Disponíveis", href: "/concursos/disponiveis", group: "Planejamento", icon: GraduationCap },
  { name: "Meu Cronograma", href: "/cronograma", group: "Planejamento", icon: Calendar },
  { name: "Edital Verticalizado", href: "/edital-verticalizado", group: "Planejamento", icon: CheckCircle2 },
  { name: "Meus Materiais", href: "/biblioteca", group: "Planejamento", icon: BookOpen },
  { name: "Questões Comentadas", href: "/questoes", group: "Estudo e Prática", icon: CheckCircle2 },
  { name: "Simulados Cronometrados", href: "/simulados", group: "Estudo e Prática", icon: Award },
  { name: "Caderno de Erros", href: "/caderno-erros", group: "Estudo e Prática", icon: RotateCcw },
  { name: "Flashcards", href: "/flashcards", group: "Estudo e Prática", icon: Layers },
  { name: "Vade Mecum (Legislação)", href: "/vade-mecum", group: "Estudo e Prática", icon: Scale },
  { name: "Resumos Práticos", href: "/resumos", group: "Estudo e Prática", icon: FileText },
  { name: "Redação e Discursivas", href: "/redacao", group: "Estudo e Prática", icon: PenTool },
  { name: "Tutor Virtual (Chat e Estudo Guiado)", href: "/tutor", group: "Estudo e Prática", icon: Sparkles },
  { name: "Raio-X da Banca e Questões Inéditas", href: "/inteligencia-banca", group: "Estudo e Prática", icon: Compass },
  { name: "Meu Desempenho", href: "/desempenho", group: "Conta", icon: TrendingUp },
  { name: "Perfil & Metas", href: "/perfil", group: "Conta", icon: UserCog },
  { name: "Assinatura & Cotas", href: "/assinatura", group: "Conta", icon: CreditCard },
  { name: "Tutoriais", href: "/tutoriais", group: "Conta", icon: BookOpen },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

export function CommandPalette({ open, onClose, returnFocusRef }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const q = query.trim().toLowerCase();
  const filtered = COMMAND_ITEMS.filter(
    (it) =>
      !q ||
      it.name.toLowerCase().includes(q) ||
      it.group.toLowerCase().includes(q) ||
      it.href.toLowerCase().includes(q)
  );

  const handleClose = (restoreTriggerFocus = true) => {
    onClose();
    setQuery("");
    setActiveIndex(0);
    if (restoreTriggerFocus) {
      window.requestAnimationFrame(() => {
        const target = returnFocusRef?.current || previousFocusRef.current;
        if (target && typeof target.focus === "function") {
          target.focus();
        }
      });
    }
  };

  const handleNavigate = (href: string) => {
    handleClose(false);
    router.push(href);
    window.setTimeout(() => {
      const mainEl = document.getElementById("moy-main-content") || document.querySelector("main");
      if (mainEl && typeof (mainEl as HTMLElement).focus === "function") {
        (mainEl as HTMLElement).focus();
      }
    }, 120);
  };

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setActiveIndex(0);
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) handleClose();
        else window.dispatchEvent(new CustomEvent("olivio:open-command-palette"));
        return;
      }
      if (!open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose(true);
      } else if (e.key === "Tab") {
        const container = dialogRef.current;
        if (!container) return;
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'input:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!active || !container.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
        if (activeTag === "INPUT" || document.activeElement === dialogRef.current) {
          e.preventDefault();
          handleNavigate(filtered[activeIndex].href);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIndex, router]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida"
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-start justify-content-center pt-5 px-3"
      style={{ backgroundColor: "rgba(8, 20, 35, 0.65)", zIndex: 2000 }}
      onClick={() => handleClose(true)}
    >
      <div
        ref={dialogRef}
        className="card moy-surface-notice rounded-4 shadow-lg w-100 overflow-hidden"
        style={{ maxWidth: "560px", border: "1px solid rgba(234, 115, 26, 0.45)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="d-flex align-items-center gap-2 px-3 py-2.5 border-bottom bg-navy text-cream">
          <Search className="w-4 h-4 flex-shrink-0" style={{ color: "#EA731A" }} aria-hidden="true" />
          <input
            ref={inputRef}
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Pesquisar páginas e ferramentas"
            placeholder="Ir para página, ferramenta, Vade Mecum, Caderno de Erros..."
            className="form-control form-control-sm bg-transparent border-0 text-cream shadow-none"
            style={{ color: "#F4F1E8" }}
          />
          <button
            type="button"
            onClick={() => handleClose(true)}
            className="btn btn-sm btn-link text-cream p-1"
            aria-label="Fechar busca rápida"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          role="listbox"
          aria-label="Resultados da busca rápida"
          className="list-group list-group-flush"
          style={{ maxHeight: "360px", overflowY: "auto" }}
        >
          {filtered.length === 0 ? (
            <div className="p-4 text-center small text-secondary">
              Nenhum atalho encontrado para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.href}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleNavigate(item.href)}
                  className="list-group-item list-group-item-action d-flex align-items-center justify-content-between px-3 py-2.5"
                  style={
                    isSelected
                      ? {
                          backgroundColor: "rgba(234, 115, 26, 0.14)",
                          borderLeft: "3px solid #EA731A",
                        }
                      : { borderLeft: "3px solid transparent" }
                  }
                >
                  <span className="d-flex align-items-center gap-2 small fw-semibold text-navy">
                    <Icon className="w-4 h-4 flex-shrink-0" style={{ color: "#EA731A" }} aria-hidden="true" />
                    {item.name}
                  </span>
                  <span className="badge moy-surface-subtle rounded-pill" style={{ fontSize: "10.5px" }}>
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-3 py-2 border-top d-flex align-items-center justify-content-between small text-secondary" style={{ fontSize: "11px" }}>
          <span>Use ↑ ↓ para navegar • Enter para abrir • Esc para fechar</span>
          <span>MOY</span>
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
        className="card bg-white border-2 border-navy rounded-4 shadow-lg w-100 overflow-hidden"
        style={{ maxWidth: "460px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-header bg-navy text-cream d-flex align-items-center justify-content-between py-3 px-4">
          <span className="fw-extrabold small d-flex align-items-center gap-2">
            <MessageSquareWarning className="w-4 h-4 text-cream" />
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
                  className="btn btn-sm moy-btn-accent text-navy fw-bold px-3"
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
