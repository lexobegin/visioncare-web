import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

import {
  enviarPush,
  listarDispositivosPush,
  type DispositivoPush,
} from '@/api/notificaciones.api';
import { SelectorUsuario } from '@/components/comunes/SelectorUsuario';
import {
  Alerta,
  Badge,
  Button,
  Card,
  Input,
  Select,
  Spinner,
  Textarea,
  useAlerta,
} from '@/components/ui';
import type { Usuario } from '@/types';
import { mensajeDeError } from '@/types';
import { formatearFecha } from '@/utils/fechas';

/**
 * ══════════════════════════════════════════════════════
 * Notificaciones push (CU nuevo — ADMIN/INSTITUCION)
 *
 * Caso de uso (asistencia remota): el contacto de confianza
 * no logra responder del usuario no vidente → el contacto
 * avisa al admin o a la institución → desde aquí se envía
 * una push al dispositivo del usuario → la app móvil la
 * muestra y la LEE EN VOZ ALTA 1 o 2 veces (expo-speech).
 *
 * Ejemplos de envío: "¿Dónde estás? Tu mamá te busca.",
 * "Vuelve a casa, es tarde.", "Tu contacto llama: responde."
 * ══════════════════════════════════════════════════════
 */

const VECES_LECTURA = [
  { valor: '1', etiqueta: '1 vez (normal)' },
  { valor: '2', etiqueta: '2 veces (refuerzo)' },
];

export default function PaginaNotificaciones() {
  const { alerta, mostrarAlerta, cerrarAlerta } = useAlerta();

  // Formulario de envío
  const [usuarioSel, setUsuarioSel] = useState<Usuario | null>(null);
  const [titulo, setTitulo] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [veces, setVeces] = useState<1 | 2>(1);
  const [enviando, setEnviando] = useState(false);

  // Dispositivos registrados
  const [dispositivos, setDispositivos] = useState<DispositivoPush[]>([]);
  const [cargandoDisp, setCargandoDisp] = useState(true);

  // ⚠️ mostrarAlerta se recrea en CADA render dentro de useAlerta (arrow
  // inline). Si entrara en las deps del useCallback, cada render recrearía
  // cargarDispositivos → el efecto de abajo se dispararía en bucle
  // (fue la causa del 429 ThrottlerException en loop). Con el ref el
  // callback queda estable y siempre llama a la versión vigente.
  const mostrarAlertaRef = useRef(mostrarAlerta);
  useEffect(() => {
    mostrarAlertaRef.current = mostrarAlerta;
  }, [mostrarAlerta]);

  const cargarDispositivos = useCallback(async () => {
    setCargandoDisp(true);
    try {
      setDispositivos(await listarDispositivosPush());
    } catch (error) {
      mostrarAlertaRef.current(
        'error',
        `No se pudieron cargar los dispositivos: ${mensajeDeError(error)}`,
      );
    } finally {
      setCargandoDisp(false);
    }
  }, []);

  // Carga inicial: UNA sola vez al montar la página
  useEffect(() => {
    void cargarDispositivos();
  }, [cargarDispositivos]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();

    if (!usuarioSel) {
      mostrarAlerta('error', 'Selecciona el usuario destinatario.');
      return;
    }
    if (titulo.trim().length < 3 || cuerpo.trim().length < 3) {
      mostrarAlerta('error', 'Completa el título y el mensaje (mín. 3 caracteres).');
      return;
    }

    setEnviando(true);
    cerrarAlerta();
    try {
      const resultado = await enviarPush({
        id_usuario: usuarioSel.id_usuario,
        titulo: titulo.trim(),
        cuerpo: cuerpo.trim(),
        veces,
      });

      if (resultado.enviados > 0) {
        mostrarAlerta(
          'exito',
          `Notificación enviada a ${resultado.enviados} dispositivo(s) de ` +
            `${usuarioSel.correo}. Se leerá en voz alta ${veces} vez(es).`,
        );
        // El token puede haberse renovado: refrescar el listado
        void cargarDispositivos();
      } else {
        mostrarAlerta(
          'error',
          `Ningún dispositivo recibió la notificación (${resultado.errores?.join('; ') ?? 'sin detalles'}).`,
        );
      }
    } catch (error) {
      mostrarAlerta('error', mensajeDeError(error));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ═══════════ Encabezado ═══════════ */}
      <header>
        <h1 className="text-2xl font-bold text-slate-800">
          Notificaciones push
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Mensajes de emergencia al dispositivo del usuario. Al llegar al
          móvil se muestran y se <strong>leen en voz alta</strong> (1 o 2
          veces) para usuarios con discapacidad visual.
        </p>
      </header>

      {alerta && (
        <Alerta variante={alerta.variante} onCerrar={cerrarAlerta}>
          {alerta.mensaje}
        </Alerta>
      )}

      {/* ═══════════ Enviar push ═══════════ */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-slate-800">
          Enviar notificación a un usuario
        </h2>
        <form className="mt-4 space-y-4" onSubmit={enviar}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Usuario destinatario
            </label>
            <SelectorUsuario
              seleccionado={usuarioSel}
              onSeleccionar={setUsuarioSel}
              etiqueta="Buscar por correo o nombre…"
            />
          </div>

          <div>
            <label
              htmlFor="push-titulo"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Título (máx. 80 caracteres)
            </label>
            <Input
              id="push-titulo"
              label="Nombre de la notificación" 
              value={titulo}
              maxLength={80}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Mensaje de tu institución"
              required
            />
          </div>

          <div>
            <label
              htmlFor="push-cuerpo"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Mensaje (se leerá en voz alta — máx. 300 caracteres)
            </label>
            <Textarea
              id="push-cuerpo"
              label="Contenido de la notificación" 
              value={cuerpo}
              maxLength={300}
              rows={3}
              onChange={(e) => setCuerpo(e.target.value)}
              placeholder="¿Dónde estás? Tu mamá te busca. Responde en la app."
              required
            />
            <p className="mt-1 text-xs text-slate-400">
              {cuerpo.length}/300 caracteres
            </p>
          </div>

          <div className="max-w-xs">
            <label
              htmlFor="push-veces"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Lectura por voz
            </label>
            <Select
              id="push-veces"
              label="Tipo de notificación"
              value={String(veces)}
              onChange={(e) => setVeces(Number(e.target.value) as 1 | 2)}
            >
              {VECES_LECTURA.map((v) => (
                <option key={v.valor} value={v.valor}>
                  {v.etiqueta}
                </option>
              ))}
            </Select>
          </div>

          <Button type="submit" cargando={enviando}>
            Enviar notificación
          </Button>
        </form>
      </Card>

      {/* ═══════════ Dispositivos registrados ═══════════ */}
      <Card className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-800">
            Dispositivos con notificaciones{' '}
            <span className="text-sm font-normal text-slate-400">
              ({dispositivos.length})
            </span>
          </h2>
          <Button
            type="button"
            variante="secundario"
            onClick={() => void cargarDispositivos()}
            disabled={cargandoDisp}
          >
            Refrescar
          </Button>
        </div>

        <p className="mt-1 text-xs text-slate-400">
          El token se registra cuando la app móvil inicia sesión (requiere el
          APK/dev build con expo-notifications; no funciona en Expo Go).
        </p>

        {cargandoDisp ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : dispositivos.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Ningún dispositivo registrado todavía. Abre la app móvil e inicia
            sesión (acepta el permiso de notificaciones).
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-4">Usuario</th>
                  <th className="py-2 pr-4">Rol</th>
                  <th className="py-2 pr-4">Plataforma</th>
                  <th className="py-2 pr-4">Token</th>
                  <th className="py-2 pr-4">Último registro</th>
                  <th className="py-2 pr-4">Estado</th>
                </tr>
              </thead>
              <tbody>
                {dispositivos.map((d) => (
                  <tr
                    key={d.id_dispositivo}
                    className="border-b border-slate-100"
                  >
                    <td className="py-2 pr-4 font-medium text-slate-700">
                      {d.correo}
                    </td>
                    <td className="py-2 pr-4">{d.rol}</td>
                    <td className="py-2 pr-4">{d.plataforma}</td>
                    <td
                      className="py-2 pr-4 font-mono text-xs text-slate-400"
                      title={d.token_mascarado}
                    >
                      {d.token_mascarado}
                    </td>
                    <td className="py-2 pr-4 text-slate-500">
                      {formatearFecha(d.ultimo_registro)}
                    </td>
                    <td className="py-2 pr-4">
                      <Badge estado={d.activo ? 'ACTIVO' : 'INACTIVO'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
