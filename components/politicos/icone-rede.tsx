/** Ícones simples (traço) das redes sociais da ficha. Desenhados aqui, sem depender de biblioteca. */
export function IconeRede({ nome }: { nome: string }) {
  const comum = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };
  switch (nome) {
    case "Instagram":
      return (
        <svg {...comum}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
        </svg>
      );
    case "Facebook":
      return (
        <svg {...comum}>
          <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V21M6 11h8" />
        </svg>
      );
    case "X":
      return (
        <svg {...comum}>
          <path d="M4 4l16 16M20 4L4 20" />
        </svg>
      );
    case "YouTube":
      return (
        <svg {...comum}>
          <rect x="2.5" y="5" width="19" height="14" rx="4" />
          <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" />
        </svg>
      );
    case "TikTok":
      return (
        <svg {...comum}>
          <path d="M13 3v12a4 4 0 1 1-4-4M13 3c.5 3 2.5 5 6 5" />
        </svg>
      );
    case "Threads":
      return (
        <svg {...comum}>
          <circle cx="12" cy="12" r="4" />
          <path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1" />
        </svg>
      );
    case "LinkedIn":
      return (
        <svg {...comum}>
          <path d="M7 10v7M7 7v.01M11 17v-7M11 13a3 3 0 0 1 6 0v4" />
        </svg>
      );
    default:
      return (
        <svg {...comum}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      );
  }
}
