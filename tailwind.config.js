/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
    // 🔥 v9.2.4: OPTIMISÉ - Scanner uniquement les fichiers nécessaires (pas tous les JS)
    // Évite de scanner app.js (722Ko) et autres gros fichiers inutilement
    "./public/**/*.html",
    "./public/static/style.css",
    // Ajouter ici les fichiers JS qui utilisent réellement des classes Tailwind dynamiques
    // La plupart des classes sont déjà dans le HTML inline
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
