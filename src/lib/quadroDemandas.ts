import { differenceInCalendarDays } from "date-fns";

export const COLUNAS_QUADRO = ["Pendente", "Em Andamento", "Concluída"] as const;
export type ColunaQuadro = (typeof COLUNAS_QUADRO)[number];
export type DestinoQuadro = ColunaQuadro | "Cancelada";

/** Coluna do quadro para um status; canceladas não aparecem no quadro. */
export function colunaDoStatus(status: string | null | undefined): ColunaQuadro | null {
  if (!status) return "Pendente";
  return (COLUNAS_QUADRO as readonly string[]).includes(status) ? (status as ColunaQuadro) : null;
}

/** Retorna o novo status ao soltar um card, ou null quando nada muda. */
export function novoStatusAoSoltar(statusAtual: string | null | undefined, destino: DestinoQuadro): DestinoQuadro | null {
  const origem = colunaDoStatus(statusAtual);
  if (origem === null || origem === destino) return null;
  return destino;
}

export type TomPrazo = "atrasada" | "hoje" | "breve" | "ok" | "concluida";

export function rotuloPrazo(prazo: string | null, status: string | null, agora: Date = new Date()): { texto: string; tom: TomPrazo } | null {
  if (!prazo) return null;
  if (status === "Cancelada") return null;
  const dias = differenceInCalendarDays(new Date(prazo), agora);
  if (status === "Concluída") return { texto: "Concluída", tom: "concluida" };
  if (dias < 0) return { texto: `Atrasada ${-dias}d`, tom: "atrasada" };
  if (dias === 0) return { texto: "Vence hoje", tom: "hoje" };
  if (dias === 1) return { texto: "Amanhã", tom: "breve" };
  return { texto: `Em ${dias} dias`, tom: "ok" };
}
