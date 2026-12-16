import type { NextConfig } from "next";

/** Keeps links to pages that were merged or removed working. */
const nextConfig: NextConfig = {
  reactStrictMode: true,

  async headers() {
    return [
      {
        source: "/media/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },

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
