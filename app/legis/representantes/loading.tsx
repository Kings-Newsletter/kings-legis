import { RepresentantesSkeleton } from "@/components/representantes/skeleton";

export default function Loading() {
  return (
    <div className="container pagina pagina-representantes" aria-busy="true">
      <span className="eyebrow">King&apos;s Legis</span>
      <span className="representantes-skeleton-forma skeleton-titulo-pagina" aria-hidden="true" />
      <span className="representantes-skeleton-forma skeleton-lead" aria-hidden="true" />
      <RepresentantesSkeleton />
    </div>
  );
}
