/**
 * Guarda server-side para a Galeria do Design System MOY (/design-system).
 *
 * Regra de segurança (Etapa 06-C, Seção 24):
 * - A galeria NÃO pode ficar acessível em produção.
 * - O bloqueio NÃO depende de CSS, ocultação de links ou variáveis públicas NEXT_PUBLIC_*.
 * - Liberação exige flag explícita de servidor MOY_ENABLE_DESIGN_SYSTEM_GALLERY="true"
 *   ou execução local em NODE_ENV="development".
 */
export function isDesignSystemGalleryEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (env.MOY_ENABLE_DESIGN_SYSTEM_GALLERY === "true") {
    return true;
  }
  if (env.MOY_ENABLE_DESIGN_SYSTEM_GALLERY === "false") {
    return false;
  }
  return env.NODE_ENV === "development";
}
