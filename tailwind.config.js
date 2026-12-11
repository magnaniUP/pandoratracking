/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          sidebar: '#1E355B',        // Azul marinho profundo elegante (referência da imagem)
          sidebarDark: '#162846',    // Tom escuro base do menu
          sidebarActive: '#2C4B7E',  // Item ativo no menu
          sidebarHover: 'rgba(255, 255, 255, 0.08)',
          sidebarText: '#8EA4C7',    // Texto inativo no menu
          
          primary: '#3A76F0',        // Azul vibrante moderno dos botões (ex: "CREATE CONTACT +")
          primaryHover: '#2A63D8',   // Hover do botão principal
          primarySoft: '#EDF4FE',    // Pílulas e fundos suaves de destaque
          accent: '#5E9BFF',         // Azul claro de realce
          
          canvas: '#F4F7FC',         // Fundo geral da aplicação da imagem de referência
          surface: '#FFFFFF',        // Cards brancos puros
          border: '#E4ECF6',         // Bordas ultra-sutis
          borderLight: '#EDF2F8',    // Bordas de tabelas
          
          title: '#162846',          // Títulos escuros elegantes
          body: '#4A5D78',           // Textos de corpo
          muted: '#8EA4C7',          // Textos secundários e metadados
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 10px 0 rgba(30, 53, 91, 0.04), 0 1px 3px 0 rgba(30, 53, 91, 0.02)',
        cardHover: '0 8px 24px 0 rgba(30, 53, 91, 0.08), 0 2px 6px 0 rgba(30, 53, 91, 0.04)',
        button: '0 4px 14px 0 rgba(58, 118, 240, 0.35)',
        buttonHover: '0 6px 20px 0 rgba(58, 118, 240, 0.45)',
        dropdown: '0 10px 30px 0 rgba(22, 40, 70, 0.12)',
      },
      borderRadius: {
        'card': '16px',
        'sidebar': '24px',
      }
    },
  },
  plugins: [],
};
