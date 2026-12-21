/**
 * ══════════════════════════════════════════════════════
 * API de notificaciones push — espejo de modules/
 * notificaciones (backend). CU nuevo de asistencia remota:
 * el admin/institución envía una push al usuario no vidente
 * y la app móvil la lee en voz alta (1 o 2 veces).
 * ══════════════════════════════════════════════════════
 */

import { api } from './client';

/** Dispositivo con notificaciones registradas (app móvil) */
export interface DispositivoPush {
  id_dispositivo: number;
  id_usuario: number;
  correo: string;
  rol: string;
  estado: string;
  plataforma: 'ANDROID' | 'IOS';
  /** Token con zona media oculta (privacidad) */
  token_mascarado: string;
  ultimo_registro: string;
  activo: boolean;
}

/** Payload de POST /notificaciones/enviar */
export interface EnviarPushPayload {
  id_usuario: number;
  titulo: string;
  cuerpo: string;
  /** Veces que el móvil lee el mensaje en voz alta (1 o 2) */
  veces?: 1 | 2;
  datos?: Record<string, string>;
}

/** Resultado del envío */
export interface ResultadoPush {
  enviados: number;
  fallos: number;
  total: number;
  errores?: string[];
}

/** Dispositivos registrados (ADMIN/INSTITUCION) */
export async function listarDispositivosPush(): Promise<DispositivoPush[]> {
  const { data } = await api.get<DispositivoPush[]>('/notificaciones/dispositivos');
  return data;
}

/** Enviar una push al usuario (ADMIN/INSTITUCION) */
export async function enviarPush(
  payload: EnviarPushPayload,
): Promise<ResultadoPush> {
  const { data } = await api.post<ResultadoPush>(
    '/notificaciones/enviar',
    payload,
  );
  return data;
}
