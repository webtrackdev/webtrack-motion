// Permite reutilizar un video dentro de otro (por ejemplo un promocional) sin sus subtítulos ni tarjetas.
import { createContext, useContext } from 'react';

export const HideOverlays = createContext(false);
export const useHideOverlays = () => useContext(HideOverlays);

/** Tamaño del escenario de un video incrustado en otro de distinto formato (la cámara lo usa en vez del del video). */
export const StageSize = createContext<{ width: number; height: number } | null>(null);
