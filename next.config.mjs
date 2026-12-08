/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // pdf-parse v2 carrega um binário nativo (@napi-rs/canvas) via worker;
    // sem isso o webpack tenta empacotar o .node e o build quebra.
    // mammoth entra junto para manter a extração de DOCX fora do bundle.
    serverComponentsExternalPackages: ["pdf-parse", "mammoth"],
  },
  async redirects() {
    // Sunset do /admin/* (doc F12 da origem): as rotas antigas do SYNDIC-APP
    // redirecionam para as novas rotas do Sindico Pro (Bloco 8, 07/12/2026).
    // Desvios documentados (a origem não tem o id do imóvel na URL):
    // - /admin/reports/new não carrega o id do imóvel, então vai para o
    //   catálogo em vez de /empreendimentos/[id]/gerencial/novo.
    // - /admin/reports/[reportId]/edit também não carrega o id do imóvel,
    //   então vai para o catálogo em vez de
    //   /empreendimentos/[id]/gerencial/[reportId]/editar.
    return [
      { source: "/admin", destination: "/dashboard", permanent: false },
      {
        source: "/admin/properties",
        destination: "/empreendimentos",
        permanent: false,
      },
      {
        source: "/admin/properties/new",
        destination: "/empreendimentos/novo",
        permanent: false,
      },
      {
        source: "/admin/properties/:id/edit",
        destination: "/empreendimentos/:id/editar",
        permanent: false,
      },
      {
        source: "/admin/reports",
        destination: "/empreendimentos",
        permanent: false,
      },
      {
        source: "/admin/reports/new",
        destination: "/empreendimentos",
        permanent: false,
      },
      {
        source: "/admin/reports/:reportId/edit",
        destination: "/empreendimentos",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
