import { describe, expect, it } from "vitest";
import type { DoePublicacao } from "@/lib/contratos";
import { classificarPublicacao } from "./correspondencia";

function publicacao(parcial: Partial<DoePublicacao> = {}): DoePublicacao {
  return {
    id: "1",
    data: "2026-01-01",
    titulo: "",
    slug: "exemplo",
    trecho: "",
    hierarquia: "",
    url: "https://doe.sp.gov.br/exemplo",
    ...parcial,
  };
}

describe("classificarPublicacao", () => {
  it("confirma quando a frase do nome aparece inteira e em ordem", () => {
    const pub = publicacao({ titulo: "Nomeação de José da Silva para o cargo" });
    expect(classificarPublicacao(pub, "José da Silva")).toBe("confirmado");
  });

  it("confirma ignorando acentos", () => {
    const pub = publicacao({ titulo: "Portaria sobre PLINIO Arruda" });
    expect(classificarPublicacao(pub, "Plínio Arruda")).toBe("confirmado");
  });

  it("retorna null quando os tokens aparecem fora de ordem", () => {
    const pub = publicacao({ titulo: "Silva, José da" });
    expect(classificarPublicacao(pub, "José da Silva")).toBeNull();
  });

  it("retorna null quando os tokens estão espalhados", () => {
    const pub = publicacao({
      titulo: "José foi nomeado",
      trecho: "O servidor Silva tomou posse",
    });
    expect(classificarPublicacao(pub, "José da Silva")).toBeNull();
  });

  it("não casa sobrenome e nome de pessoas diferentes", () => {
    const pub = publicacao({
      titulo: "Aviso sobre GONÇALVES e outros servidores",
      trecho: "Também consta GABRIEL PEREIRA em outro setor",
    });
    expect(
      classificarPublicacao(pub, "Gabriel Pereira Gonçalves dos Santos"),
    ).toBeNull();
  });

  it("aceita conectivos entre os nomes da sequência", () => {
    const pub = publicacao({ titulo: "Nomeação de José Silva para o cargo" });
    expect(classificarPublicacao(pub, "José da Silva")).toBe("confirmado");
  });

  it("retorna null quando falta algum token significativo", () => {
    const pub = publicacao({ titulo: "Nomeação de José da Costa" });
    expect(classificarPublicacao(pub, "José da Silva")).toBeNull();
  });

  it("não confunde palavras que apenas começam igual", () => {
    const pub = publicacao({ titulo: "PLINIOARRUDA foi citado" });
    expect(classificarPublicacao(pub, "Plínio")).toBeNull();
  });

  it("confirma pelo CPF válido presente no texto, mesmo com nome diferente", () => {
    const pub = publicacao({
      titulo: "Edital de convocação",
      trecho: "Comparecer o titular do CPF 529.982.247-25.",
    });
    expect(classificarPublicacao(pub, "Maria Souza", "52998224725")).toBe("confirmado");
  });

  it("ignora CPF inválido para a confirmação", () => {
    const pub = publicacao({
      titulo: "Edital",
      trecho: "CPF 111.111.111-11",
    });
    expect(classificarPublicacao(pub, "Maria Souza", "11111111111")).toBeNull();
  });

  it("retorna null para nome sem tokens significativos", () => {
    const pub = publicacao({ titulo: "Qualquer coisa" });
    expect(classificarPublicacao(pub, "da de do")).toBeNull();
  });
});
