// Datas "de calendário" são calculadas no servidor: fixamos o fuso do negócio.
process.env.TZ = process.env.TZ || "America/Sao_Paulo";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts"],
    // bibliotecas de exportação com arquivos de dados (fontes, etc.) rodam fora do bundle
    serverComponentsExternalPackages: ["pdfkit", "exceljs"],
  },
};

export default nextConfig;
