export type RegistroOds = { id_ods: number; id_obra: number | null; num_ods: string; status_ods: string | null };

export type DecisaoVinculoOds =
  | { ok: true; registro: RegistroOds; mensagem?: undefined }
  | { ok: false; mensagem: string; registro?: undefined };

/** Decide se a ODS digitada pode ser vinculada à obra atual. */
export function decidirVinculoOds(numOds: string, registro: RegistroOds | null, idObra: number): DecisaoVinculoOds {
  const num = numOds.trim();
  if (!num) return { ok: false, mensagem: "Digite o número da ODS." };
  if (!registro) return { ok: false, mensagem: `A ODS ${num} não foi encontrada na base de ODS.` };
  if (registro.id_obra != null && registro.id_obra !== idObra) {
    return { ok: false, mensagem: `A ODS ${num} já está vinculada à obra ${registro.id_obra}. Desvincule-a da outra obra antes de usá-la aqui.` };
  }
  return { ok: true, registro };
}
