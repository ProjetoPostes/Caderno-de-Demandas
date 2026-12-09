import { RESULTADO_ENBPAR } from "@/lib/validacaoEnbparTxt";

/** Rótulo exibido para o status de validação (resultado_analise) de uma OS. */
export const rotuloStatusValidacao = (r: string | null | undefined) =>
  r === RESULTADO_ENBPAR
    ? RESULTADO_ENBPAR
    : r === "aprovado"
      ? "Aprovado"
      : r === "reprovado"
        ? "Não aprovado"
        : "Pendente";

/** Variante do Badge usada para o status de validação. */
export const varianteStatusValidacao = (
  r: string | null | undefined,
): "default" | "destructive" | "secondary" =>
  r === "aprovado" ? "default" : r === "reprovado" ? "destructive" : "secondary";

/** Classe extra que destaca o resultado "Cadastrar EnbPar". */
export const classeStatusValidacao = (r: string | null | undefined) =>
  r === RESULTADO_ENBPAR ? "bg-emerald-700 text-white" : undefined;
