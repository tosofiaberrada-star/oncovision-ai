# OncoVision AI

Application web d'aide à l'analyse anatomopathologique en oncologie. Elle combine une visionneuse histologique interactive, un pipeline d'inférence IA multi-smodèles sur GPU et un croisement temps réel avec quatre bases cliniques publiques (essais cliniques, thérapies ciblées, remboursement France, codes CIM-10).

---

## Stack technique

* **Framework SSR & Routing :** [Astro](https://astro.build/) (`output: 'server'` dans `astro.config.mjs`)
* **UI Interactive (Islands Architecture) :** React 19 (`client:load` sur `ExplorerApp`) + Tailwind CSS v4 (`@tailwindcss/vite`)
* **Animations & Audio :** GSAP (tracé ECG au boot, balayage laser de scan) + Web Audio API
* **Réseau & Proxies Backend :** `fetch` natif côté client + deux endpoints serveur Node Astro (`/api/replicate` et `/api/medical-proxy`)
* **Prérequis runtime :** Node.js `>=22.23.4`

> **Suivi de projet (Kanban) :** `<ajouter le lien GitHub Projects / Trello>`

---

## Architecture & enchaînement d'exécution

```text
oncovision-ai/
├── astro.config.mjs                 # SSR Astro + React + Tailwind v4
├── AGENTS.md                        # Règles d'architecture, sécurité et UI
├── .agent/skills/                   # Skills projet (coach-code, mon-style-onco)
├── docs/
│   └── design-system/
│       └── design-system.html       # Design System Dark Mode clinique (WCAG AA)
├── public/
│   └── slides/                      # Lames H&E locales (sein_04.jpg, poumon_12.jpg)
└── src/
    ├── pages/
    │   ├── index.astro              # Entrée SSR "/" -> hydrate <ExplorerApp client:load />
    │   └── API/
    │       ├── replicate.js         # Proxy POST /api/replicate (token + Base64 + polling GPU)
    │       └── medical-proxy.js     # Relais POST /api/medical-proxy (allowlist anti-CORS)
    ├── components/
    │   ├── SplashScreen.jsx         # Écran d'intro ECG GSAP + Web Audio (4.4s)
    │   └── ExplorerApp.jsx          # Interface 3 colonnes, state React & orchestration IA/APIs
    ├── services/
    │   └── medicalApi.js            # Couche HTTP isolée (try/catch/finally + JSDoc)
    ├── data/
    │   └── sampleSlides.js          # Dossiers patients, coordonnées SVG & fallback local
    └── styles/
        ├── tokens.css               # Design tokens (#0B0F19, #111827, #38BDF8...)
        └── global.css               # Import Tailwind v4 + tokens
```

### En résumé, ce qui tourne derrière :
1. **Boot SSR (`GET /`) :** `index.astro` sert le shell HTML et hydrate `<ExplorerApp client:load />` dans le navigateur. `SplashScreen.jsx` joue l'intro ECG (GSAP + Web Audio) en overlay pendant que React monte l'interface.
2. **Chargement patient (`useEffect([currentCase])`) :** Au montage et à chaque changement de patient (`#PAT-9104` / `#PAT-8492`), `ExplorerApp.jsx` lit les données locales dans `sampleSlides.js` et lance 3 flux asynchrones via `medicalApi.js` (avec gestion des états `loading`, `error`, `empty` et guard `isCancelled` contre les race conditions).
3. **Stratégie réseau (`fetchJsonWithCorsFallback`) :** Chaque API publique est d'abord appelée en direct depuis le navigateur (traçable dans `F12` → Réseau). En cas de blocage CORS, le client bascule automatiquement sur le relais SSR `/api/medical-proxy` (protégé par une allowlist stricte de domaines).
4. **Inférence GPU à la demande (`Re-scanner` & `VQA`) :** `runReplicateModel` envoie un `POST /api/replicate`. Le serveur Node lit `REPLICATE_API_TOKEN` depuis `.env`, encode l'image locale `public/slides/...` en Data URI Base64, appelle Replicate avec `Prefer: wait` et gère le polling (`urls.get`) si le GPU est en cold boot.

---

## APIs externes & Pipeline IA

### 4 APIs médicales publiques (sans clé) — `src/services/medicalApi.js`
| Service | Endpoint & Méthode | Rôle dans l'application |
| :--- | :--- | :--- |
| **ClinicalTrials.gov v2** | `GET https://clinicaltrials.gov/api/v2/studies` | Récupère jusqu'à 5 essais `RECRUITING` filtrés par sous-type `KEEP` et biomarqueur. |
| **CIViC GraphQL v2** | `POST https://civicdb.org/api/graphql` | Recherche les thérapies ciblées `ACCEPTED` liées au gène (`genes(name)` → `molecularProfiles` → `evidenceItems`). |
| **BDPM France** | `GET https://medicaments-api.giygas.dev/v1/medicaments` | Vérifie la commercialisation (code CIS) et le taux/statut de remboursement en France (DCI + noms commerciaux). |
| **NLM ClinicalTables** | `GET https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search` | Traduit la pathologie du dossier en codes normalisés CIM-10 (`data[3]`). |

### Pipeline 7 IA
* **4 modèles GPU sur Replicate (`/api/replicate`, `Promise.allSettled`) :**
  * `KEEP` (classification zéro-shot & ROI), `Phikon-v2` (embeddings histologiques), `Cellpose-SAM` (segmentation cellulaire) — déclenchés par **Re-scanner (7 IA)**.
  * `Patho-R1-7B` (assistant multimodal VQA sur GPU A100) — déclenché par le formulaire **Analyser**.
* **3 modèles en fallback déterministe (`src/data/sampleSlides.js`) :**
  * `d4data/biomedical-ner-all` (notes et tags cliniques), `HistoPLUS` (phénotypage couleur des cellules SVG), `BioMistral-7B` (compte-rendu structuré).

---

## Installation & lancement en local

```powershell
# 1. Installer les dépendances (si nécessaire dans un clone neuf, vérifier que react, @astrojs/react, gsap et tailwindcss sont listés dans package.json)
npm install

# 2. Configurer le token Replicate côté serveur (ignoré par .gitignore)
Set-Content -Path .env -Value "REPLICATE_API_TOKEN=r8_votre_cle_replicate"

# 3. Démarrer le serveur de développement Astro SSR
npm run dev
```

Application accessible sur **`http://localhost:4321/`**.

### Scripts disponibles
* `npm run dev` : serveur local avec HMR (`astro dev`)
* `npm run build` : build de production (`output: 'server'` nécessite un adaptateur Astro pour le déploiement, ex. `@astrojs/netlify` ou `@astrojs/node`)
* `npm run preview` : prévisualisation du build

---

## Sécurité & bonnes pratiques
* **Zéro secret côté client :** `REPLICATE_API_TOKEN` reste confiné dans `.env` (exclu par `.gitignore`) et lu uniquement dans `src/pages/API/replicate.js`.
* **Proxy médical sécurisé :** `src/pages/API/medical-proxy.js` autorise uniquement le protocole HTTPS vers `clinicaltrials.gov`, `civicdb.org`, `medicaments-api.giygas.dev` et `clinicaltables.nlm.nih.gov` (protection SSRF).
