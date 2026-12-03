export const FILTRO_NULO = "__COLUMN_NULL__";
export const FILTRO_VAZIO = "__COLUMN_EMPTY__";
export const FILTRO_PREENCHIDO = "__COLUMN_FILLED__";
export const FILTRO_EM_BRANCO = "__COLUMN_BLANK__";

export interface OpcaoColuna { value: string; label: string }

/** Preserve o valor original: diferenças de caixa também existem no banco. */
export function valoresUnicosColuna(valores: unknown[], incluirVazios = true): OpcaoColuna[] {
  const opcoes = new Map<string, string>();
  for (const valor of valores) {
    if (valor === undefined) continue;
    if (valor === null) {
      if (incluirVazios) opcoes.set(FILTRO_NULO, "Não informado");
    } else if (valor === "") {
      if (incluirVazios) opcoes.set(FILTRO_VAZIO, "Vazio");
    } else {
      opcoes.set(String(valor), typeof valor === "boolean" ? (valor ? "Sim" : "Não") : String(valor));
    }
  }
  return [...opcoes].map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { numeric: true }));
}

interface ConsultaFiltro<Q> {
  eq: (campo: string, valor: string) => Q;
  is: (campo: string, valor: null) => Q;
  /** Presente nas consultas do Supabase; usada quando o filtro tem mais de uma opção. */
  in?: (campo: string, valores: readonly string[]) => Q;
}

interface ConsultaPreenchimento<Q> {
  or: (expressao: string) => Q;
  not: (campo: string, operador: "is", valor: null) => Q;
  neq: (campo: string, valor: string) => Q;
}

/** Vazio inclui tanto NULL quanto string vazia; preenchido exclui ambos. */
export function aplicarFiltroPreenchimento<Q extends ConsultaPreenchimento<Q>>(q: Q, campo: string, valor?: string): Q {
  if (valor === FILTRO_EM_BRANCO) return q.or(`${campo}.is.null,${campo}.eq.`);
  if (valor === FILTRO_PREENCHIDO) return q.not(campo, "is", null).neq(campo, "");
  return q;
}

/** Valor real do banco: "Não informado" e "Vazio" viram predicados, não texto. */
function valorRealDoFiltro(valor: string): string {
  return valor === FILTRO_VAZIO ? "" : valor;
}

export function aplicarFiltroColuna<Q extends ConsultaFiltro<Q>>(
  q: Q,
  campo: string,
  valor?: string | string[],
): Q {
  const valores = Array.isArray(valor) ? valor.filter(Boolean) : valor ? [valor] : [];
  if (valores.length === 0) return q;
  if (valores.length === 1) {
    const unico = valores[0];
    if (unico === FILTRO_NULO) return q.is(campo, null);
    return q.eq(campo, valorRealDoFiltro(unico));
  }
  const reais = valores.filter((v) => v !== FILTRO_NULO).map(valorRealDoFiltro);
  if (reais.length === 0) return q.is(campo, null);
  const comOr = q as Q & { or?: (f: string) => Q };
  if (reais.length < valores.length && comOr.or) {
    const lista = reais.map((v) => `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",");
    const col = /^[a-z_][a-z0-9_]*$/.test(campo) ? campo : `"${campo}"`;
    return comOr.or(`${col}.is.null,${col}.in.(${lista})`);
  }
  return q.in ? q.in(campo, reais) : q.eq(campo, reais[0]);
}