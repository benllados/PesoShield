import type { NextConfig } from "next";

/** Keeps links to pages that were merged or removed working. */
const nextConfig: NextConfig = {
  reactStrictMode: true,

  async redirects() {
    return [
      { source: "/presupuesto", destination: "/mi-mes", permanent: true },
      { source: "/movimientos", destination: "/mi-mes", permanent: false },
      { source: "/login", destination: "/cuenta", permanent: false },
      { source: "/perfil", destination: "/cuenta", permanent: false },
      { source: "/resumen", destination: "/mi-mes", permanent: true },
      { source: "/simulador", destination: "/convertir", permanent: true },
      { source: "/historial", destination: "/convertir", permanent: true },
    ];
  },
};

export default nextConfig;
