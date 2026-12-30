export function formatCleanTopicTitle(disciplineName: string, topicTitle: string): string {
  const cleanTopic = (topicTitle || "").trim();
  const cleanDisc = (disciplineName || "").trim();
  if (!cleanTopic) return "Tópico da sessão";
  if (!cleanDisc) return cleanTopic;
  const escaped = cleanDisc.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const stripped = cleanTopic.replace(new RegExp(`^${escaped}\\s*[:\\-–—]\\s*`, "i"), "").trim();
  return stripped || cleanTopic;
}

export function formatPlannedDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return "0 min";
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  return `${mins} min`;
}

export function computeSafePercentage(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return 0;
  const num = Math.max(0, Number(numerator) || 0);
  const den = Number(denominator) || 0;
  if (den <= 0) return 0;
  return Math.min(100, Math.round((num / den) * 100));
}
