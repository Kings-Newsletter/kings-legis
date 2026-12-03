import type { TribunalEstadual } from "@/lib/justica";

export function TribunalLink({ tribunal }: { tribunal: TribunalEstadual }) {
  return (
    <a className="tribunal-link" href={tribunal.urlCnj} target="_blank" rel="noopener noreferrer">
      <strong>{tribunal.sigla}</strong>
      <span>Tribunal de Justiça · {tribunal.uf}</span>
      <span>Página do tribunal no CNJ ↗</span>
    </a>
  );
}
