import { normalizarNumeroObra } from "./normalizacaoBusca";

export type ModoListaDemanda = "nenhum" | "os" | "obra";

/** Valida e normaliza lista colada (uma por linha ou separada por vírgula/ponto e vírgula/espaço). */
export function parsearListaDemanda(
  texto: string,
  tipo: "os" | "obra",
): { validos: string[]; invalidos: string[] } {
  const tokens = texto.split(/[\r\n,;\t\s]+/).map((s) => s.trim()).filter(Boolean);
  const validos = new Set<string>();
  const invalidos = new Set<string>();
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) {
      invalidos.add(token);
      continue;
    }
    const normalizado = normalizarNumeroObra(token);
    const numero = Number(normalizado);
    if (!Number.isSafeInteger(numero) || numero <= 0) {
      invalidos.add(token);
      continue;
    }
    validos.add(tipo === "os" ? String(numero) : normalizado);
  }
  return { validos: [...validos], invalidos: [...invalidos] };
}

/** Monta o título padrão quando o usuário deixa o título em branco. */
export function montarTituloDemanda(tipo: "os" | "obra", itens: string[]): string {
  const label = tipo === "os" ? "OS" : "Obra";
  const preview = itens.slice(0, 5).join(", ");
  const sufixo = itens.length > 5 ? ` e mais ${itens.length - 5}` : "";
  return `Tratativa de ${label}: ${preview}${sufixo}`;
}

/** Grava a descrição no mesmo formato de Enviar para Tratativa, compatível com conclusão e Envio de carta. */
export function montarDescricaoDemanda(
  modo: ModoListaDemanda,
  itens: string[],
  observacao?: string | null,
): string | null {
  const obs = observacao?.trim() ?? "";
  if (modo === "nenhum" || itens.length === 0) return obs || null;
  const label = modo === "os" ? "OSs" : "Obras";
  const base = `**${label} para tratativa:**\n${itens.join(", ")}`;
  return obs ? `${base}\n\n**Observação:**\n${obs}` : base;
}

/** Reabre uma descrição estruturada para edição sem perder os itens nem a observação. */
export function extrairEdicaoDemanda(descricao: string | null | undefined): {
  modo: ModoListaDemanda;
  listaTexto: string;
  observacao: string;
} {
  const texto = descricao ?? "";
  const matchOs = texto.match(/^\*{0,2}OSs? para tratativa:\*{0,2}\s*([^\n]+)/i);
  const matchObra = texto.match(/^\*{0,2}Obras? para tratativa:\*{0,2}\s*([^\n]+)/i);
  const match = matchOs ?? matchObra;
  if (!match) return { modo: "nenhum", listaTexto: "", observacao: texto };
  const modo: ModoListaDemanda = matchOs ? "os" : "obra";
  const itens = match[1].split(",").map((s) => s.trim()).filter(Boolean);
  const obsMatch = texto.match(/\*{0,2}Observação:\*{0,2}\s*\n?([\s\S]*)$/i);
  return {
    modo,
    listaTexto: itens.join("\n"),
    observacao: obsMatch ? obsMatch[1].trim() : "",
  };
}

/** Números de obra listados em "**Obras para tratativa:**". */
export const extractNumObras = (descricao: string): string[] => {
  const match = descricao.match(/\*{0,2}Obras? para tratativa:\*{0,2}\s*([^\n]+)/i);
  if (!match) return [];
  return match[1].split(",").map((n) => n.trim()).filter(Boolean);
};

/** Números de OS listados em "**OSs para tratativa:**"; descrições antigas caem nos números soltos do texto. */
export const extractNumos = (descricao: string): number[] => {
  const match = descricao.match(/\*{0,2}OSs? para tratativa:\*{0,2}\s*([\d,\s]+)/i);
  if (match) {
    return match[1]
      .split(",")
      .map((n) => parseInt(n.trim()))
      .filter((n) => !isNaN(n));
  }
  // Demandas enviadas "Por Obra" não devem ter números de obra tratados como OS
  if (/\*{0,2}Obras? para tratativa:\*{0,2}/i.test(descricao)) return [];
  const allNumbers = descricao.match(/\b\d{1,9}\b/g);
  if (allNumbers) return allNumbers.map((n) => parseInt(n)).filter((n) => !isNaN(n));
  return [];
};

/** Números de OS explícitos da demanda (somente envio "Por OS" ou campo num_os). */
export const extractNumosExplicitos = (descricao: string): number[] => {
  const match = descricao.match(/\*{0,2}OSs? para tratativa:\*{0,2}\s*([\d,\s]+)/i);
  if (!match) return [];
  return Array.from(
    new Set(
      match[1]
        .split(",")
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => !isNaN(n)),
    ),
  );
};

export interface DemandaConclusao {
  tipo_demanda: string;
  tipo_carta: string | null;
  descricao: string | null;
  num_obra?: string | number | null;
  num_os?: number | null;
}

/** OSs elegíveis para a aba de seleção no modal (somente "Envio de carta" enviado "Por OS"). */
export function ossSelecionaveisDemanda(demanda: DemandaConclusao): number[] {
  if (demanda.tipo_demanda !== "Envio de carta") return [];
  return ossVinculadasDemanda(demanda);
}

/** Todas as OSs explícitas vinculadas à demanda, independente do tipo de demanda. */
export function ossVinculadasDemanda(demanda: DemandaConclusao): number[] {
  const descricao = demanda.descricao ?? "";
  const daDescricao = extractNumosExplicitos(descricao);
  if (daDescricao.length > 0) return daDescricao;
  if (/\*{0,2}Obras? para tratativa:\*{0,2}/i.test(descricao)) return [];
  return demanda.num_os ? [demanda.num_os] : [];
}

/** Todas as obras vinculadas à demanda, sem repetição. */
export function obrasVinculadasDemanda(demanda: DemandaConclusao): string[] {
  const brutas = [
    ...extractNumObras(demanda.descricao ?? ""),
    ...(demanda.num_obra ? [String(demanda.num_obra)] : []),
  ];
  return Array.from(new Set(brutas.map((n) => normalizarNumeroObra(n)).filter(Boolean)));
}

/** Indica se a demanda deve exibir a aba de OSs e exigir ao menos 1 OS marcada ao concluir pelo modal. */
export function exigeSelecaoOs(demanda: DemandaConclusao): boolean {
  return ossSelecionaveisDemanda(demanda).length > 0;
}

/** O que a conclusão grava: OSs que recebem a carta (só em "Envio de carta" com tipo de carta) e obras que mudam de responsável. */
export function alvosConclusao(
  demanda: DemandaConclusao,
  numosSelecionados?: number[],
): { numos: number[]; numObras: string[] } {
  const descricao = demanda.descricao ?? "";
  const comCarta = demanda.tipo_demanda === "Envio de carta" && !!demanda.tipo_carta;
  const numObras = [...extractNumObras(descricao), ...(demanda.num_obra ? [String(demanda.num_obra)] : [])];
  if (!comCarta) {
    return { numos: [], numObras: Array.from(new Set(numObras)) };
  }
  if (numosSelecionados !== undefined) {
    const unicas = Array.from(new Set(numosSelecionados.filter((n) => Number.isFinite(n))));
    return { numos: unicas, numObras: Array.from(new Set(numObras)) };
  }
  const daDescricao = descricao ? extractNumos(descricao) : [];
  const todasOs = daDescricao.length > 0 ? daDescricao : demanda.num_os ? [demanda.num_os] : [];
  return { numos: Array.from(new Set(todasOs)), numObras: Array.from(new Set(numObras)) };
}

const CHAVE_SELECAO_RETORNO = "lpt_demanda_oss_selecionadas_retorno";

function obterStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  try {
    return typeof sessionStorage !== "undefined" ? sessionStorage : null;
  } catch {
    return null;
  }
}

function lerMapaSelecao(storage: Storage | null): Record<string, number[]> {
  if (!storage) return {};
  try {
    const bruto = storage.getItem(CHAVE_SELECAO_RETORNO);
    if (!bruto) return {};
    const parsed = JSON.parse(bruto);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** Guarda temporariamente as OSs marcadas antes de sair da demanda para a análise. */
export function salvarSelecaoRetornoDemanda(demandaId: string, selecionadas: number[], storage?: Storage | null): void {
  const st = obterStorage(storage);
  if (!st || !demandaId) return;
  try {
    const mapa = lerMapaSelecao(st);
    mapa[demandaId] = Array.from(new Set(selecionadas.filter((n) => Number.isFinite(n))));
    st.setItem(CHAVE_SELECAO_RETORNO, JSON.stringify(mapa));
  } catch {
    // ignora falha de armazenamento do navegador
  }
}

/** Recupera as OSs marcadas ao retornar da análise; retorna null quando não há retorno salvo. */
export function lerSelecaoRetornoDemanda(demandaId: string, validas: number[], storage?: Storage | null): number[] | null {
  const st = obterStorage(storage);
  if (!st || !demandaId) return null;
  const mapa = lerMapaSelecao(st);
  if (!(demandaId in mapa) || !Array.isArray(mapa[demandaId])) return null;
  const permitidas = new Set(validas);
  return Array.from(new Set(mapa[demandaId].filter((n) => permitidas.has(n))));
}

/** Limpa a seleção temporária ao fechar, abrir pelo quadro, concluir ou cancelar a demanda. */
export function limparSelecaoRetornoDemanda(demandaId?: string, storage?: Storage | null): void {
  const st = obterStorage(storage);
  if (!st) return;
  try {
    if (!demandaId) {
      st.removeItem(CHAVE_SELECAO_RETORNO);
      return;
    }
    const mapa = lerMapaSelecao(st);
    if (!(demandaId in mapa)) return;
    delete mapa[demandaId];
    if (Object.keys(mapa).length === 0) st.removeItem(CHAVE_SELECAO_RETORNO);
    else st.setItem(CHAVE_SELECAO_RETORNO, JSON.stringify(mapa));
  } catch {
    // ignora falha de armazenamento do navegador
  }
}
