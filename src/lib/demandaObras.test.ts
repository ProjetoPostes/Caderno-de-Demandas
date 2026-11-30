import { describe, expect, test } from "bun:test";
import { extractNumObras } from "./demandaObras";

describe("extractNumObras", () => {
  test("lê as obras da descrição da demanda", () => {
    expect(extractNumObras("**Obras para tratativa:**\nLPT-001, 2045\n\n**Observação:**\nx")).toEqual(["LPT-001", "2045"]);
  });
  test("descrição só de OSs não tem obras", () => {
    expect(extractNumObras("**OSs para tratativa:**\n123, 456")).toEqual([]);
  });
});
