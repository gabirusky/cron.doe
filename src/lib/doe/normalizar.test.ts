import { describe, expect, it } from "vitest";
import {
  contemFraseNormalizada,
  contemSequenciaNormalizada,
  tokensOriginais,
} from "./normalizar";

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

describe("contemSequenciaNormalizada", () => {
  it("exige a sequência completa, na ordem e adjacente", () => {
    expect(
      contemSequenciaNormalizada(
        "Aviso sobre GABRIEL PEREIRA GONCALVES DOS SANTOS no setor",
        "Gabriel Pereira Gonçalves dos Santos",
      ),
    ).toBe(true);
    expect(
      contemSequenciaNormalizada(
        "GONCALVES consta no aviso e GABRIEL PEREIRA em outro",
        "Gabriel Pereira Gonçalves dos Santos",
      ),
    ).toBe(false);
    expect(contemSequenciaNormalizada("GABRIEL foi nomeado e PEREIRA citado", "Gabriel Pereira")).toBe(
      false,
    );
  });

  it("permite conectivos de nome entre os tokens", () => {
    expect(contemSequenciaNormalizada("JOSE SILVA tomou posse", "José da Silva")).toBe(true);
    expect(contemSequenciaNormalizada("JOSE DOS SANTOS", "José Santos")).toBe(true);
  });

  it("não usa E para unir nomes de pessoas diferentes", () => {
    expect(contemSequenciaNormalizada("o servidor SILVA E SANTOS", "Silva Santos")).toBe(false);
  });

  it("aceita iniciais no meio do nome", () => {
    expect(contemSequenciaNormalizada("JOSE M SILVA", "José M. Silva")).toBe(true);
  });

  it("respeita limites de palavra", () => {
    expect(contemSequenciaNormalizada("PLINIOARRUDA", "Plínio Arruda")).toBe(false);
  });

  it("funciona com um token e com texto vazio", () => {
    expect(contemSequenciaNormalizada("PLINIO ARRUDA", "Plínio")).toBe(true);
    expect(contemSequenciaNormalizada("", "Plínio")).toBe(false);
  });
});
