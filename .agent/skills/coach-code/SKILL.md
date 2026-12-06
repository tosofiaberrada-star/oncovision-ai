---
name: coach-code
description: Prépare la maîtrise orale des appels API et vérifie la qualité du code avant tout commit.
---

# Checklist de validation technique (Règle MOD-08)

Avant de valider un composant ou un service API :
1. Vérifier que chaque appel `axios.get(...)` est isolé dans `src/services/medicalApi.js` et protégé par `try / catch / finally`.
2. Vérifier que les trois états UI sont gérés : chargement (`isLoading`), erreur (`errorMessage`) et liste vide.
3. Rédiger un commentaire JSDoc clair au-dessus de chaque fonction API précisant :
   - L'URL exacte et la méthode HTTP (`GET`).
   - Les paramètres envoyés (`params`).
   - La structure exacte du JSON reçu (`res.data`).