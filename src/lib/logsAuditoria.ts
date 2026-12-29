export interface LogAuditoria {
  id: string;
  user_id: string | null;
  usuario_nome: string;
  action: string;
  table_name: string;
  record_id: string | null;
  registro_tipo: "obra" | "os" | null;
  registro_numero: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
  ip_address: string | null;
}

export const ROTULOS_TABELA: Record<string, string> = {
  obra: "Obras",
  caderno: "Caderno",
  analise_os: "Análise da OS",
  despacho: "Despacho",
  demandas: "Demandas",
  prioritario: "Prioritários",
  ods: "ODS",
  profiles: "Perfis",
  user_roles: "Papéis de Usuário",
};

export const rotuloTabela = (tabela: string) => ROTULOS_TABELA[tabela] ?? tabela;

/** Lê a resposta de get_logs_auditoria; resposta fora do formato vira erro visível, sem consulta alternativa. */
export function lerLogsAuditoria(data: unknown): LogAuditoria[] {
  if (data == null) return [];
  if (!Array.isArray(data)) throw new Error("A função de logs de auditoria devolveu um formato inesperado.");
  return data.map((row) => {
    if (!row || typeof row !== "object" || !("registro_tipo" in row) || !("usuario_nome" in row)) {
      throw new Error("A função de logs de auditoria está desatualizada no banco.");
    }
    const r = row as Record<string, unknown>;
    const tipo = r.registro_tipo === "obra" || r.registro_tipo === "os" ? r.registro_tipo : null;
    const numero = r.registro_numero == null || r.registro_numero === "" ? null : String(r.registro_numero);
    return {
      ...(r as unknown as LogAuditoria),
      usuario_nome: r.usuario_nome ? String(r.usuario_nome) : "Usuário desconhecido",
      registro_tipo: numero ? tipo : null,
      registro_numero: tipo ? numero : null,
    };
  });
}

/** Texto mostrado na coluna Registro: número da obra ou da OS; sem número, o código interno. */
export function rotuloRegistro(log: Pick<LogAuditoria, "registro_tipo" | "registro_numero" | "record_id">): string {
  if (log.registro_tipo === "obra" && log.registro_numero) return `Obra ${log.registro_numero}`;
  if (log.registro_tipo === "os" && log.registro_numero) return `OS ${log.registro_numero}`;
  return log.record_id || "-";
}

const semZeros = (valor: string) => valor.replace(/^0+(?=\d)/, "");

/** Busca por tabela, ação, usuário, código interno e número da obra/OS (zeros à esquerda são ignorados). */
export function logCorrespondeBusca(log: LogAuditoria, busca: string, rotuloAcao?: string): boolean {
  const termo = busca.trim().toLowerCase();
  if (!termo) return true;
  const textos = [
    log.table_name,
    rotuloTabela(log.table_name),
    log.action,
    rotuloAcao,
    log.record_id,
    log.usuario_nome,
    rotuloRegistro(log),
  ];
  if (textos.some((t) => t && t.toLowerCase().includes(termo))) return true;
  if (/^\d+$/.test(termo) && log.registro_numero) {
    return semZeros(log.registro_numero).includes(semZeros(termo));
  }
  return false;
}
