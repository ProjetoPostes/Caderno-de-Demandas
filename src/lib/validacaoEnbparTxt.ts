export const RESULTADO_ENBPAR = "Cadastrar EnbPar";

export function erroResultadoEnbpar(resultado: string | null, tranche: string | null | undefined): string | null {
  return resultado === RESULTADO_ENBPAR && !tranche?.trim()
    ? "Para selecionar 'Cadastrar EnbPar', a OS deve estar vinculada a uma tranche."
    : null;
}

export function ucsDoTxt(conteudo: string): string[] {
  return conteudo.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/).map(linha => linha.trim()).filter(Boolean);
}

export function conferirTxtUcs(conteudo: string, cadastradas: (string | null)[]) {
  const ucs = ucsDoTxt(conteudo);
  if (!ucs.length) return { ok: false, ucs, mensagem: "O TXT está vazio. Informe uma UC por linha." };
  const invalidas = ucs.filter(uc => !/^\d+$/.test(uc));
  if (invalidas.length) return { ok: false, ucs, mensagem: `Cada linha deve conter apenas o número da UC. Linhas inválidas: ${invalidas.join(", ")}` };
  const existentes = new Set(cadastradas.filter(Boolean).map(uc => uc!.trim()));
  const ausentes = [...new Set(ucs.filter(uc => !existentes.has(uc)))];
  return { ok: !ausentes.length, ucs, mensagem: ausentes.length
    ? `UCs não encontradas nas OSs desta obra: ${ausentes.join(", ")}`
    : `${ucs.length} de ${ucs.length} UCs conferidas com as OSs.` };
}

/** Nome do arquivo TXT: apenas o número da obra com um "0" no começo. */
export function nomeArquivoTxtUcs(numeroObra: string): string {
  return `0${numeroObra.trim().replace(/[^\w-]/g, "_")}.txt`;
}

export function baixarTxtUcs(conteudo: string, numeroObra: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivoTxtUcs(numeroObra);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Análises cujas UCs aparecem no TXT; essas OSs recebem TXT gerado = "Sim". */
export function analisesComUcNoTxt(conteudo: string, analises: { id_analise: number | string; numero_uc: string | null }[]) {
  const ucs = new Set(ucsDoTxt(conteudo));
  return analises.filter(a => a.numero_uc && ucs.has(a.numero_uc.trim())).map(a => a.id_analise);
}


export function gerarConteudoTxt(ucs: (string | null | undefined)[]): string {
  const selecionadas = [...new Set(ucs.map(uc => uc?.trim() ?? ""))];
  if (!selecionadas.length || selecionadas.some(uc => !/^\d+$/.test(uc))) {
    throw new Error("Selecione ao menos uma UC válida, contendo apenas números.");
  }
  return selecionadas.join("\r\n");
}

export function conferirSelecaoTxt(
  selecionadas: { id_analise: number; numero_uc: string | null }[],
  atuais: { id_analise: number; numero_uc: string | null }[],
): string {
  const mapa = new Map(atuais.map(a => [a.id_analise, a.numero_uc?.trim()]));
  if (selecionadas.some(a => !mapa.has(a.id_analise) || mapa.get(a.id_analise) !== a.numero_uc?.trim())) {
    throw new Error("As UCs ou OSs selecionadas foram alteradas. Feche e abra a seleção novamente.");
  }
  return gerarConteudoTxt(selecionadas.map(a => a.numero_uc));
}
