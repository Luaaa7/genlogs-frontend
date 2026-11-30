import { describe, expect, it } from "vitest"
import { ETAPAS_PEDIDO, detalleEstadoFinal, etapaDelPedido, etiquetaEstado, esEstadoFinalSinCotizar, puedeCancelar, resumenCotizacion, tituloEstadoFinal } from "./estadoPedido"

describe("estados del pedido que ve el cliente", () => {
  it("la barra tiene 4 etapas en orden", () => {
    expect(ETAPAS_PEDIDO.map((e) => e.etiqueta)).toEqual(["Recibida", "En búsqueda", "En espera de proveedor", "Cotizada"])
  })

  it("ubica cada estado del backend en su etapa", () => {
    expect(etapaDelPedido("PENDIENTE")).toBe(0)
    expect(etapaDelPedido("EN_REVISION")).toBe(1)
    expect(etapaDelPedido("EN_ESPERA_TERCERO")).toBe(2)
    expect(etapaDelPedido("COTIZADA")).toBe(3)
  })

  it("cancelada o no cotizada no tienen etapa en la barra", () => {
    expect(etapaDelPedido("CANCELADA")).toBe(-1)
    expect(etapaDelPedido("RECHAZADA")).toBe(-1)
    expect(esEstadoFinalSinCotizar("CANCELADA")).toBe(true)
    expect(esEstadoFinalSinCotizar("RECHAZADA")).toBe(true)
    expect(esEstadoFinalSinCotizar("EN_REVISION")).toBe(false)
  })

  it("muestra nombres claros para el cliente", () => {
    expect(etiquetaEstado("PENDIENTE")).toBe("Recibida")
    expect(etiquetaEstado("EN_ESPERA_TERCERO")).toBe("En espera de proveedor")
    expect(etiquetaEstado("RECHAZADA")).toBe("No se pudo cotizar")
    expect(etiquetaEstado("CANCELADA")).toBe("Cancelada")
  })

  it("RECHAZADA se explica al cliente con el mensaje, no como un error técnico", () => {
    expect(tituloEstadoFinal("RECHAZADA")).toBe("No pudimos cotizar tu solicitud")
    expect(detalleEstadoFinal("RECHAZADA", "  No hay proveedor para este pedido.  ")).toBe("No hay proveedor para este pedido.")
    expect(detalleEstadoFinal("RECHAZADA", null)).toMatch(/correo/i)
    expect(tituloEstadoFinal("CANCELADA")).toBe("Cancelada")
  })

  it("un estado desconocido se muestra legible y no rompe la barra", () => {
    expect(etiquetaEstado("ESTADO_NUEVO")).toBe("Estado nuevo")
    expect(etapaDelPedido("ESTADO_NUEVO")).toBe(0)
  })

  it("D-28: el cliente solo puede cancelar antes de que se cotice", () => {
    expect(puedeCancelar("PENDIENTE")).toBe(true)
    expect(puedeCancelar("EN_REVISION")).toBe(true)
    expect(puedeCancelar("EN_ESPERA_TERCERO")).toBe(false)
    expect(puedeCancelar("COTIZADA")).toBe(false)
    expect(puedeCancelar("CANCELADA")).toBe(false)
  })
})

describe("resumenCotizacion: qué decirle al cliente de la cotización según el estado del pedido", () => {
  it("cotizada: la cotización está lista para revisar", () => {
    expect(resumenCotizacion("COTIZADA")).toMatch(/cotización está lista/i)
  })
  it.each(["PENDIENTE", "EN_REVISION", "EN_ESPERA_TERCERO"])("%s: todavía no hay cotización", (estado) => {
    expect(resumenCotizacion(estado)).toMatch(/todavía no hay cotización/i)
  })
  it("rechazada y cancelada: no habrá cotización", () => {
    expect(resumenCotizacion("RECHAZADA")).toMatch(/no se pudo cotizar/i)
    expect(resumenCotizacion("CANCELADA")).toMatch(/cancelada/i)
  })
})
