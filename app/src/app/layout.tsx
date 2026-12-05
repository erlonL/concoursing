import Link from "next/link";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Concoursing | Estudos para concursos", description: "Organize seus estudos para concursos. MVP: TJ-RJ Analista de Inteligência Artificial." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>
    <header className="site-header"><div className="container header-inner"><Link href="/" className="brand"><span className="brand-icon" aria-hidden="true">▤</span><span><strong>Concoursing</strong><small>Estudos para concursos</small></span></Link>
      <nav aria-label="Navegação principal"><Link href="/">Início</Link><Link href="/#pratica">Praticar</Link><Link href="/history">Histórico</Link><Link href="/saved">Salvas</Link><Link href="/notes">Notas</Link></nav></div></header>
    <main id="main" className="container main-content">{children}</main>
    <footer className="site-footer"><div className="container">Estudos para concursos · Foco atual: TJ-RJ · Analista de IA</div></footer>
  </body></html>;
}
