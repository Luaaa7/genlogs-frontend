import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { portalCotizacionesApi, type CotizacionPortal } from "@/api/portalCotizacionesApi"
import { RECOMENDACION_CAMBIOS } from "../lib/decisionPortal"
import { MisCotizacionesPage } from "./MisCotizacionesPage"
import { CotizacionPortalDetallePage } from "./CotizacionPortalDetallePage"

function renderEn(ruta: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/portal/cotizaciones" element={<MisCotizacionesPage />} />
          <Route path="/portal/cotizaciones/:id" element={<CotizacionPortalDetallePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const vigente = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)

const enviada: CotizacionPortal = {
  id: 7, codigo: "COT-2026-7", fechaCotizacion: "2026-11-10", fechaValidez: vigente, estado: "Enviada",
  subtotal: 1059.75, igv: 190.75, total: 1250.5, moneda: "USD",
  lineas: [{ descripcion: "Filtro de aceite 1R-0750", cantidad: 2, unidad: "UND", precioUnitario: 625.25, importe: 1250.5 }],
}
const aprobada: CotizacionPortal = { ...enviada, id: 8, codigo: "COT-2026-8", estado: "Aprobada", numeroOcCliente: "OC-4500123" }

describe("Mis cotizaciones (portal)", () => {
  beforeEach(() => vi.restoreAllMocks())

  it("lista las cotizaciones con estado, total y N.º de OC si ya tiene", async () => {
    vi.spyOn(portalCotizacionesApi, "listar").mockResolvedValue([enviada, aprobada])
    renderEn("/portal/cotizaciones")

    expect(await screen.findByText("COT-2026-7")).toBeTruthy()
    expect(screen.getByText("Enviada")).toBeTruthy()
    expect(screen.getByText("Aprobada")).toBeTruthy()
    expect(screen.getByText(/OC-4500123/)).toBeTruthy()
    expect(screen.getAllByText(/1,250\.50|1 250,50|1\.250,50/).length).toBeGreaterThan(0)
  })

  it("sin cotizaciones muestra un mensaje claro", async () => {
    vi.spyOn(portalCotizacionesApi, "listar").mockResolvedValue([])
    renderEn("/portal/cotizaciones")
    expect(await screen.findByText(/todavía no tienes cotizaciones/i)).toBeTruthy()
  })
})

describe("Detalle de cotización: revisar y aprobar en 2 clics", () => {
  beforeEach(() => vi.restoreAllMocks())

  it("mientras se registra la aprobación, el botón dice «Aceptando...» con spinner y queda deshabilitado", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    vi.spyOn(portalCotizacionesApi, "aprobar").mockReturnValue(new Promise(() => {}))
    renderEn("/portal/cotizaciones/7")
    await screen.findByText("Filtro de aceite 1R-0750")
    fireEvent.click(screen.getByRole("button", { name: "Sí, acepto la cotización" }))
    fireEvent.click(await screen.findByRole("button", { name: /^Sí, acepto$/ }))

    const boton = await screen.findByRole("button", { name: "Aceptando..." })
    expect(boton.hasAttribute("disabled")).toBe(true)
    expect(boton.firstElementChild?.getAttribute("class")).toContain("animate-spin")
  })

  it("mientras se registra el rechazo, el botón dice «Enviando...» con spinner y queda deshabilitado", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    vi.spyOn(portalCotizacionesApi, "rechazar").mockReturnValue(new Promise(() => {}))
    renderEn("/portal/cotizaciones/7")
    await screen.findByText("Filtro de aceite 1R-0750")
    fireEvent.click(screen.getByRole("button", { name: "No acepto la cotización" }))
    fireEvent.click(await screen.findByRole("button", { name: "Sí, no acepto" }))

    const boton = await screen.findByRole("button", { name: "Enviando..." })
    expect(boton.hasAttribute("disabled")).toBe(true)
    expect(boton.firstElementChild?.getAttribute("class")).toContain("animate-spin")
  })

  it("muestra las líneas y aprueba con Aprobar → Confirmar", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    const aprobar = vi.spyOn(portalCotizacionesApi, "aprobar").mockResolvedValue({
      ...enviada, estado: "Aceptada por el cliente", codigoEstado: "ACEPTADA_CLIENTE",
    })
    renderEn("/portal/cotizaciones/7")

    expect(await screen.findByText("Filtro de aceite 1R-0750")).toBeTruthy()
    expect(screen.getByText("Subtotal")).toBeTruthy()
    expect(screen.getByText("IGV")).toBeTruthy()
    expect(screen.getByText("Total")).toBeTruthy()
    expect(screen.getByText(/1,?059\.75|1\.059,75/)).toBeTruthy()
    expect(screen.getByText(/190\.75|190,75/)).toBeTruthy()
    expect(screen.getAllByText(/1,250\.50|1 250,50|1\.250,50/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole("button", { name: "Sí, acepto la cotización" }))
    fireEvent.click(await screen.findByRole("button", { name: /^Sí, acepto$/ }))

    await waitFor(() => expect(aprobar).toHaveBeenCalledWith(7, undefined))
    expect(await screen.findByText("Tu cotización fue aceptada. Estamos generando tu orden de compra.")).toBeTruthy()
  })

  it("con RUC muestra N.º y PDF de OC al aprobar y los envía", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    const aprobar = vi.spyOn(portalCotizacionesApi, "aprobar").mockResolvedValue({
      ...enviada, estado: "Aceptada por el cliente", codigoEstado: "ACEPTADA_CLIENTE", numeroOcCliente: "OC-4500",
    })
    renderEn("/portal/cotizaciones/7")
    await screen.findByText("Filtro de aceite 1R-0750")
    expect(screen.getByLabelText("N.º de tu orden de compra")).toBeTruthy()
    expect(screen.getByLabelText("PDF de tu OC")).toBeTruthy()
    fireEvent.change(screen.getByLabelText("N.º de tu orden de compra"), { target: { value: "OC-4500" } })
    fireEvent.click(screen.getByRole("button", { name: "Sí, acepto la cotización" }))
    fireEvent.click(await screen.findByRole("button", { name: /^Sí, acepto$/ }))
    await waitFor(() => expect(aprobar).toHaveBeenCalledWith(7, undefined, { numeroOcCliente: "OC-4500", archivo: undefined }))
  })

  it("al aceptar, el aviso usa la respuesta del POST sin recargar el detalle", async () => {
    const detalle = vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    vi.spyOn(portalCotizacionesApi, "aprobar").mockResolvedValue({
      ...enviada,
      estado: "Aceptada por el cliente",
      codigoEstado: "ACEPTADA_CLIENTE",
      ordenCompra: { numero: "0008-10", estado: "Registrada" },
    })
    renderEn("/portal/cotizaciones/7")
    await screen.findByText("Filtro de aceite 1R-0750")
    fireEvent.click(screen.getByRole("button", { name: "Sí, acepto la cotización" }))
    fireEvent.click(await screen.findByRole("button", { name: /^Sí, acepto$/ }))

    expect(await screen.findByText("Tu cotización fue aceptada y pasó a orden de compra N.º 0008-10 · Estado: Registrada.")).toBeTruthy()
    expect(detalle).toHaveBeenCalledTimes(1)
  })

    it("si no vienen subtotal ni igv, muestra el total y no inventa cifras", async () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { subtotal: _subtotal, igv: _igv, ...sinDesglose } = enviada
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(sinDesglose)
    renderEn("/portal/cotizaciones/7")

    expect(await screen.findByText("Total")).toBeTruthy()
    expect(screen.getAllByText(/1,250\.50|1 250,50|1\.250,50/).length).toBeGreaterThan(0)
    expect(screen.queryByText("Subtotal")).toBeNull()
    expect(screen.queryByText("IGV")).toBeNull()
  })

  it("no acepta enviando el motivo que escribió el cliente", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    const rechazar = vi.spyOn(portalCotizacionesApi, "rechazar").mockResolvedValue({
      ...enviada, estado: "Rechazada", codigoEstado: "RECHAZADA",
    })
    renderEn("/portal/cotizaciones/7")
    await screen.findByText("Filtro de aceite 1R-0750")

    fireEvent.click(screen.getByRole("button", { name: "No acepto la cotización" }))
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "  Precio alto para este pedido  " } })
    fireEvent.click(await screen.findByRole("button", { name: "Sí, no acepto" }))

    await waitFor(() => expect(rechazar).toHaveBeenCalledWith(7, "Precio alto para este pedido"))
    expect(await screen.findByText("No aceptaste esta cotización.")).toBeTruthy()
  })

  it("pide cambios con la recomendación sugerida", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    const pedirCambios = vi.spyOn(portalCotizacionesApi, "pedirCambios").mockResolvedValue({
      ...enviada, estado: "En negociación", codigoEstado: "EN_NEGOCIACION",
    })
    renderEn("/portal/cotizaciones/7")
    await screen.findByText("Filtro de aceite 1R-0750")

    fireEvent.click(screen.getByRole("button", { name: "Quiero cambios" }))
    expect((screen.getByLabelText("Recomendación") as HTMLTextAreaElement).value).toBe(RECOMENDACION_CAMBIOS.PRECIO)
    fireEvent.click(await screen.findByRole("button", { name: "Enviar recomendación" }))

    await waitFor(() => expect(pedirCambios).toHaveBeenCalledWith(7, RECOMENDACION_CAMBIOS.PRECIO))
    expect(await screen.findByText("Recibimos tu pedido de cambios. Te enviaremos una nueva propuesta.")).toBeTruthy()
  })

  it("si ya está aprobada no muestra los botones y sí el N.º de OC", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(aprobada)
    renderEn("/portal/cotizaciones/8")

    expect(await screen.findByText(/OC-4500123/)).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Sí, acepto la cotización" })).toBeNull()
    expect(screen.queryByRole("button", { name: "No acepto la cotización" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Quiero cambios" })).toBeNull()
  })

  it("en Anulada se lee Anulada y el motivo; en otro estado el motivo no se muestra", async () => {
    const anulada: CotizacionPortal = {
      ...enviada, id: 9, codigo: "COT-2026-9", estado: "ANULADA", codigoEstado: "ANULADA",
      motivoAnulacion: "La minera canceló el pedido",
    }
    const enviadaConMotivo: CotizacionPortal = { ...enviada, motivoAnulacion: "No debe verse" }
    const detalle = vi.spyOn(portalCotizacionesApi, "detalle").mockImplementation(async (id) => (id === 9 ? anulada : enviadaConMotivo))

    const lista = vi.spyOn(portalCotizacionesApi, "listar").mockResolvedValue([anulada, enviadaConMotivo])
    const listado = renderEn("/portal/cotizaciones")
    expect(await screen.findByText("Anulada")).toBeTruthy()
    expect(screen.getByText("Motivo: La minera canceló el pedido")).toBeTruthy()
    expect(screen.queryByText("No debe verse")).toBeNull()
    expect(screen.queryByText("Motivo: No debe verse")).toBeNull()
    listado.unmount()
    lista.mockRestore()

    detalle.mockResolvedValue(anulada)
    const vistaAnulada = renderEn("/portal/cotizaciones/9")
    expect(await screen.findByText("Anulada")).toBeTruthy()
    expect(screen.getByText("Motivo: La minera canceló el pedido")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Sí, acepto la cotización" })).toBeNull()
    vistaAnulada.unmount()

    detalle.mockResolvedValue(enviadaConMotivo)
    renderEn("/portal/cotizaciones/7")
    expect(await screen.findByText("Filtro de aceite 1R-0750")).toBeTruthy()
    expect(screen.getByText("Enviada")).toBeTruthy()
    expect(screen.queryByText("Anulada")).toBeNull()
    expect(screen.queryByText("No debe verse")).toBeNull()
    expect(screen.queryByText(/Motivo:/)).toBeNull()
  })

  it("si el backend rechaza la decisión, muestra su mensaje", async () => {
    vi.spyOn(portalCotizacionesApi, "detalle").mockResolvedValue(enviada)
    vi.spyOn(portalCotizacionesApi, "aprobar").mockRejectedValue({
      isAxiosError: true, response: { status: 400, data: { message: "La cotización está vencida" } },
    })
    renderEn("/portal/cotizaciones/7")
    await screen.findByText("Filtro de aceite 1R-0750")

    fireEvent.click(screen.getByRole("button", { name: "Sí, acepto la cotización" }))
    fireEvent.click(await screen.findByRole("button", { name: /^Sí, acepto$/ }))

    expect(await screen.findByText("La cotización está vencida")).toBeTruthy()
  })
})
