/**
 * ============================================================================
 * API PROXY MÉDICALE (/api/medical-proxy)
 * ============================================================================
 * Rôle : Relais serveur sécurisé pour les APIs médicales publiques
 * (CIViC, BDPM, NLM, ClinicalTrials) en cas de blocage CORS côté navigateur.
 * Limite strictement les appels aux domaines médicaux autorisés (allowlist).
 */

export const prerender = false;

const ALLOWED_HOSTS = new Set([
    'clinicaltrials.gov',
    'civicdb.org',
    'medicaments-api.giygas.dev',
    'clinicaltables.nlm.nih.gov'
]);

export async function POST({ request }) {
    try {
        const { url, method = 'GET', headers = {}, body = null } = await request.json();

        if (!url || typeof url !== 'string') {
            return new Response(
                JSON.stringify({ error: 'Paramètre "url" manquant ou invalide.' }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const parsedUrl = new URL(url);
        if (parsedUrl.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsedUrl.hostname)) {
            return new Response(
                JSON.stringify({ error: `Hôte non autorisé : ${parsedUrl.hostname}` }),
                { status: 403, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const upperMethod = method.toUpperCase() === 'POST' ? 'POST' : 'GET';
        const fetchOptions = {
            method: upperMethod,
            headers: {
                Accept: 'application/json',
                ...(headers['Content-Type'] ? { 'Content-Type': headers['Content-Type'] } : {})
            }
        };

        if (upperMethod === 'POST' && body !== null && body !== undefined) {
            fetchOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
        }

        const upstreamResponse = await fetch(parsedUrl.toString(), fetchOptions);
        const textPayload = await upstreamResponse.text();

        return new Response(textPayload, {
            status: upstreamResponse.status,
            headers: {
                'Content-Type': upstreamResponse.headers.get('content-type') || 'application/json'
            }
        });
    } catch (err) {
        return new Response(
            JSON.stringify({ error: `Erreur proxy médical : ${err.message}` }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
}
