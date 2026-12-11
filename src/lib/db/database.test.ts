import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { obterBanco, resetarBancoParaTestes } from "./database";
import { BancoMemoria } from "./emMemoria";

describe("obterBanco", () => {
  beforeEach(() => {
    resetarBancoParaTestes();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    resetarBancoParaTestes();
    vi.restoreAllMocks();
  });

  it("usa o banco em memória fora do Tauri e mantém o singleton", async () => {
    const primeiro = await obterBanco();
    const segundo = await obterBanco();

    expect(primeiro).toBeInstanceOf(BancoMemoria);
    expect(segundo).toBe(primeiro);
  });

  it("cria uma nova instância após resetarBancoParaTestes", async () => {
    const primeiro = await obterBanco();
    resetarBancoParaTestes();
    const segundo = await obterBanco();

    expect(segundo).not.toBe(primeiro);
  });
});
