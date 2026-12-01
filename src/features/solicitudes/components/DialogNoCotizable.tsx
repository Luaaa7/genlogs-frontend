import { useState } from 'react'
import type { MotivoNoCotizable } from '@/api/contratos'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputFormClass, textareaFormClass } from '@/components/ui/campoEstilos'
import { mensajeError } from '@/lib/errores'
import {
  MENSAJE_CLIENTE_MAX,
  MENSAJE_SUGERIDO_NO_COTIZABLE,
  OPCIONES_MOTIVO_NO_COTIZABLE,
  esMotivoNoCotizable,
  mensajeClienteValido,
} from '../lib/noCotizable'

const MOTIVO_INICIAL: MotivoNoCotizable = 'PRODUCTO_NO_ENCONTRADO'

interface DialogNoCotizableProps {
  open: boolean
  cargando: boolean
  error: unknown
  onCancel: () => void
  onConfirm: (motivo: MotivoNoCotizable, mensajeCliente: string) => void
}

export function DialogNoCotizable({ open, cargando, error, onCancel, onConfirm }: DialogNoCotizableProps) {
  const [motivo, setMotivo] = useState<MotivoNoCotizable>(MOTIVO_INICIAL)
  const [mensaje, setMensaje] = useState(MENSAJE_SUGERIDO_NO_COTIZABLE[MOTIVO_INICIAL])
  const [editado, setEditado] = useState(false)
  const valido = mensajeClienteValido(mensaje)
  const largo = mensaje.trim().length
  const errorMensaje = editado && !valido
    ? largo > MENSAJE_CLIENTE_MAX
      ? `El mensaje no puede pasar de ${MENSAJE_CLIENTE_MAX} caracteres.`
      : 'El mensaje para el cliente debe tener al menos 10 caracteres.'
    : null

  function cambiarMotivo(valor: string) {
    if (!esMotivoNoCotizable(valor)) return
    const anterior = MENSAJE_SUGERIDO_NO_COTIZABLE[motivo]
    setMotivo(valor)
    if (!editado || mensaje.trim() === anterior.trim()) {
      setMensaje(MENSAJE_SUGERIDO_NO_COTIZABLE[valor])
      setEditado(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      title="No se puede cotizar"
      description="La solicitud se cerrará. El cliente verá el mensaje, no el motivo interno."
      confirmLabel="Confirmar"
      loadingLabel="Cerrando la solicitud…"
      variant="default"
      wide
      isLoading={cargando}
      confirmDisabled={!valido}
      onCancel={onCancel}
      onConfirm={() => {
        if (!valido || cargando) return
        onConfirm(motivo, mensaje.trim())
      }}
    >
      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="motivo-no-cotizable" className="mb-1 block text-sm font-medium text-foreground">
            Motivo
          </label>
          <select
            id="motivo-no-cotizable"
            data-autofocus
            className={inputFormClass}
            value={motivo}
            disabled={cargando}
            onChange={(e) => cambiarMotivo(e.target.value)}
          >
            {OPCIONES_MOTIVO_NO_COTIZABLE.map((opcion) => (
              <option key={opcion.codigo} value={opcion.codigo}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="mensaje-cliente-no-cotizable" className="mb-1 block text-sm font-medium text-foreground">
            Mensaje para el cliente
          </label>
          <textarea
            id="mensaje-cliente-no-cotizable"
            className={textareaFormClass}
            value={mensaje}
            disabled={cargando}
            maxLength={MENSAJE_CLIENTE_MAX}
            aria-invalid={errorMensaje ? true : undefined}
            aria-describedby={`aviso-no-cotizable contador-no-cotizable${errorMensaje ? ' error-mensaje-no-cotizable' : ''}`}
            onChange={(e) => {
              setMensaje(e.target.value)
              setEditado(true)
            }}
          />
          <div className="mt-1 flex items-start justify-between gap-2 text-xs text-muted-foreground">
            <p id="aviso-no-cotizable">El cliente verá este mensaje. El motivo interno no se muestra.</p>
            <p id="contador-no-cotizable" className="shrink-0 tabular-nums">
              {largo}/{MENSAJE_CLIENTE_MAX}
            </p>
          </div>
          {errorMensaje && (
            <p id="error-mensaje-no-cotizable" className="mt-1 text-xs text-destructive">
              {errorMensaje}
            </p>
          )}
        </div>
        {error != null && (
          <p role="alert" className="text-sm text-destructive">
            {mensajeError(error, 'No se pudo marcar la solicitud. Intenta de nuevo.')}
          </p>
        )}
      </div>
    </ConfirmDialog>
  )
}
