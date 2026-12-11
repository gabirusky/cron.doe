import { describe, expect, it } from "vitest";
import { removerAcento } from "@/lib/texto";
import { gerarVariantesConsulta } from "./variantes";

describe("gerarVariantesConsulta", () => {
  it("gera original e sem acento para um único token acentuado", () => {
    expect(gerarVariantesConsulta("Plínio")).toEqual(["Plínio", "Plinio"]);
    expect(gerarVariantesConsulta("José")).toEqual(["José", "Jose"]);
  });

  it("não duplica quando não há acento", () => {
    expect(gerarVariantesConsulta("Maria")).toEqual(["Maria"]);
  });

  it("combina as grafias preservando a ordem do nome e inclui o nome completo", () => {
    expect(gerarVariantesConsulta("José da Silva")).toEqual([
      "José da Silva",
      "Jose da Silva",
      "José Silva",
      "Jose Silva",
    ]);
  });

  it("deduplica quando o nome completo coincide com uma combinação", () => {
    expect(gerarVariantesConsulta("José Silva")).toEqual(["José Silva", "Jose Silva"]);
  });

  it("preserva a ordem original e limita a 6 variantes", () => {
    const variantes = gerarVariantesConsulta("Antônio Conceição Gonçalves");
    expect(variantes).toHaveLength(6);
    expect(variantes[0]).toBe("Antônio Conceição Gonçalves");
    expect(variantes).toContain("Antonio Conceicao Goncalves");
    expect(variantes).toContain("Antônio Conceição Goncalves");
  });

  it("nunca inverte a ordem dos nomes", () => {
    const variantes = gerarVariantesConsulta("Gabriel Pereira Gonçalves");
    expect(variantes[0]).toBe("Gabriel Pereira Gonçalves");
    for (const variante of variantes) {
      const plana = removerAcento(variante);
      expect(plana.indexOf("Gabriel")).toBeLessThan(plana.indexOf("Pereira"));
      expect(plana.indexOf("Pereira")).toBeLessThan(plana.indexOf("Goncalves"));
    }
  });

  it("retorna vazio quando não há tokens significativos", () => {
    expect(gerarVariantesConsulta("da de do")).toEqual([]);
    expect(gerarVariantesConsulta("")).toEqual([]);
  });
});
