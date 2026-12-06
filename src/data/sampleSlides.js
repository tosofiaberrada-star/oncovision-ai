/**
 * ============================================================================
 * BASE DE DONNÉES CLINIQUE & HISTOLOGIQUE LOCALE (src/data/sampleSlides.js)
 * ============================================================================
 * Rôle :
 *  1. Fournit les dossiers complets des patients (#PAT-9104 et #PAT-8492).
 *  2. Définit `slideImageUrl` avec un chemin local (/slides/...) que notre
 *     proxy serveur (/api/replicate) convertit automatiquement en Base64
 *     (Data URI) pour éviter les blocages 403/404 des URLs externes et obtenir
 *     un statut "Succeeded" sur Replicate (KEEP, Phikon-v2, Cellpose-SAM, Patho-R1-7B).
 *  3. Sert de fallback local déterministe pour les 3 modèles non hébergés sur
 *     Replicate (HistoPLUS, biomedical-ner-all, BioMistral-7B).
 * ============================================================================
 */

export const SAMPLE_SLIDES = [
    {
        // Identifiants du cas clinique utilisés par les onglets et l'export HL7 FHIR
        id: 'pat-9104',
        patientCode: '#PAT-9104',
        fileName: 'Biopsie_Sein_04.svs',

        // Chemin local vers la coupe histologique H&E enregistrée dans "public/slides/"
        // (sera converti en Base64 par /api/replicate avant l'envoi vers les GPU Replicate)
        slideImageUrl: '/slides/sein_04.jpg',

        // Données cliniques extraites par [d4data/biomedical-ner-all] (Colonne Gauche)
        diagnosis: 'Carcinome canalaire infiltrant',
        clinicalNotes: [
            'Nodule palpable 18 mm',
            'Biopsie échoguidée',
            'Sans chimiothérapie'
        ],
        nerTags: ['HER2 / ERBB2', 'PIK3CA', 'Trastuzumab'],

        // Classification zéro-shot de référence [KEEP] (filtre aussi les essais ClinicalTrials.gov)
        keepClassification: {
            primarySubtype: 'Breast Cancer',
            confidence: '96%'
        },

        // Termes normalisés pour l'API NLM ICD-10-CM et la recherche BDPM France
        icd10SearchTerm: 'malignant neoplasm breast',
        recommendedDrug: 'Trastuzumab',
        bdpmSearchAliases: ['Trastuzumab', 'Herceptin'],

        // Métriques quantitatives [Cellpose / HistoPLUS] propres au cas clinique
        cellMetrics: {
            Tumorale: 980,
            TIL: 540,
            Fibroblaste: 210,
            density: '348 / mm²',
            avgNcRatio: '0.73'
        },

        // Biomarqueurs détectés par [Phikon-v2] (utilisés pour interroger CIViC & BDPM)
        biomarkers: [
            { gene: 'ERBB2', label: 'HER2 (3+)', probability: '92%' },
            { gene: 'PIK3CA', label: 'PIK3CA', probability: '68%' }
        ],

        // Réponse par défaut affichée dans l'assistant multimodal VQA [Patho-R1-7B]
        vqaDefaultAnswer:
            'Forte couronne lymphocytaire TILs autour des travées tumorales (ID #701, #705).',

        // Compte-rendu médical structuré généré par [BioMistral-7B] (Colonne Droite)
        aiSynthesis:
            'SNOMED 408643008 • CIM-10: C50.9 — Prolifération carcinomateuse infiltrante associée à un stroma riche en lymphocytes (540 TILs). Profil immunohistochimique favorable à une thérapie ciblée anti-HER2.',

        // Coordonnées vectorielles des cellules segmentées (affichées en calque SVG sur la lame)
        // cx / cy = position en pixels sur la visionneuse, r = rayon, ncRatio = ratio nucléo-cytoplasmique
        cells: [
            { id: 701, type: 'Tumorale', cx: 245, cy: 235, r: 16, ncRatio: '0.75', confidence: '95%' },
            { id: 702, type: 'Tumorale', cx: 295, cy: 225, r: 14, ncRatio: '0.71', confidence: '93%' },
            { id: 703, type: 'Tumorale', cx: 335, cy: 255, r: 15, ncRatio: '0.78', confidence: '96%' },
            { id: 704, type: 'Tumorale', cx: 275, cy: 280, r: 13, ncRatio: '0.69', confidence: '91%' },
            { id: 705, type: 'Tumorale', cx: 315, cy: 315, r: 17, ncRatio: '0.81', confidence: '97%' },
            { id: 706, type: 'Tumorale', cx: 230, cy: 310, r: 14, ncRatio: '0.74', confidence: '94%' },
            { id: 801, type: 'TIL', cx: 215, cy: 210, r: 8, ncRatio: '0.88', confidence: '92%' },
            { id: 802, type: 'TIL', cx: 265, cy: 195, r: 7, ncRatio: '0.86', confidence: '90%' },
            { id: 803, type: 'TIL', cx: 365, cy: 230, r: 8, ncRatio: '0.89', confidence: '94%' },
            { id: 804, type: 'TIL', cx: 360, cy: 295, r: 7, ncRatio: '0.85', confidence: '89%' },
            { id: 805, type: 'TIL', cx: 255, cy: 345, r: 8, ncRatio: '0.87', confidence: '91%' },
            { id: 901, type: 'Fibroblaste', cx: 185, cy: 265, r: 10, ncRatio: '0.42', confidence: '88%' },
            { id: 902, type: 'Fibroblaste', cx: 405, cy: 270, r: 11, ncRatio: '0.45', confidence: '90%' }
        ]
    },

    {
        // Second dossier patient : Adénocarcinome pulmonaire
        id: 'pat-8492',
        patientCode: '#PAT-8492',
        fileName: 'Biopsie_Poumon_12.svs',

        // Chemin local vers l'image pulmonaire dans "public/slides/" (attention à la minuscule "p")
        slideImageUrl: '/slides/poumon_12.jpg',

        // Données cliniques extraites par [d4data/biomedical-ner-all]
        diagnosis: 'Adénocarcinome pulmonaire acinaire',
        clinicalNotes: [
            'Masse lobe supérieur droit 24 mm',
            'Tabagisme sevré (35 PA)',
            'Biopsie transbronchique'
        ],
        nerTags: ['EGFR L858R', 'TP53', 'Osimertinib'],

        // Classification zéro-shot de référence [KEEP]
        keepClassification: {
            primarySubtype: 'Lung Adenocarcinoma',
            confidence: '94%'
        },

        // Termes normalisés pour l'API NLM ICD-10-CM et la recherche BDPM France
        icd10SearchTerm: 'malignant neoplasm lung',
        recommendedDrug: 'Osimertinib',
        bdpmSearchAliases: ['Osimertinib', 'Tagrisso'],

        // Métriques quantitatives [Cellpose / HistoPLUS] propres au cas clinique
        cellMetrics: {
            Tumorale: 840,
            TIL: 390,
            Fibroblaste: 265,
            density: '312 / mm²',
            avgNcRatio: '0.77'
        },

        // Biomarqueurs détectés par [Phikon-v2]
        biomarkers: [
            { gene: 'EGFR', label: 'EGFR L858R', probability: '95%' },
            { gene: 'KRAS', label: 'KRAS', probability: '18%' }
        ],

        // Réponse par défaut de l'assistant VQA [Patho-R1-7B]
        vqaDefaultAnswer:
            'Architecture glandulaire atypique avec cellules cylindriques mucosécrétantes et nécrose focale (ID #412, #415).',

        // Compte-rendu médical structuré généré par [BioMistral-7B]
        aiSynthesis:
            'SNOMED 254626006 • CIM-10: C34.1 — Adénocarcinome pulmonaire infiltrant de sous-type acinaire prédominant. Sensibilité élevée prédite aux inhibiteurs de tyrosine kinase anti-EGFR de 3e génération.',

        // Coordonnées vectorielles des cellules segmentées sur la coupe pulmonaire
        cells: [
            { id: 410, type: 'Tumorale', cx: 220, cy: 240, r: 16, ncRatio: '0.79', confidence: '96%' },
            { id: 411, type: 'Tumorale', cx: 270, cy: 215, r: 15, ncRatio: '0.76', confidence: '94%' },
            { id: 412, type: 'Tumorale', cx: 325, cy: 245, r: 18, ncRatio: '0.82', confidence: '98%' },
            { id: 413, type: 'Tumorale', cx: 290, cy: 295, r: 14, ncRatio: '0.72', confidence: '92%' },
            { id: 414, type: 'TIL', cx: 205, cy: 285, r: 8, ncRatio: '0.87', confidence: '91%' },
            { id: 415, type: 'TIL', cx: 355, cy: 280, r: 8, ncRatio: '0.88', confidence: '93%' },
            { id: 416, type: 'Fibroblaste', cx: 390, cy: 220, r: 10, ncRatio: '0.41', confidence: '89%' }
        ]
    }
];