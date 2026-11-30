// src/features/cotizaciones/hooks/useCrearCotizacion.ts

import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import { cotizacionesApi } from '@/api/cotizacionesApi';
import type { Cotizacion, CreateCotizacionRequest } from '@/types/cotizacion.types';
import type { AxiosError } from 'axios';

interface ErrorResponse {
  message: string;
  status?: number;
}

/**
 * Hook para crear una nueva cotización
 */
export function useCrearCotizacion(): UseMutationResult<
  Cotizacion,
  AxiosError<ErrorResponse>,
  CreateCotizacionRequest
> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCotizacionRequest) =>
      cotizacionesApi.crearCotizacion(data),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
      queryClient.invalidateQueries({ queryKey: ['cotizaciones-estadisticas'] });
      queryClient.setQueryData(['cotizaciones', data.id], data);
      if (variables.idSolicitud != null) {
        void queryClient.invalidateQueries({ queryKey: ['solicitud-detalle', variables.idSolicitud] })
        void queryClient.invalidateQueries({ queryKey: ['solicitud-items', variables.idSolicitud] })
        void queryClient.invalidateQueries({ queryKey: ['solicitudes-internas'] })
      }
    },
    onError: (error) => {
      console.error('Error al crear cotización:', error);
    },
  });
}