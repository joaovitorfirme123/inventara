import { fmt, fmtSigned, norm } from "./divergencias";
import { parseInventoryDate } from "./inventory-date";
import type { SavedAnalysis } from "./divergencias-storage";

export type HistoryPoint = {
  analysisId: string;
  analysisName: string;
  inventoryDate: string | null;
  sortTime: number;
  frozen: number;
  counted: number;
  diff: number;
  cost: number | null;
};

export type ProductHistory = {
  cod: string;
  plu: string | null;
  description: string;
  points: HistoryPoint[];
};

/** Junta o histórico por produto (código de barras) a partir das análises salvas. Ordem: da mais antiga para a mais nova. */
export function buildProductHistories(analyses: SavedAnalysis[], query: string, limit = 20): ProductHistory[] {
  const q = norm(query.trim());
  if (!q) return [];
  const byCod = new Map<string, ProductHistory>();
  for (const analysis of analyses) {
    const parsed = parseInventoryDate(analysis.inventoryDate);
    const sortTime = parsed ? parsed.getTime() : new Date(analysis.savedAt).getTime();
    const seen = new Set<string>();
    for (const item of analysis.dataset.items) {
      const haystack = norm(`${item.cod} ${item.plu ?? ""} ${item.desc}`);
      if (!haystack.includes(q)) continue;
      // Código repetido dentro da mesma análise é ambíguo: não soma nem escolhe, ignora a repetição.
      if (seen.has(item.cod)) continue;
      seen.add(item.cod);
      let history = byCod.get(item.cod);
      if (!history) {
        history = { cod: item.cod, plu: item.plu?.trim() || null, description: item.desc, points: [] };
        byCod.set(item.cod, history);
      }
      if (item.plu?.trim()) history.plu = item.plu.trim();
      history.description = item.desc || history.description;
      history.points.push({
        analysisId: analysis.id,
        analysisName: analysis.name,
        inventoryDate: analysis.inventoryDate ?? null,
        sortTime,
        frozen: item.cong,
        counted: item.inv,
        diff: item.div,
        cost: item.custoMedio ?? null,
      });
    }
  }
  const histories = [...byCod.values()];
  for (const history of histories) history.points.sort((a, b) => a.sortTime - b.sortTime);
  histories.sort((a, b) => a.description.localeCompare(b.description, "pt-BR"));
  return histories.slice(0, limit);
}

function label(point: HistoryPoint) {
  return point.inventoryDate ?? point.analysisName;
}

/**
 * Pistas por regra a partir do histórico. São sugestões do que conferir, nunca a causa.
 * Seguem o roteiro de investigação: falta, recontar primeiro; sobra, notas não lançadas;
 * falta depois de sobra, olhar a contagem anterior.
 */
export function buildHints(points: HistoryPoint[]): string[] {
  if (points.length === 0) return [];
  const hints: string[] = [];
  const last = points[points.length - 1];
  const previous = points.length > 1 ? points[points.length - 2] : null;

  if (last.diff < 0) {
    hints.push(`Falta de ${fmt(Math.abs(last.diff))} no último inventário (${label(last)}). Vale recontar primeiro para descartar erro de contagem.`);
  } else if (last.diff > 0) {
    hints.push(`Sobra de ${fmt(last.diff)} no último inventário (${label(last)}). Se entradas e saídas conferem no ERP, vale procurar notas ainda não lançadas.`);
  }

  if (previous && last.diff < 0 && previous.diff > 0) {
    hints.push(`Falta agora, depois de uma sobra de ${fmt(previous.diff)} em ${label(previous)}. Vale conferir a contagem anterior: a falta pode ter relação com aquela contagem.`);
  } else if (previous && last.diff > 0 && previous.diff < 0) {
    hints.push(`Sobra agora, depois de uma falta de ${fmt(Math.abs(previous.diff))} em ${label(previous)}. Vale conferir se a sobra compensa a falta anterior.`);
  }

  let streak = 0;
  for (let i = points.length - 1; i >= 0 && points[i].diff < 0; i--) streak++;
  if (streak >= 2) {
    hints.push(`Falta em ${streak} inventários seguidos. Vale recontar e conferir entradas e saídas do item no ERP.`);
  }

  const signs = points.map((p) => Math.sign(p.diff)).filter((s) => s !== 0);
  let flips = 0;
  for (let i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) flips++;
  if (signs.length >= 3 && flips >= 2) {
    hints.push(`O sinal da diferença alterna entre sobra e falta (${signs.length} inventários com diferença). Vale comparar as contagens lado a lado.`);
  }

  return hints;
}

export { fmtSigned };
