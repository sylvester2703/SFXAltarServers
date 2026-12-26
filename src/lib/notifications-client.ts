export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatParishWhatsAppMessage(params: {
  parishName?: string;
  title: string;
  body: string;
}): string {
  const header = `*${params.parishName ?? "St. Francis Xavier Church, Chinchwad"} — Altar Servers Ministry*`;
  return `${header}\n\n*${params.title}*\n${params.body}`;
}
