---
name: mon-style-onco
description: Garantit la cohérence visuelle Dark Mode clinique d'OncoVision AI à partir du Design System.
---

# Référence obligatoire : docs/design-system/design-system.html

Avant toute création ou modification d'un composant React ou d'une page Astro :
1. Respecter strictement les variables définies dans `src/styles/tokens.css` (`--bg-app: #0B0F19`, `--bg-surface: #111827`, `--accent-primary: #38BDF8`).
2. Utiliser des bordures fines `1px solid #1E293B` et des coins arrondis `8px` (`rounded-lg`).
3. Conserver les codes couleurs sémantiques des modèles IA :
   - Cellules tumorales (`Cellpose`) : Rouge `#EF4444`
   - Lymphocytes (`TILs`) : Vert émeraude `#10B981`
   - Fibroblastes / Stroma (`HistoPLUS`) : Bleu `#3B82F6`
   - Zone critique (`KEEP`) : Cyan `#38BDF8`
4. Vérifier que la mise en page s'adapte proprement de `375px` (1 colonne empilée) à `1280px+` (3 colonnes).