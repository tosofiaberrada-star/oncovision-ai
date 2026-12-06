/**
 * ============================================================================
 * SERVICE D'APIs MÉDICALES & IA (src/services/medicalApi.js)
 * ============================================================================
 * Rôle : Centralise tous les appels réseau externes de l'application :
 *  1. ClinicalTrials.gov : Essais cliniques ouverts filtrés par sous-type KEEP
 *  2. CIViC (GraphQL v2) : Thérapies ciblées validées selon le biomarqueur Phikon-v2
 *  3. BDPM France : Commercialisation et taux de remboursement en France
 *  4. NLM / NIH : Conversion des diagnostics en codes internationaux CIM-10
 *  5. Replicate Proxy : Appel des modèles GPU hébergés sur light770
 *
 * Chaque fonction est protégée par try / catch / finally et documentée par JSDoc
 * pour la maîtrise technique et la traçabilité dans l'onglet Réseau (F12).
 */

/**
 * Helper interne : exécute d'abord l'appel direct depuis le navigateur (visible
 * dans F12 Réseau), puis bascule sur le relais serveur (/api/medical-proxy)
 * uniquement si une erreur réseau/CORS bloque le navigateur.
 */
async function fetchJsonWithCorsFallback(url, options = {}) {
    try {
        const directRes = await fetch(url, options);
        return directRes;
    } catch (networkErr) {
        const proxyRes = await fetch('/api/medical-proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                url,
                method: options.method || 'GET',
                headers: options.headers || {},
                body: options.body || null
            })
        });
        return proxyRes;
    }
}

/**
 * 1. ESSAIS CLINIQUES EN TEMPS RÉEL (ClinicalTrials.gov API v2)
 * - URL : https://clinicaltrials.gov/api/v2/studies
 * - Méthode HTTP : GET
 * - Paramètres (params) : query.cond, filter.overallStatus=RECRUITING, pageSize=5, query.term
 * - Structure JSON reçue :
 *   { studies: [{ protocolSection: { identificationModule: { nctId, briefTitle }, statusModule: { overallStatus }, designModule: { phases } } }] }
 */
export async function fetchClinicalTrials(keepSubtype, biomarker = '') {
    try {
        const params = new URLSearchParams({
            'query.cond': keepSubtype,
            'filter.overallStatus': 'RECRUITING',
            pageSize: '5'
        });

        if (biomarker) {
            params.append('query.term', biomarker);
        }

        const response = await fetchJsonWithCorsFallback(
            `https://clinicaltrials.gov/api/v2/studies?${params.toString()}`
        );
        if (!response.ok) {
            throw new Error(`Erreur ClinicalTrials.gov (${response.status})`);
        }

        const data = await response.json();

        return (data.studies || []).map((study) => {
            const protocol = study.protocolSection || {};
            const idModule = protocol.identificationModule || {};
            const statusModule = protocol.statusModule || {};
            const designModule = protocol.designModule || {};

            return {
                nctId: idModule.nctId,
                title: idModule.briefTitle,
                status: statusModule.overallStatus,
                phase: (designModule.phases || []).join(', ') || 'Phase N/A',
                url: `https://clinicaltrials.gov/study/${idModule.nctId}`
            };
        });
    } catch (err) {
        console.error('[MedicalAPI][ClinicalTrials]:', err);
        throw err;
    } finally {
        // Point de contrôle cycle de vie requête ClinicalTrials
    }
}

/**
 * Extrait les thérapies uniques depuis une liste d'evidenceItems CIViC v2.
 */
function extractCivicTherapies(items, variantLabel) {
    const therapies = [];
    const seen = new Set();

    for (const ev of items) {
        const statusOk = !ev.status || ev.status === 'ACCEPTED';
        if (!statusOk) continue;

        const drugNames = (ev.therapies || [])
            .map((t) => t?.name)
            .filter(Boolean)
            .join(' + ');

        if (!drugNames) continue;

        const dedupKey = `${drugNames}::${ev.evidenceLevel || ''}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);

        therapies.push({
            variant: variantLabel || ev.molecularProfile?.name || 'Profil moléculaire',
            therapy: drugNames,
            level: ev.evidenceLevel || 'N/A'
        });
    }

    return therapies;
}

/**
 * 2. THÉRAPIES CIBLÉES & NIVEAUX DE PREUVE (API GraphQL CIViC v2)
 * - URL : https://civicdb.org/api/graphql
 * - Méthode HTTP : POST (GraphQL)
 * - Paramètres (params) : { query, variables: { symbol: geneSymbol } }
 * - Structure JSON reçue :
 *   { data: { genes: { nodes: [{ name, molecularProfiles: [{ name, evidenceItems: [{ evidenceLevel, status, therapies: [{ name }] }] }] }] } } }
 */
export async function fetchCivicTherapies(geneSymbol) {
    const normalizedSymbol = String(geneSymbol || '').trim().toUpperCase();
    if (!normalizedSymbol) return [];

    try {
        // Requête CIViC v2 : genes(name: $symbol) -> molecularProfiles -> evidenceItems -> therapies
        const geneQuery = `
            query GeneMolecularEvidence($symbol: String!) {
                genes(name: $symbol, first: 1) {
                    nodes {
                        name
                        molecularProfiles {
                            name
                            evidenceItems {
                                evidenceLevel
                                status
                                therapies {
                                    name
                                }
                            }
                        }
                    }
                }
            }
        `;

        try {
            const response = await fetchJsonWithCorsFallback('https://civicdb.org/api/graphql', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    query: geneQuery,
                    variables: { symbol: normalizedSymbol }
                })
            });

            if (response.ok) {
                const json = await response.json();
                if (!json.errors?.length) {
                    const geneNode = json?.data?.genes?.nodes?.[0];
                    const rawProfiles = geneNode?.molecularProfiles;
                    const profiles = Array.isArray(rawProfiles)
                        ? rawProfiles
                        : rawProfiles?.nodes || [];

                    const collected = [];
                    for (const profile of profiles) {
                        const rawItems = profile?.evidenceItems;
                        const items = Array.isArray(rawItems) ? rawItems : rawItems?.nodes || [];
                        collected.push(...extractCivicTherapies(items, profile?.name));
                        if (collected.length >= 4) break;
                    }

                    if (collected.length > 0) {
                        return collected.slice(0, 4);
                    }
                }
            }
        } catch (primaryErr) {
            console.warn('[MedicalAPI][CIViC] Requête genes fallback:', primaryErr.message);
        }

        // Requête secondaire directe sur evidenceItems si aucun profil lié n'a suffi
        const fallbackQuery = `
            query DirectEvidence($profileName: String!) {
                evidenceItems(status: ACCEPTED, molecularProfileName: $profileName, first: 15) {
                    nodes {
                        evidenceLevel
                        status
                        molecularProfile {
                            name
                        }
                        therapies {
                            name
                        }
                    }
                }
            }
        `;

        const fallbackRes = await fetchJsonWithCorsFallback('https://civicdb.org/api/graphql', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                query: fallbackQuery,
                variables: { profileName: normalizedSymbol }
            })
        });

        if (!fallbackRes.ok) {
            throw new Error(`Erreur CIViC (${fallbackRes.status})`);
        }
        const fallbackJson = await fallbackRes.json();
        if (fallbackJson.errors?.length) {
            throw new Error(fallbackJson.errors[0].message || 'Erreur GraphQL CIViC');
        }
        const directItems = fallbackJson?.data?.evidenceItems?.nodes || [];
        return extractCivicTherapies(directItems).slice(0, 4);
    } catch (err) {
        console.error('[MedicalAPI][CIViC]:', err);
        throw err;
    } finally {
        // Point de contrôle cycle de vie requête CIViC
    }
}

/**
 * Formate le statut de commercialisation et de remboursement BDPM France.
 */
function formatBdpmReimbursement(med) {
    if (med.tauxRemboursement) {
        return `Remboursé France : ${med.tauxRemboursement}`;
    }

    const presentationWithRate = Array.isArray(med.presentations)
        ? med.presentations.find((p) => p?.tauxRemboursement)
        : null;

    if (presentationWithRate?.tauxRemboursement) {
        return `Remboursé France : ${presentationWithRate.tauxRemboursement}`;
    }

    if (med.etatCommercialisation) {
        return `${med.etatCommercialisation} (ALD Oncologie / Liste en sus selon indication)`;
    }

    return 'Commercialisé en France (éligible ALD 100% selon AMM)';
}

/**
 * Normalise un élément retourné par une API BDPM (giygas.dev ou open-medicaments.fr).
 */
function normalizeBdpmItems(payload) {
    const rawItems = Array.isArray(payload) ? payload : payload?.data || payload?.medicaments || [];
    return rawItems.filter((item) => item && (item.cis || item.codeCIS || item.denomination));
}

/**
 * 3. BASE DE DONNÉES PUBLIQUE DES MÉDICAMENTS (BDPM France)
 * - URL : https://medicaments-api.giygas.dev/v1/medicaments?search=<nom_molecule>
 * - Méthode HTTP : GET
 * - Paramètres (params) : search=<nom_molecule>
 * - Structure JSON reçue :
 *   Array | { data: [{ cis, denomination, etatCommercialisation, tauxRemboursement, presentations }] }
 */
export async function fetchBdpmInfo(moleculeInput) {
    try {
        const rawCandidates = Array.isArray(moleculeInput) ? moleculeInput : [moleculeInput];
        const searchTerms = [
            ...new Set(
                rawCandidates
                    .flatMap((entry) => String(entry || '').split('+'))
                    .map((s) => s.trim().split(/\s+/)[0])
                    .filter(Boolean)
            )
        ];

        let lastHttpError = null;

        for (const term of searchTerms) {
            const url = `https://medicaments-api.giygas.dev/v1/medicaments?search=${encodeURIComponent(term)}`;
            const response = await fetchJsonWithCorsFallback(url);

            // 404 sur un terme signifie souvent aucun résultat pour cette dénomination : on essaie le terme suivant
            if (response.status === 404) {
                lastHttpError = new Error('Erreur BDPM (404)');
                continue;
            }

            if (!response.ok) {
                lastHttpError = new Error(`Erreur BDPM (${response.status})`);
                continue;
            }

            const data = await response.json();
            const items = normalizeBdpmItems(data);

            if (items.length > 0) {
                return items.slice(0, 2).map((med) => ({
                    cis: med.cis || med.codeCIS,
                    denomination: med.denomination,
                    remboursement: formatBdpmReimbursement(med),
                    searchedTerm: term
                }));
            }
        }

        if (lastHttpError && searchTerms.length > 0) {
            throw lastHttpError;
        }

        return [];
    } catch (err) {
        console.error('[MedicalAPI][BDPM]:', err);
        throw err;
    } finally {
        // Point de contrôle cycle de vie requête BDPM
    }
}

/**
 * 4. CODIFICATION INTERNATIONALE CIM-10 (API NLM / NIH)
 * - URL : https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search
 * - Méthode HTTP : GET
 * - Paramètres (params) : sf=code,name, terms=<diagnostic>, maxList=5
 * - Structure JSON reçue :
 *   [totalMatchCount, matchingCodes[], null, [[code, label], ...]]
 */
export async function fetchIcd10Codes(term, fallbackTerm = '') {
    try {
        const candidates = [term, fallbackTerm]
            .map((t) => String(t || '').trim())
            .filter(Boolean);

        for (const queryTerm of candidates) {
            const url = `https://clinicaltables.nlm.nih.gov/api/icd10cm/v3/search?sf=code,name&terms=${encodeURIComponent(queryTerm)}&maxList=5`;
            const response = await fetchJsonWithCorsFallback(url);
            if (!response.ok) {
                throw new Error(`Erreur NLM (${response.status})`);
            }

            const data = await response.json();
            const pairs = data[3] || [];
            if (pairs.length > 0) {
                return pairs.map(([code, label]) => ({ code, label }));
            }
        }

        return [];
    } catch (err) {
        console.error('[MedicalAPI][NLM-ICD10]:', err);
        throw err;
    } finally {
        // Point de contrôle cycle de vie requête NLM CIM-10
    }
}

/**
 * 5. APPEL VERS NOTRE PROXY REPLICATE (/api/replicate)
 * - URL : /api/replicate
 * - Méthode HTTP : POST
 * - Paramètres (params) : { modelVersion, input }
 * - Structure JSON reçue : { id, status, output, error }
 */
export async function runReplicateModel(modelVersion, input) {
    try {
        const response = await fetch('/api/replicate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ modelVersion, input })
        });

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.error || `Erreur Replicate (${response.status})`);
        }

        return await response.json();
    } catch (err) {
        console.error('[MedicalAPI][Replicate]:', err);
        throw err;
    } finally {
        // Point de contrôle cycle de vie requête Replicate
    }
}
