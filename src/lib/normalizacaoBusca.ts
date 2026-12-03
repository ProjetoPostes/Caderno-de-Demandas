/** Normalização de números de obra e CPF digitados em buscas e filtros. */

/** Remove zeros à esquerda quando o texto é só número (com espaços em volta). */
export function normalizarNumeroObra(valor: string): string {
  const t = valor.trim();
  if (!/^\d+$/.test(t)) return t;
  return t.replace(/^0+(?=\d)/, "");
}

/** Texto parece CPF: só dígitos e pontuação, com ao menos 3 dígitos. */
export function pareceCpf(valor: string): boolean {
  const t = valor.trim();
  return /^[\d.\-/\s]+$/.test(t) && t.replace(/\D/g, "").length >= 3;
}

/** Formas em que o mesmo CPF pode estar gravado: com/sem pontuação e com/sem zero à esquerda. */
export function variantesCpf(valor: string): string[] {
  const digitos = valor.replace(/\D/g, "");
  if (!digitos) return [];
  const semZero = digitos.replace(/^0+(?=\d)/, "");
  const set = new Set<string>([digitos, semZero]);
  if (digitos.length <= 11) {
    const onze = digitos.padStart(11, "0");
    set.add(onze);
    set.add(`${onze.slice(0, 3)}.${onze.slice(3, 6)}.${onze.slice(6, 9)}-${onze.slice(9)}`);
  }
  return [...set];
}

/** Trecho de CPF para busca parcial: só dígitos, sem zeros iniciais. */
export function trechoCpf(valor: string): string {
  return valor.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
}

/** Compara um CPF gravado com o texto digitado, ignorando pontuação e zeros iniciais. */
export function cpfContem(cpfGravado: string | null | undefined, busca: string): boolean {
  if (!cpfGravado) return false;
  const trecho = trechoCpf(busca);
  if (!trecho) return false;
  return trechoCpf(cpfGravado).includes(trecho);
}
