import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { FuenteCostoItem, RegistrarCostoItemRequest, SolicitudItemInterno } from '@/api/contratos/solicitudes'
import { FUENTES_COSTO_ITEM, type Origen } from '@/api/contratos'
import { Button } from '@/components/ui/button'
import { inputFormClass } from '@/components/ui/campoEstilos'
import { useEscalaMargenes } from '@/features/configuracion/hooks/useMargenes'
import { useTipoCambio } from '@/features/tipo-cambio/hooks/useTipoCambio'
import { calcularCostoPuestoLima } from '@/lib/costoPuestoLima'
import { convertirMoneda } from '@/lib/convertirMoneda'
import { formatearMoneda } from '@/lib/formatters/codigoCotizacion'
import { simboloMoneda } from '@/lib/formatters/currency'
import { aNumero } from '@/lib/numeroDecimal'
import { precioDesdeCosto, reglaProducto, textoPorcentaje } from '@/lib/margenes'

const FUENTE_LABEL: Record<FuenteCostoItem, string> = {
  PROVEEDOR: 'Proveedor local',
  EBAY: 'eBay',
  AMAZON: 'Amazon',
  ALIEXPRESS: 'AliExpress',
  ALIBABA: 'Alibaba',
  OTRO: 'Otro',
}

const ORIGEN_LABEL: Record<Origen, string> = { NACIONAL: 'Nacional', IMPORTADO: 'Importado' }

interface FormCosto {
  fuente: FuenteCostoItem | ''
  fuenteDetalle: string
  precio: string
  moneda: 'PEN' | 'USD'
  tipoCambio: string
  flete: string
  seguro: string
  aduana: string
  origen: Origen | ''
}

function esFuente(valor: string | null | undefined): valor is FuenteCostoItem {
  if (valor === 'PROVEEDOR_LOCAL') return false
  return FUENTES_COSTO_ITEM.includes(valor as FuenteCostoItem)
}

function monedaDe(item: SolicitudItemInterno): 'PEN' | 'USD' {
  return (item.moneda ?? 'PEN').toUpperCase() === 'USD' ? 'USD' : 'PEN'
}

function formDe(item: SolicitudItemInterno): FormCosto {
  const moneda = monedaDe(item)
  const puesto = Number(item.costoPuestoLima)
  const precioInicial = item.tieneCosto && moneda === 'PEN' && puesto > 0 ? String(puesto) : ''
  return {
    fuente: esFuente(item.fuente) ? item.fuente : item.fuente === 'PROVEEDOR_LOCAL' ? 'PROVEEDOR' : '',
    fuenteDetalle: item.fuenteDetalle ?? '',
    precio: precioInicial,
    moneda,
    tipoCambio: '',
    flete: '',
    seguro: '',
    aduana: '',
    origen: item.origen === 'NACIONAL' || item.origen === 'IMPORTADO' ? item.origen : '',
  }
}

function filasDe(items: SolicitudItemInterno[]): Record<number, FormCosto> {
  return Object.fromEntries(items.map((i) => [i.idItem, formDe(i)]))
}

/** El tipo de cambio del día solo llena filas en USD que todavía están vacías. */
function conTipoCambioDia(filas: Record<number, FormCosto>, tcDia: string): Record<number, FormCosto> {
  if (!tcDia) return filas
  let cambio = false
  const next = { ...filas }
  for (const id of Object.keys(filas)) {
    const form = filas[Number(id)]
    if (form?.moneda === 'USD' && form.tipoCambio.trim() === '') {
      next[Number(id)] = { ...form, tipoCambio: tcDia }
      cambio = true
    }
  }
  return cambio ? next : filas
}

function claveItems(items: SolicitudItemInterno[]): string {
  return items.map((i) => `${i.idItem}:${i.tieneCosto}:${i.costoPuestoLima}:${i.fuente}:${i.origen}:${i.moneda}`).join('|')
}

/** El puesto en Lima se guarda en soles. Si el costo se escribió en USD, se muestra también en dólares. */
function textoPuestoYVenta(soles: number, moneda: 'PEN' | 'USD', tipoCambio: number | null): { principal: string; equivalente: string | null } {
  const enSoles = formatearMoneda(soles, 'PEN')
  if (moneda !== 'USD') return { principal: enSoles, equivalente: null }
  const dolares = convertirMoneda(soles, 'PEN', 'USD', tipoCambio)
  if (dolares == null) return { principal: enSoles, equivalente: null }
  return { principal: formatearMoneda(dolares, 'USD'), equivalente: enSoles }
}

export type CostoItemAGuardar = RegistrarCostoItemRequest & { idItem: number }

interface Props {
  items: SolicitudItemInterno[]
  ocupado: boolean
  puedeGuardar: boolean
  enfocar?: boolean
  error: string | null
  onGuardar: (items: CostoItemAGuardar[]) => void
}

export function CostoPorItemPanel({ items, ocupado, puedeGuardar, enfocar, error, onGuardar }: Props) {
  const ancla = useRef<HTMLElement>(null)
  const [filas, setFilas] = useState<Record<number, FormCosto>>(() => filasDe(items))
  const [clave, setClave] = useState(() => claveItems(items))
  const [tcPrevio, setTcPrevio] = useState('')
  const [intento, setIntento] = useState(false)
  const { data: escala, isFetched } = useEscalaMargenes()
  const tipoCambioDia = useTipoCambio()
  const tcDia = tipoCambioDia.data && tipoCambioDia.data.valor > 0 ? String(tipoCambioDia.data.valor) : ''
  const escalaVacia = isFetched && (!escala || escala.productos.length === 0)
  const claveActual = claveItems(items)
  if (claveActual !== clave) {
    setClave(claveActual)
    setFilas(conTipoCambioDia(filasDe(items), tcDia))
  }
  if (tcDia !== tcPrevio) {
    setTcPrevio(tcDia)
    if (tcDia) setFilas((prev) => conTipoCambioDia(prev, tcDia))
  }

  useLayoutEffect(() => {
    if (!enfocar) return
    const nodo = ancla.current
    if (!nodo) return
    if (typeof nodo.scrollIntoView === 'function') nodo.scrollIntoView({ behavior: 'smooth', block: 'start' })
    nodo.focus()
  }, [enfocar])

  function cambiar(id: number, parcial: Partial<FormCosto>) {
    setFilas((prev) => {
      const actual = prev[id]
      const siguiente = { ...actual, ...parcial } as FormCosto
      if (siguiente.moneda === 'USD' && siguiente.tipoCambio.trim() === '' && tcDia) {
        siguiente.tipoCambio = tcDia
      }
      if (parcial.moneda === 'PEN') siguiente.tipoCambio = ''
      return { ...prev, [id]: siguiente }
    })
  }

  function guardar() {
    setIntento(true)
    const cuerpo: CostoItemAGuardar[] = []
    for (const item of items) {
      const form = filas[item.idItem]
      if (!form) continue
      const precio = aNumero(form.precio)
      if (!(precio != null && precio > 0)) continue
      if (!form.fuente || !form.origen) continue
      if (form.fuente === 'OTRO' && !form.fuenteDetalle.trim()) continue
      const tipoCambio = form.moneda === 'PEN' ? undefined : aNumero(form.tipoCambio)
      if (form.moneda !== 'PEN' && !(tipoCambio != null && tipoCambio > 0)) continue
      cuerpo.push({
        idItem: item.idItem,
        fuente: form.fuente,
        ...(form.fuente === 'OTRO' ? { fuenteDetalle: form.fuenteDetalle.trim() } : {}),
        precio,
        moneda: form.moneda,
        ...(tipoCambio != null ? { tipoCambio } : {}),
        ...(aNumero(form.flete) != null ? { flete: aNumero(form.flete) } : {}),
        ...(aNumero(form.seguro) != null ? { seguro: aNumero(form.seguro) } : {}),
        ...(aNumero(form.aduana) != null ? { aduana: aNumero(form.aduana) } : {}),
        origen: form.origen,
      })
    }
    if (cuerpo.length === 0) return
    onGuardar(cuerpo)
  }

  return (
    <section ref={ancla} tabIndex={-1} aria-labelledby="costo-item-t" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 outline-none">
      <div>
        <h2 id="costo-item-t" className="text-base font-semibold text-foreground">Costo por ítem</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">El margen se ajusta después, en la cotización.</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <ul className="flex flex-col gap-6">
        {items.map((item) => (
          <li key={item.idItem}>
            <FilaCosto
              item={item}
              form={filas[item.idItem] ?? formDe(item)}
              escalaVacia={escalaVacia}
              onChange={(parcial) => cambiar(item.idItem, parcial)}
              mostrarErrores={intento}
            />
          </li>
        ))}
      </ul>
      {puedeGuardar && (
        <Button type="button" onClick={guardar} disabled={ocupado}>Guardar</Button>
      )}
    </section>
  )
}

function FilaCosto({
  item, form, escalaVacia, onChange, mostrarErrores,
}: {
  item: SolicitudItemInterno
  form: FormCosto
  escalaVacia: boolean
  onChange: (parcial: Partial<FormCosto>) => void
  mostrarErrores: boolean
}) {
  const id = useId()
  const { data: escala } = useEscalaMargenes()
  const precio = aNumero(form.precio)
  const tipoCambio = aNumero(form.tipoCambio)
  const puesto = calcularCostoPuestoLima({
    precio,
    codigoMoneda: form.moneda,
    tipoCambio,
    flete: aNumero(form.flete),
    seguro: aNumero(form.seguro),
    aduana: aNumero(form.aduana),
  }) ?? (item.tieneCosto ? Number(item.costoPuestoLima) : null)
  const regla = puesto != null && puesto >= 0 ? reglaProducto(escala, puesto) : null
  const precioSugerido = regla && puesto != null ? precioDesdeCosto(puesto, regla.sugerido) : null
  const faltaEscala = puesto != null && puesto > 0 && escalaVacia
  const faltaFuente = mostrarErrores && precio != null && precio > 0 && !form.fuente
  const faltaOtro = mostrarErrores && form.fuente === 'OTRO' && !form.fuenteDetalle.trim()
  const faltaOrigen = mostrarErrores && precio != null && precio > 0 && !form.origen
  const faltaTc = mostrarErrores && form.moneda !== 'PEN' && precio != null && precio > 0 && !(tipoCambio != null && tipoCambio > 0)

  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-medium text-foreground">{item.descripcion}</legend>
      <p className="text-xs text-muted-foreground">Cantidad: <span className="tabular-nums">{item.cantidad}</span></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-foreground" htmlFor={`${id}-fuente`}>Fuente
          <select id={`${id}-fuente`} className={`${inputFormClass} mt-1`} value={form.fuente} onChange={(e) => onChange({ fuente: e.target.value as FuenteCostoItem | '' })} aria-invalid={faltaFuente}>
            <option value="">Elegir…</option>
            {FUENTES_COSTO_ITEM.map((f) => <option key={f} value={f}>{FUENTE_LABEL[f]}</option>)}
          </select>
        </label>
        {form.fuente === 'OTRO' && (
          <label className="text-sm text-foreground" htmlFor={`${id}-fuente-otro`}>Nombre de la fuente
            <input id={`${id}-fuente-otro`} className={`${inputFormClass} mt-1`} maxLength={80} value={form.fuenteDetalle} onChange={(e) => onChange({ fuenteDetalle: e.target.value })} aria-invalid={faltaOtro} />
          </label>
        )}
        <div>
          <label className="text-sm text-foreground" htmlFor={`${id}-costo`}>Costo</label>
          <span className="mt-1 flex items-center gap-2">
            <input
              id={`${id}-costo`}
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              className={`${inputFormClass} flex-1 text-right tabular-nums`}
              value={form.precio}
              onChange={(e) => onChange({ precio: e.target.value })}
            />
            <span className="w-6 shrink-0 text-sm text-muted-foreground" aria-hidden="true">{simboloMoneda(form.moneda)}</span>
          </span>
        </div>
        <label className="text-sm text-foreground" htmlFor={`${id}-moneda`}>Moneda
          <select id={`${id}-moneda`} className={`${inputFormClass} mt-1`} value={form.moneda} onChange={(e) => onChange({ moneda: e.target.value as 'PEN' | 'USD' })}>
            <option value="PEN">PEN</option>
            <option value="USD">USD</option>
          </select>
        </label>
        {form.moneda !== 'PEN' && (
          <label className="text-sm text-foreground" htmlFor={`${id}-tc`}>Tipo de cambio
            <input id={`${id}-tc`} type="number" min={0} step="0.0001" inputMode="decimal" className={`${inputFormClass} mt-1 text-right tabular-nums`} value={form.tipoCambio} onChange={(e) => onChange({ tipoCambio: e.target.value })} aria-invalid={faltaTc} />
          </label>
        )}
        <label className="text-sm text-foreground" htmlFor={`${id}-flete`}>Flete en soles (opcional)
          <input id={`${id}-flete`} type="number" min={0} step="0.01" inputMode="decimal" className={`${inputFormClass} mt-1 text-right tabular-nums`} value={form.flete} onChange={(e) => onChange({ flete: e.target.value })} />
        </label>
        <label className="text-sm text-foreground" htmlFor={`${id}-seguro`}>Seguro en soles (opcional)
          <input id={`${id}-seguro`} type="number" min={0} step="0.01" inputMode="decimal" className={`${inputFormClass} mt-1 text-right tabular-nums`} value={form.seguro} onChange={(e) => onChange({ seguro: e.target.value })} />
        </label>
        <label className="text-sm text-foreground" htmlFor={`${id}-aduana`}>Aduana en soles (opcional)
          <input id={`${id}-aduana`} type="number" min={0} step="0.01" inputMode="decimal" className={`${inputFormClass} mt-1 text-right tabular-nums`} value={form.aduana} onChange={(e) => onChange({ aduana: e.target.value })} />
        </label>
        <label className="text-sm text-foreground" htmlFor={`${id}-origen`}>Origen
          <select id={`${id}-origen`} className={`${inputFormClass} mt-1`} value={form.origen} onChange={(e) => onChange({ origen: e.target.value as Origen | '' })} aria-invalid={faltaOrigen}>
            <option value="">Elegir…</option>
            {(['NACIONAL', 'IMPORTADO'] as const).map((o) => <option key={o} value={o}>{ORIGEN_LABEL[o]}</option>)}
          </select>
        </label>
      </div>
      {faltaFuente && <p role="alert" className="text-sm text-destructive">Elige la fuente.</p>}
      {faltaOtro && <p role="alert" className="text-sm text-destructive">Escribe el nombre de la fuente.</p>}
      {faltaTc && <p role="alert" className="text-sm text-destructive">El tipo de cambio es obligatorio si la moneda no es PEN.</p>}
      {faltaOrigen && <p role="alert" className="text-sm text-destructive">Elige el origen.</p>}
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t border-border pt-3 text-sm">
        <FilaMonto etiqueta="Costo puesto en Lima" soles={puesto != null && puesto > 0 ? puesto : null} moneda={form.moneda} tipoCambio={tipoCambio ?? null} />
        <dt className="text-muted-foreground">Margen sugerido</dt>
        <dd className="text-right tabular-nums">{regla ? textoPorcentaje(regla.sugerido) : '—'}</dd>
        <dt className="text-muted-foreground">Mínimo del rango</dt>
        <dd className="text-right tabular-nums">{regla ? textoPorcentaje(regla.minimo) : '—'}</dd>
        <FilaMonto etiqueta="Precio de venta sugerido" soles={precioSugerido ?? null} moneda={form.moneda} tipoCambio={tipoCambio ?? null} destacado />
      </dl>
      {faltaEscala && (
        <p role="status" className="text-sm text-muted-foreground">
          Falta configurar la escala de márgenes.{' '}
          <Link to="/configuracion/margenes" className="font-medium text-accent underline-offset-2 hover:underline">Ir a Configuración</Link>
        </p>
      )}
    </fieldset>
  )
}

function FilaMonto({
  etiqueta, soles, moneda, tipoCambio, destacado = false,
}: {
  etiqueta: string
  soles: number | null
  moneda: 'PEN' | 'USD'
  tipoCambio: number | null
  destacado?: boolean
}) {
  const montos = soles != null ? textoPuestoYVenta(soles, moneda, tipoCambio) : null
  return (
    <>
      <dt className="text-muted-foreground">{etiqueta}</dt>
      <dd className={`text-right tabular-nums ${destacado ? 'font-medium' : ''}`}>
        {montos == null ? '—' : (
          <>
            {montos.principal}
            {montos.equivalente && (
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{montos.equivalente}</span>
            )}
          </>
        )}
      </dd>
    </>
  )
}
