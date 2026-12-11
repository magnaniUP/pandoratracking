import "./globals.css";

export const metadata = {
  title: "PandoraTracking — Rastreamento de Campanhas, Cliques e Vendas",
  description:
    "Sistema profissional de rastreamento de campanhas, cliques, visitantes e vendas para gestores de tráfego de marketing de afiliados internacionais.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#F4F7FC] text-[#4A5D78] antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
