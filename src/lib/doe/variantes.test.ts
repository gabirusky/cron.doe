import { describe, expect, it } from "vitest";
import { removerAcento } from "@/lib/texto";
import { gerarVariantesConsulta } from "./variantes";

describe("gerarVariantesConsulta", () => {
  it("gera primeiro a versão sem acento para um único token acentuado", () => {
    expect(gerarVariantesConsulta("Plínio")).toEqual(["Plinio", "Plínio"]);
    expect(gerarVariantesConsulta("José")).toEqual(["Jose", "José"]);
  });

  it("não duplica quando não há acento", () => {
    expect(gerarVariantesConsulta("Maria")).toEqual(["Maria"]);
  });

  it("não repete a grafia sem acento quando o nome já é sem acento", () => {
    // Nome digitado sem acento: a variante acentuada não é inventada.
    expect(gerarVariantesConsulta("Rosario")).toEqual(["Rosario"]);
  });

  it("prioriza o nome completo sem acento e combina as grafias na ordem do nome", () => {
    expect(gerarVariantesConsulta("José da Silva")).toEqual([
      "Jose da Silva",
      "José da Silva",
      "José Silva",
      "Jose Silva",
    ]);
  });

  it("deduplica quando o nome completo coincide com uma combinação", () => {
    expect(gerarVariantesConsulta("José Silva")).toEqual(["Jose Silva", "José Silva"]);
  });

  it("preserva a ordem original e limita a 6 variantes sem descartar a prioritária", () => {
    const variantes = gerarVariantesConsulta("Antônio Conceição Gonçalves");
    expect(variantes).toHaveLength(6);
    expect(variantes[0]).toBe("Antonio Conceicao Goncalves");
    expect(variantes).toContain("Antônio Conceição Gonçalves");
    expect(variantes).toContain("Antônio Conceição Goncalves");
  });

  it("nunca inverte a ordem dos nomes", () => {
    const variantes = gerarVariantesConsulta("Gabriel Pereira Gonçalves");
    expect(variantes[0]).toBe("Gabriel Pereira Goncalves");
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
