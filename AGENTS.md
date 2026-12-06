# AGENTS.md — Règles de Gouvernance du Projet OncoVision AI

## 1. Stack & Architecture
- **Stack imposée :** Astro + React (îles `client:load`) + Tailwind CSS + Axios + GSAP + Lucide React.
- **Organisation stricte :**
  - `src/services/medicalApi.js` : Tous les appels HTTP externes (`axios.get`) entourés de `try / catch / finally`.
  - `src/data/sampleSlides.js` : Payload JSON unifié des lames histopathologiques et prédictions IA.
  - `src/components/SplashScreen.jsx` : Écran d'accueil avec bip Web Audio et tracé ECG GSAP.
  - `src/components/ExplorerApp.jsx` : Interface principale à 3 colonnes avec balayage laser GSAP.

## 2. Sécurité & Règle Éliminatoire
- **Zéro secret dans Git :** Aucune clé API ou token privé ne doit apparaître dans `src/` ou être commité. `.env` est listé dans `.gitignore`.
- **Explicabilité 100 % :** Chaque ligne de code et chaque appel API doit être clair, commenté et démontrable à l'oral dans l'onglet Réseau (`F12`).

## 3. Design System & Accessibilité
- Avant toute modification UI, consulter `docs/design-system/design-system.html` et `src/styles/tokens.css`.
- Thème Dark Mode clinique (`#0B0F19` fond principal, `#111827` cartes, `#38BDF8` accent cyan).
- Contraste WCAG AA minimum (4.5:1) et zéro débordement horizontal sur mobile (375px) comme sur desktop (1280px+).