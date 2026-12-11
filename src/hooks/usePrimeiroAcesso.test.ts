import { describe, expect, it } from "vitest";
import { interpretarStatusPrimeiroAcesso } from "./usePrimeiroAcesso";

describe("interpretarStatusPrimeiroAcesso", () => {
  it("mantém status conhecidos", () => {
    expect(interpretarStatusPrimeiroAcesso("completed")).toBe("completed");
    expect(interpretarStatusPrimeiroAcesso("dismissed")).toBe("dismissed");
    expect(interpretarStatusPrimeiroAcesso("pending")).toBe("pending");
  });

  it("trata valor ausente ou desconhecido como pendente", () => {
    expect(interpretarStatusPrimeiroAcesso(null)).toBe("pending");
    expect(interpretarStatusPrimeiroAcesso("outro")).toBe("pending");
  });
});
