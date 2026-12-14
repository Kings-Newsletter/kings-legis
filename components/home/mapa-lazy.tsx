import { MapaEstados } from "@/components/home/mapa-estados";

/** Renderiza o mapa no servidor para que a página não dependa de hidratação React. */
export function MapaLazy() {
  return <MapaEstados />;
}
