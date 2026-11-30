// src/lib/validators/cotizacion.schema.ts

import { z } from 'zod';
import { CondicionPago, Moneda, EstadoCotizacion } from '@/types/cotizacion.types';

export const cotizacionDetalleSchema = z
  .object({
    id: z.number().optional(),
    /** Nombre del producto o servicio elegido del catálogo (se usa como descripción de la línea). */
    producto: z.string().trim().min(1, 'Busca y elige un producto o servicio'),
    servicio: z.string().optional(),
    idProducto: z.number().optional(),
    idServicio: z.number().optional(),
    idUnidadMedida: z.number().optional(),
    /** Repuesto o servicio: la línea solo busca en su propio catálogo (no se envía al backend). */
    tipoItem: z.enum(['producto', 'servicio']).optional(),
    cantidad: z.number().min(1, 'La cantidad debe ser mayor a 0'),
    precioUnitario: z.number({ message: 'Ingresa el precio unitario' }).positive('El precio unitario debe ser mayor a 0'),
    /** Costo unitario en la moneda de la cotización. Se envía y se vuelve a guardar con la línea. */
    costoUnitario: z.number().min(0, 'El costo no puede ser negativo').optional(),
    /** Porcentaje de esa línea. Vacío solo si nunca se guardó: no se inventa 0 %. */
    margenPorcentaje: z.number().min(0, 'El margen no puede ser negativo').max(90, 'El margen debe estar entre 0 y 90 %').optional(),
    /** Margen mínimo de la escala para este ítem; solo para avisar si se cotiza por debajo. */
    margenMinimo: z.number().optional(),
    subtotal: z.number().min(0),
    descripcion: z.string().optional(),
    origen: z.enum(['NACIONAL', 'IMPORTADO']).optional(),
    idSourcing: z.number().optional(),
  })

export type CotizacionDetalleFormData = z.infer<typeof cotizacionDetalleSchema>;

export const crearCotizacionSchema = z.object({
  clienteId: z.number().min(1, 'Debe seleccionar un cliente'),
  condicionPago: z.nativeEnum(CondicionPago, {
    message: 'Debe seleccionar una condición de pago válida',
  }),
  moneda: z.nativeEnum(Moneda, {
    message: 'Debe seleccionar una moneda válida',
  }),
  observaciones: z.string().max(1000, 'Las observaciones no pueden exceder 1000 caracteres').optional(),
  /** Si viene de una solicitud interna, el backend pasa esa solicitud a COTIZADA. */
  idSolicitud: z.number().optional(),
  detalles: z.array(cotizacionDetalleSchema).min(1, 'Debe agregar al menos un detalle'),
});

export type CrearCotizacionFormData = z.infer<typeof crearCotizacionSchema>;

export const filtrosCotizacionSchema = z.object({
  estadoCotizacion: z.nativeEnum(EstadoCotizacion).optional(),
  clienteId: z.number().optional(),
  moneda: z.nativeEnum(Moneda).optional(),
  page: z.number().min(0).default(0),
  size: z.number().min(5).max(100).default(10),
  sortBy: z.string().default('fechaCotizacion'),
  sortDir: z.enum(['ASC', 'DESC']).default('DESC'),
});

export type FiltrosCotizacionFormData = z.infer<typeof filtrosCotizacionSchema>;

export const cambiarEstadoCotizacionSchema = z.object({
  estadoNuevo: z.nativeEnum(EstadoCotizacion, {
    message: 'Debe seleccionar un estado válido',
  }),
  observaciones: z.string().max(500, 'Las observaciones no pueden exceder 500 caracteres').optional(),
});

export type CambiarEstadoCotizacionFormData = z.infer<typeof cambiarEstadoCotizacionSchema>;

export const enviarCotizacionSchema = z.object({
  correoDestinatario: z.string().email('Debe ingresar un correo válido'),
  asunto: z.string().min(3, 'El asunto debe tener al menos 3 caracteres').max(200),
  mensaje: z.string().min(10, 'El mensaje debe tener al menos 10 caracteres').max(2000),
  incluirDetalles: z.boolean(),
});

export type EnviarCotizacionFormData = z.infer<typeof enviarCotizacionSchema>;