import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Converte datas ISO (YYYY-MM-DD ou YYYY-MM-DDTHH:mm:ss) para o formato brasileiro DD/MM/YYYY
 * sem deslocamento de fuso horário.
 */
export function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return "";
  const trimmed = String(dateStr).trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day}/${month}/${year}`;
  }
  return trimmed;
}

/**
 * Remove prefixos técnicos entre colchetes (ex: "[Específica Sociologia - Pág. 4] ")
 * do texto exibido em flashcards.
 */
export function cleanFlashcardText(text?: string | null): string {
  if (!text) return "";
  return String(text).replace(/^\s*\[[^\]]+\]\s*/g, "").trim();
}

/**
 * Gera um slug amigável para URLs de concursos (ex: "fundacao-liberato-professor-de-sociologia").
 */
export function slugifyExamTitle(title?: string | null, fallbackId?: string): string {
  if (!title) return fallbackId || "";
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallbackId || "";
}



