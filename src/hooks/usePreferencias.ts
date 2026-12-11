import { useCallback, useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import {
  disable as desabilitarAutostart,
  enable as habilitarAutostart,
  isEnabled as autostartHabilitado,
} from "@tauri-apps/plugin-autostart";
import { obterBanco } from "@/lib/db";
import type { PreferenciasApp } from "@/lib/contratos";
import { mensagemErro } from "@/components/formatadores";

export const PREFERENCIAS_PADRAO: PreferenciasApp = {
  autostart: false,
  fecharParaBandeja: true,
  notificacoes: true,
  intervaloGlobalMin: 60,
  janelaDias: 30,
};

const CHAVES: Record<keyof PreferenciasApp, string> = {
  autostart: "preferencias.autostart",
  fecharParaBandeja: "preferencias.fecharParaBandeja",
  notificacoes: "preferencias.notificacoes",
  intervaloGlobalMin: "preferencias.intervaloGlobalMin",
  janelaDias: "preferencias.janelaDias",
};

export interface UsePreferencias {
  preferencias: PreferenciasApp;
  carregando: boolean;
  erro: string | null;
  salvar: (patch: Partial<PreferenciasApp>) => Promise<void>;
}

function aplicarValor(preferencias: PreferenciasApp, chave: keyof PreferenciasApp, bruto: string): void {
  let valor: unknown;
  try {
    valor = JSON.parse(bruto);
  } catch {
    return;
  }
  switch (chave) {
    case "autostart":
    case "fecharParaBandeja":
    case "notificacoes":
      if (typeof valor === "boolean") preferencias[chave] = valor;
      break;
    case "intervaloGlobalMin":
    case "janelaDias":
      if (typeof valor === "number" && Number.isFinite(valor) && valor > 0) {
        preferencias[chave] = Math.round(valor);
      }
      break;
  }
}

/** Preferências do aplicativo persistidas no banco local. */
export function usePreferencias(): UsePreferencias {
  const [preferencias, setPreferencias] = useState<PreferenciasApp>(PREFERENCIAS_PADRAO);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const montado = useRef(true);

  const lerPreferencias = useCallback(async (): Promise<PreferenciasApp> => {
    const banco = await obterBanco();
    const chaves = Object.keys(CHAVES) as (keyof PreferenciasApp)[];
    const valores = await Promise.all(
      chaves.map(async (chave) => [chave, await banco.obterConfig(CHAVES[chave])] as const),
    );
    const lidas: PreferenciasApp = { ...PREFERENCIAS_PADRAO };
    for (const [chave, bruto] of valores) {
      if (bruto !== null) aplicarValor(lidas, chave, bruto);
    }
    return lidas;
  }, []);

  useEffect(() => {
    montado.current = true;
    void (async () => {
      try {
        const lidas = await lerPreferencias();
        if (isTauri()) {
          const ativo = await autostartHabilitado().catch(() => lidas.autostart);
          lidas.autostart = ativo;
        }
        if (montado.current) setPreferencias(lidas);
      } catch (e) {
        if (montado.current) setErro(mensagemErro(e));
      } finally {
        if (montado.current) setCarregando(false);
      }
    })();
    return () => {
      montado.current = false;
    };
  }, [lerPreferencias]);

  const salvar = useCallback(async (patch: Partial<PreferenciasApp>) => {
    const banco = await obterBanco();
    const chaves = Object.keys(patch) as (keyof PreferenciasApp)[];
    for (const chave of chaves) {
      const valor = patch[chave];
      if (valor === undefined) continue;
      await banco.salvarConfig(CHAVES[chave], JSON.stringify(valor));
    }
    if (patch.autostart !== undefined && isTauri()) {
      try {
        if (patch.autostart) await habilitarAutostart();
        else await desabilitarAutostart();
      } catch (e) {
        setErro(mensagemErro(e));
      }
    }
    setPreferencias((anteriores) => ({ ...anteriores, ...patch }));
  }, []);

  return { preferencias, carregando, erro, salvar };
}
