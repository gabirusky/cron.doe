import { useCallback, useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import type { Consulta, ResultadoDoe } from "@/lib/contratos";

export type EstadoPermissao = "concedida" | "negada" | "padrao" | "indisponivel";

export interface ToastNotificacao {
  id: number;
  titulo: string;
  descricao: string;
  consultaId?: number;
  resultadoId?: number;
}

export interface UseNotificacoes {
  permissao: EstadoPermissao;
  pedirPermissao: () => Promise<void>;
  notificar: (consulta: Consulta, resultado: ResultadoDoe) => void;
  toasts: ToastNotificacao[];
  dispensar: (id: number) => void;
}

/** Permissão de notificação e fila de avisos exibidos na interface. */
export function useNotificacoes(opcoes: { habilitado: boolean }): UseNotificacoes {
  const [permissao, setPermissao] = useState<EstadoPermissao>("indisponivel");
  const [toasts, setToasts] = useState<ToastNotificacao[]>([]);
  const habilitadoRef = useRef(opcoes.habilitado);
  const permissaoRef = useRef<EstadoPermissao>("indisponivel");
  const contadorRef = useRef(0);
  const temporizadoresRef = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    habilitadoRef.current = opcoes.habilitado;
  }, [opcoes.habilitado]);

  useEffect(() => {
    permissaoRef.current = permissao;
  }, [permissao]);

  useEffect(() => {
    let ativo = true;
    if (!isTauri()) {
      setPermissao("indisponivel");
      return;
    }
    void isPermissionGranted()
      .then((concedida) => {
        if (ativo) setPermissao(concedida ? "concedida" : "padrao");
      })
      .catch(() => {
        if (ativo) setPermissao("indisponivel");
      });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    const temporizadores = temporizadoresRef.current;
    return () => {
      temporizadores.forEach((temporizador) => clearTimeout(temporizador));
      temporizadores.clear();
    };
  }, []);

  const pedirPermissao = useCallback(async () => {
    if (!isTauri()) return;
    const concedida = await isPermissionGranted();
    if (concedida) {
      setPermissao("concedida");
      return;
    }
    const resposta = await requestPermission();
    setPermissao(resposta === "granted" ? "concedida" : resposta === "denied" ? "negada" : "padrao");
  }, []);

  const dispensar = useCallback((id: number) => {
    const temporizador = temporizadoresRef.current.get(id);
    if (temporizador) {
      clearTimeout(temporizador);
      temporizadoresRef.current.delete(id);
    }
    setToasts((anteriores) => anteriores.filter((toast) => toast.id !== id));
  }, []);

  const notificar = useCallback(
    (consulta: Consulta, resultado: ResultadoDoe) => {
      if (!habilitadoRef.current) return;
      const id = ++contadorRef.current;
      const titulo = `Nova citação para ${consulta.termo}`;
      const descricao = resultado.titulo || resultado.trecho || "Publicação encontrada no DOE.";
      setToasts((anteriores) => [
        ...anteriores.slice(-4),
        { id, titulo, descricao, consultaId: consulta.id, resultadoId: resultado.id },
      ]);
      const temporizador = setTimeout(() => dispensar(id), 7000);
      temporizadoresRef.current.set(id, temporizador);
      if (isTauri() && permissaoRef.current === "concedida") {
        sendNotification({ title: titulo, body: descricao });
      }
    },
    [dispensar],
  );

  return { permissao, pedirPermissao, notificar, toasts, dispensar };
}
