import { classificarErroBanco } from "./errorHandler";

const MARCA_MENSAGEM_SEGURA = "__mensagem_segura__";

/**
 * Erro escrito por nós, cuja mensagem pode aparecer na tela.
 * Use apenas para validações locais. Erros do banco nunca devem usar isto:
 * passe-os direto por mensagemErroSegura.
 */
export function erroLocal(mensagem: string): Error {
  const erro = new Error(mensagem);
  Object.defineProperty(erro, MARCA_MENSAGEM_SEGURA, { value: true, enumerable: false });
  return erro;
}

/** Diz se a mensagem deste erro foi escrita por nós e pode ser exibida. */
export function ehMensagemSegura(erro: unknown): boolean {
  return (
    typeof erro === "object" &&
    erro !== null &&
    (erro as Record<string, unknown>)[MARCA_MENSAGEM_SEGURA] === true
  );
}

/**
 * Mensagem exibível para qualquer erro.
 *
 * A mensagem crua do banco nunca aparece na tela: ela revela nomes de funções,
 * tabelas, colunas e o estado do schema. Erros que reconhecemos viram uma frase
 * fixa em português; os demais viram o fallback informado.
 */
export function mensagemErroSegura(
  erro: unknown,
  fallback = "Não foi possível concluir a operação. Tente novamente.",
): string {
  if (ehMensagemSegura(erro) && erro instanceof Error && erro.message.trim()) {
    return erro.message;
  }

  const { code, userMessage } = classificarErroBanco(erro);
  return code ? userMessage : fallback;
}
