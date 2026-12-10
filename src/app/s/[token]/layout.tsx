import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Relatório de supervisão | Parecer",
  robots: { index: false, follow: false },
};

export default function SupervisionPublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
