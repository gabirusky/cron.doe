import { describe, expect, it } from "vitest";
import {
  formatarCpf,
  hashCpf,
  mascararCpf,
  somenteDigitos,
  validarCpf,
  variantesCpf,
} from "./cpf";

describe("somenteDigitos", () => {
  it("remove toda a pontuação", () => {
    expect(somenteDigitos("529.982.247-25")).toBe("52998224725");
    expect(somenteDigitos("abc 123")).toBe("123");
  });
});

describe("validarCpf", () => {
  it("aceita CPF válido com e sem formatação", () => {
    expect(validarCpf("52998224725")).toBe(true);
    expect(validarCpf("529.982.247-25")).toBe(true);
  });

  it("rejeita dígitos repetidos", () => {
    expect(validarCpf("11111111111")).toBe(false);
    expect(validarCpf("00000000000")).toBe(false);
  });

  it("rejeita dígitos verificadores errados e tamanho inválido", () => {
    expect(validarCpf("52998224724")).toBe(false);
    expect(validarCpf("12345678900")).toBe(false);
    expect(validarCpf("123")).toBe(false);
  });
});

describe("variantesCpf", () => {
  it("devolve a versão formatada e a só dígitos", () => {
    expect(variantesCpf("52998224725")).toEqual(["529.982.247-25", "52998224725"]);
    expect(formatarCpf("529.982.247-25")).toBe("529.982.247-25");
  });
});

describe("mascararCpf", () => {
  it("expõe apenas o miolo do CPF", () => {
    expect(mascararCpf("52998224725")).toBe("***.982.247-**");
    expect(mascararCpf("529.982.247-25")).toBe("***.982.247-**");
  });
});

describe("hashCpf", () => {
  it("gera SHA-256 hexadecimal de 64 caracteres, determinístico", async () => {
    const primeiro = await hashCpf("529.982.247-25");
    const segundo = await hashCpf("52998224725");
    expect(primeiro).toMatch(/^[0-9a-f]{64}$/);
    expect(segundo).toBe(primeiro);
    expect(await hashCpf("11111111111")).not.toBe(primeiro);
  });
});
