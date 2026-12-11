import { describe, expect, it } from "vitest";
import { contemFraseNormalizada, tokensOriginais } from "./normalizar";

describe("tokensOriginais", () => {
  it("preserva acentos e caixa e descarta conectivos", () => {
    expect(tokensOriginais("José da Silva")).toEqual(["José", "Silva"]);
    expect(tokensOriginais("  PLÍNIO   de Arruda  ")).toEqual(["PLÍNIO", "Arruda"]);
  });

  it("descarta tokens com menos de 2 caracteres", () => {
    expect(tokensOriginais("A. B. Gonçalves")).toEqual(["Gonçalves"]);
  });

  it("retorna vazio para nome sem tokens significativos", () => {
    expect(tokensOriginais("da de do")).toEqual([]);
  });
});

describe("contemFraseNormalizada", () => {
  it("ignora acentos, caixa e pontuação", () => {
    expect(contemFraseNormalizada("O réu PLINIO de Arruda foi citado", "Plínio de Arruda")).toBe(
      true,
    );
    expect(contemFraseNormalizada("O ministro Plínio", "Plinio")).toBe(true);
  });

  it("exige a frase inteira e em ordem", () => {
    expect(contemFraseNormalizada("Arruda, Plínio de", "Plínio de Arruda")).toBe(false);
    expect(contemFraseNormalizada("Plínio Arruda", "Plínio de Arruda")).toBe(false);
  });

  it("respeita limites de palavra", () => {
    expect(contemFraseNormalizada("PLINIOARRUDA", "PLINIO")).toBe(false);
    expect(contemFraseNormalizada("PLINIO ARRUDA", "PLIN")).toBe(false);
    expect(contemFraseNormalizada("PLINIO ARRUDA", "PLINIO")).toBe(true);
  });

  it("retorna falso para frase vazia", () => {
    expect(contemFraseNormalizada("qualquer texto", "   ")).toBe(false);
  });
});
