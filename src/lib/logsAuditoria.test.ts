import { describe, expect, it } from "bun:test";
import { lerLogsAuditoria, logCorrespondeBusca, rotuloRegistro, type LogAuditoria } from "./logsAuditoria";

const base: LogAuditoria = {
  id: "1",
  user_id: "u1",
  usuario_nome: "Maria Souza",
  action: "UPDATE",
  table_name: "obra",
  record_id: "4820",
  registro_tipo: "obra",
  registro_numero: "123456",
  old_data: null,
  new_data: null,
  created_at: "2026-12-29T13:00:00Z",
  ip_address: null,
};

describe("rotuloRegistro", () => {
  it("mostra o número da obra", () => {
    expect(rotuloRegistro(base)).toBe("Obra 123456");
  });
  it("mostra o número da OS para caderno e análise", () => {
    expect(rotuloRegistro({ registro_tipo: "os", registro_numero: "97984996", record_id: "0f534d3a" })).toBe("OS 97984996");
  });
  it("sem número identificado, mostra o código interno", () => {
    expect(rotuloRegistro({ registro_tipo: null, registro_numero: null, record_id: "abc" })).toBe("abc");
    expect(rotuloRegistro({ registro_tipo: null, registro_numero: null, record_id: null })).toBe("-");
  });
});

describe("logCorrespondeBusca", () => {
  it("acha pelo número da obra, com ou sem zero à esquerda", () => {
    expect(logCorrespondeBusca(base, "123456")).toBe(true);
    expect(logCorrespondeBusca(base, "0123456")).toBe(true);
    expect(logCorrespondeBusca(base, "999")).toBe(false);
  });
  it("acha pelo número da OS, pelo usuário e pelo nome da tela", () => {
    const os = { ...base, table_name: "analise_os", registro_tipo: "os" as const, registro_numero: "97984996" };
    expect(logCorrespondeBusca(os, "97984996")).toBe(true);
    expect(logCorrespondeBusca(os, "maria")).toBe(true);
    expect(logCorrespondeBusca(os, "análise")).toBe(true);
    expect(logCorrespondeBusca(os, "os 9798")).toBe(true);
  });
  it("continua achando pelo código interno", () => {
    expect(logCorrespondeBusca(base, "4820")).toBe(true);
  });
});

describe("lerLogsAuditoria", () => {
  it("aceita lista vazia e resposta nula", () => {
    expect(lerLogsAuditoria(null)).toEqual([]);
    expect(lerLogsAuditoria([])).toEqual([]);
  });
  it("recusa resposta sem o registro identificado", () => {
    expect(() => lerLogsAuditoria([{ id: "1", table_name: "obra" }])).toThrow();
    expect(() => lerLogsAuditoria({})).toThrow();
  });
  it("mantém os campos e descarta tipo sem número", () => {
    const [log] = lerLogsAuditoria([{ ...base, registro_numero: null }]);
    expect(log.registro_tipo).toBeNull();
    expect(rotuloRegistro(log)).toBe("4820");
  });
});
