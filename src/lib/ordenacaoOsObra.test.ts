import { describe, expect, it } from "bun:test";
import { ordenarPorNomeCliente } from "./ordenacaoOsObra";

const os = (id_os: string, nome: string | null) => ({ id_os, cliente: { nome, cpf: null } });

describe("ordenarPorNomeCliente", () => {
  it("ordena alfabeticamente pelo nome do cliente", () => {
    const lista = [os("3", "Zilda"), os("1", "Antonio"), os("2", "Beatriz")];

    expect(ordenarPorNomeCliente(lista).map((o) => o.id_os)).toEqual(["1", "2", "3"]);
  });

  it("ignora maiúsculas, minúsculas e acentos na ordenação", () => {
    const lista = [os("c", "beatriz"), os("a", "Álvaro"), os("b", "alvaro")];

    expect(ordenarPorNomeCliente(lista).map((o) => o.id_os)).toEqual(["a", "b", "c"]);
  });

  it("coloca OSs sem nome de cliente no final, na ordem original", () => {
    const lista = [
      os("sem-1", null),
      os("vazio", "   "),
      os("ok", "Maria"),
      os("sem-2", null),
    ];

    expect(ordenarPorNomeCliente(lista).map((o) => o.id_os)).toEqual(["ok", "sem-1", "vazio", "sem-2"]);
  });

  it("aceita cliente ausente sem quebrar", () => {
    const lista = [
      { id_os: "b", cliente: null },
      { id_os: "a", cliente: { nome: "Ana" } },
    ];

    expect(ordenarPorNomeCliente(lista).map((o) => o.id_os)).toEqual(["a", "b"]);
  });

  it("não altera a lista recebida", () => {
    const lista = [os("2", "Zilda"), os("1", "Antonio")];

    ordenarPorNomeCliente(lista);

    expect(lista.map((o) => o.id_os)).toEqual(["2", "1"]);
  });
});
