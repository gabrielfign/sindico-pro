import type { Metadata, Viewport } from "next";
import { Newsreader, Nunito_Sans } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const nunito = Nunito_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: "Parecer | gestão para síndicos profissionais",
  description:
    "Plataforma para empresas de sindicância e gestão predial. Relatórios de vistoria, demandas, supervisão diária e IA — tudo em um só lugar. Com mais calma — e a mesma força.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "Parecer | gestão para síndicos profissionais",
    description:
      "Plataforma para empresas de sindicância e gestão predial. Relatórios de vistoria, demandas, supervisão diária e IA. Com mais calma — e a mesma força.",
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
    <html lang="pt-BR" className={`${newsreader.variable} ${nunito.variable}`}>
      <body className={nunito.className}>{children}</body>
    </html>
  );
}
