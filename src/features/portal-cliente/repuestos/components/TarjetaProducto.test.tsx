import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import type { RepuestoPortal } from "../repuestosApi"
import { TarjetaProducto } from "./TarjetaProducto"

const base: RepuestoPortal = {
  idProducto: 2, nombre: "Rodamiento 6205", descripcion: null, marca: "SKF", numeroParte: "6205-2RS", idCategoria: 5,
  categoria: "Rodamientos", unidad: "Unidad", tipoRepuesto: "ALTERNATIVO", plazoEntrega: "24 a 48 horas",
  urlImagen: "https://res.cloudinary.com/demo/image/upload/v1/repuestos/6205.jpg", precioReferencial: 48.5, moneda: "PEN",
}

function pintar(repuesto: RepuestoPortal) {
  return render(<ul><TarjetaProducto repuesto={repuesto} enPedido={0} onAgregar={vi.fn()} /></ul>)
}

describe("TarjetaProducto del portal: foto del repuesto", () => {
  it("muestra la foto verificada del repuesto, liviana y con carga diferida", () => {
    pintar(base)
    const foto = screen.getByRole("img", { name: "Rodamiento 6205" })
    expect(foto.getAttribute("src")).toBe("https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_400/v1/repuestos/6205.jpg")
    expect(foto.getAttribute("loading")).toBe("lazy")
  })

  it("cada tarjeta usa la foto de su propio repuesto", () => {
    render(
      <ul>
        <TarjetaProducto repuesto={base} enPedido={0} onAgregar={vi.fn()} />
        <TarjetaProducto repuesto={{ ...base, idProducto: 3, nombre: "Filtro 1R-0750", urlImagen: "https://cdn.genlogs.test/filtro.jpg" }} enPedido={0} onAgregar={vi.fn()} />
      </ul>,
    )
    expect(screen.getByRole("img", { name: "Rodamiento 6205" }).getAttribute("src")).toContain("6205.jpg")
    expect(screen.getByRole("img", { name: "Filtro 1R-0750" }).getAttribute("src")).toBe("https://cdn.genlogs.test/filtro.jpg")
  })

  it("si la foto no carga, no queda rota: vuelve a la composición de su categoría", () => {
    const { container } = pintar(base)
    fireEvent.error(screen.getByRole("img", { name: "Rodamiento 6205" }))
    expect(screen.queryByRole("img", { name: "Rodamiento 6205" })).toBeNull()
    expect(container.querySelector("li > div")?.className).toContain("h-24")
  })

  it("si cambia la foto del repuesto, vuelve a intentarla", () => {
    const { rerender } = pintar(base)
    fireEvent.error(screen.getByRole("img", { name: "Rodamiento 6205" }))
    rerender(<ul><TarjetaProducto repuesto={{ ...base, urlImagen: "https://cdn.genlogs.test/6205-nueva.jpg" }} enPedido={0} onAgregar={vi.fn()} /></ul>)
    expect(screen.getByRole("img", { name: "Rodamiento 6205" }).getAttribute("src")).toBe("https://cdn.genlogs.test/6205-nueva.jpg")
  })

  it("sin foto muestra la composición de su categoría, sin imagen inventada", () => {
    pintar({ ...base, urlImagen: null })
    expect(screen.queryByRole("img", { name: "Rodamiento 6205" })).toBeNull()
  })
})
