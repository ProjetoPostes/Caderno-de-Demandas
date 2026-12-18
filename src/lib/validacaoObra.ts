/** Quantidades da obra são independentes das quantidades informadas nas OSs. */
export function quantidadeValidaObra(tipoId: string, quantidade: string): number | null {
  const valor = Number(quantidade.replace(",", "."));
  return tipoId && quantidade.trim() && Number.isFinite(valor) && valor > 0 ? valor : null;
}

export interface CamposValidacaoObra {
  tipo_atendimento: string | null;
  analise_obra: string | null;
  cadastro_enbpar: string | null;
  check_txt: string | null;
  txt_ucs?: string | null;
  responsavel?: string | null;
  obs?: string | null;
}

export function dadosValidacaoObra(campos: CamposValidacaoObra) {
  return {
    tipo_atendimento: campos.tipo_atendimento,
    analise_obra: campos.analise_obra,
    cadastro_enbpar: campos.cadastro_enbpar,
    check_txt: campos.check_txt,
    ...(campos.txt_ucs !== undefined ? { txt_ucs: campos.txt_ucs } : {}),
    responsavel: campos.responsavel ?? null,
    obs: campos.obs?.trim() ? campos.obs : null,
  };
}