
export const TRANCHE_OPCOES = [
  null,
  "7ª Tranche",
  "8ª Tranche",
  "9ª Tranche",
  "10ª Tranche",
] as const;

export type Tranche = (typeof TRANCHE_OPCOES)[number];

const PERFIS_QUE_ALTERAM_TRANCHE = ["admin", "operador_chefe", "operador"];

/** Administrador, operador chefe e operador alteram a Tranche da OS; consultor só visualiza. */
export function podeAlterarTranche(perfis: readonly string[]): boolean {
  return perfis.some((perfil) => PERFIS_QUE_ALTERAM_TRANCHE.includes(perfil));
}

export type StatusTranche =
  | "sem_prioritario"
  | "divergente"
  | "limite"
  | "ok";

export interface ResultadoTranche {
  status: StatusTranche;
  bloqueia: boolean;
  mensagem: string;
}

/**
 * Normaliza a tranche para comparação.
 * null, undefined e string vazia são considerados equivalentes.
 */
const norm = (t: string | null | undefined): string =>
  (t ?? "").trim().toLowerCase();

/**
 * Retorna o nome amigável da tranche.
 */
const nomeTranche = (t: string | null | undefined): string =>
  t?.trim() || "Sem tranche";

/**
 * Valida a alteração de tranche de uma OS contra o Prioritário.
 *
 * @param selecionada Tranche que será atribuída à OS.
 * @param tranchesPrioritario Tranches dos registros do CPF no Prioritário.
 * @param outrasOsNaTranche Quantidade de outras OS do mesmo cliente
 * que já estão na tranche selecionada, excluindo a OS atual.
 */
export function avaliarTranche(
  selecionada: string | null,
  tranchesPrioritario: (string | null)[],
  outrasOsNaTranche: number,
): ResultadoTranche {

  const trancheNome = nomeTranche(selecionada);

  // CPF não consta no Prioritário.
  if (tranchesPrioritario.length === 0) {
    return {
      status: "sem_prioritario",
      bloqueia: false,
      mensagem:
        "Atenção: este CPF não consta no Prioritário. A alteração é permitida.",
    };
  }

  // Conta quantos registros do CPF existem na tranche selecionada.
  // Também considera registros com tranche null.
  const vagas = tranchesPrioritario.filter(
    (t) => norm(t) === norm(selecionada)
  ).length;

  // A tranche selecionada não existe nos registros do Prioritário.
  if (vagas === 0) {
    const outras = [
      ...new Set(tranchesPrioritario.map((t) => nomeTranche(t))),
    ].join(", ");

    return {
      status: "divergente",
      bloqueia: true,
      mensagem: `O CPF consta no Prioritário apenas em: ${outras}. Não é permitido alterar para ${trancheNome}.`,
    };
  }

  // Verifica se o limite de OS para aquela tranche foi atingido.
  if (outrasOsNaTranche >= vagas) {
    return {
      status: "limite",
      bloqueia: true,
      mensagem: `Este CPF já possui ${outrasOsNaTranche} OS(s) em ${trancheNome}, atingindo o limite de ${vagas} registro(s) no Prioritário.`,
    };
  }

  // Alteração permitida.
  return {
    status: "ok",
    bloqueia: false,
    mensagem: `Válido: ${outrasOsNaTranche + 1} de ${vagas} vaga(s) utilizada(s) em ${trancheNome}.`,
  };
}
