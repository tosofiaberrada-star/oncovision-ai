/**
 * ============================================================================
 * API PROXY REPLICATE (/api/replicate)
 * ============================================================================
 * Rôle : Sert d'intermédiaire sécurisé entre notre interface React et Replicate.
 * Pourquoi ? Pour ne jamais exposer notre clé secrète (REPLICATE_API_TOKEN)
 * dans le navigateur du client, contourner les blocages CORS, et convertir
 * nos lames locales (/slides/...) en Base64 pour les serveurs GPU Replicate.
 */

import fs from 'node:fs';
import path from 'node:path';

// Obligatoire dans Astro pour que cette route API s'exécute côté serveur à chaque appel
export const prerender = false;

export async function POST({ request }) {
    try {
        // 1. Récupération des paramètres envoyés par ExplorerApp.jsx
        const { modelVersion, input } = await request.json();

        // 2. Lecture de la clé API stockée dans le fichier .env à la racine du projet
        const apiToken = import.meta.env.REPLICATE_API_TOKEN || process.env.REPLICATE_API_TOKEN;

        if (!apiToken) {
            return new Response(
                JSON.stringify({ error: 'Clé REPLICATE_API_TOKEN manquante dans le fichier .env' }),
                { status: 500, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 2 bis. Conversion de l'image locale (/slides/...) en Base64 (Data URI)
        // Reproduit exactement l'upload manuel sur le site Replicate pour éviter les erreurs 403/404
        const preparedInput = { ...input };

        if (preparedInput.image && preparedInput.image.startsWith('/')) {
            const relativePath = preparedInput.image.replace(/^\/+/, '');
            const localFilePath = path.join(process.cwd(), 'public', relativePath);

            if (!fs.existsSync(localFilePath)) {
                return new Response(
                    JSON.stringify({ error: `Image locale introuvable : ${localFilePath}` }),
                    { status: 404, headers: { 'Content-Type': 'application/json' } }
                );
            }

            const fileBuffer = fs.readFileSync(localFilePath);
            const ext = path.extname(localFilePath).toLowerCase();
            const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
            preparedInput.image = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
        }

        // 3. Lancement de la prédiction sur les serveurs GPU de Replicate
        const createResponse = await fetch('https://api.replicate.com/v1/predictions', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiToken}`,
                'Content-Type': 'application/json',
                // "Prefer: wait" demande à Replicate d'attendre la fin du calcul (jusqu'à 60s)
                // avant de répondre, ce qui évite d'avoir à coder une boucle d'attente complexe.
                Prefer: 'wait'
            },
            body: JSON.stringify({
                version: modelVersion, // L'identifiant à 64 caractères du modèle
                input: preparedInput   // Les données d'entrée avec l'image encodée en Base64
            })
        });

        const prediction = await createResponse.json();

        if (!createResponse.ok) {
            console.error('[Replicate HTTP Error]:', prediction);
            return new Response(
                JSON.stringify({ error: prediction.detail || 'Erreur lors de l’appel Replicate' }),
                { status: createResponse.status, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 4. Si le GPU met plus de 60s à démarrer ("cold boot"), on interroge l'URL de suivi
        let result = prediction;
        while (result.status === 'starting' || result.status === 'processing') {
            await new Promise((resolve) => setTimeout(resolve, 2000)); // Pause de 2 secondes
            const pollResponse = await fetch(result.urls.get, {
                headers: { Authorization: `Bearer ${apiToken}` }
            });
            result = await pollResponse.json();
        }

        // Affichage du résultat dans le terminal Node.js pour suivre l'exécution en direct
        if (result.status === 'failed') {
            console.error('[Replicate Failed]:', result.error, result.logs);
        } else {
            console.log('[Replicate Succeeded]:', result.id);
        }

        // 5. Renvoi du résultat final au navigateur (ExplorerApp.jsx)
        return new Response(JSON.stringify(result), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (err) {
        console.error('[Proxy Error]:', err);
        return new Response(
            JSON.stringify({ error: `Erreur interne du serveur proxy : ${err.message}` }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
}