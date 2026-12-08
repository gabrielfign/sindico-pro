import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: "Sindico Pro | Gestão Inteligente do Empreendimento",
  description:
    "Plataforma para empresas de sindicância e gestão predial. Relatórios de vistoria, demandas, supervisão diária e IA — tudo em um só lugar.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "Sindico Pro | Gestão Inteligente do Empreendimento",
    description:
      "Plataforma para empresas de sindicância e gestão predial. Relatórios de vistoria, demandas, supervisão diária e IA.",
    locale: "pt_BR",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
