import { describe, expect, it } from "vitest";
import { normalizarNome, validarNome } from "./validacaoNome";

describe("validacaoNome", () => {
  it("normaliza espaços nas pontas e entre palavras", () => {
    expect(normalizarNome("  Maria   da   Silva  ")).toBe("Maria da Silva");
  });

  it("exige ao menos duas palavras", () => {
    expect(validarNome("Maria")).toBe("Informe nome e sobrenome (pelo menos duas palavras).");
    expect(validarNome("   ")).not.toBeNull();
  });

  it("aceita nome completo", () => {
    expect(validarNome("Maria da Silva")).toBeNull();
    expect(validarNome("  João   Pereira ")).toBeNull();
  });
});
