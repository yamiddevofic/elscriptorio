import { almacen } from './almacen.ts';

/** Cuánto se ha acercado la persona al scriptorio. Nulo: lo mira desde la sala. */
export const cercania = almacen<'mesa' | 'libro'>();

/** La barra de la portada ya no está a la vista: la cabecera pone la suya. */
export const sinBarra = almacen<true>();

/** Un paso atrás: del libro a la mesa, y de la mesa a la sala. */
export const alejarse = () => cercania.poner(cercania.leer() === 'libro' ? 'mesa' : null);
