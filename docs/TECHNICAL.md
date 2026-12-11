# Documentation Technique — TimeTracker

Ce document décrit l'architecture logicielle actuelle de **TimeTracker**, ses modules, modèles de données, mécanismes de persistance/synchronisation, invariants de sécurité et flux de build/test.

---

## 1. Stack technique et environnement

| Composant | Technologie | Rôle |
| --- | --- | --- |
| Bundler & Dev Server | **Vite 7** (`vite.config.js`) | Build SPA, alias/env `VITE_*`, PWA |
| Langage | **JavaScript ESM + TypeScript** (`tsconfig.json`, JSDoc / modules `.js` & `.ts`) | Logique métier pure et interface DOM modulaire |
| Visualisation | **D3 v7** (`d3`) | Graphiques analytiques, arbres et séries temporelles |
| Cartographie | **Google Maps JS Loader** (`@googlemaps/js-api-loader`) | Chargement différé de la carte GPS & `AdvancedMarkerElement` |
| Mobile & Hors ligne | **PWA (`vite-plugin-pwa`)** + **Capacitor 6** (`@capacitor/android`, `@capacitor/ios`, `@capacitor/geolocation`) | Service Worker, installation mobile et accès natif GPS/Quick Tiles |
| Tests | **Vitest 5** + **jsdom** + **fake-indexeddb** | Tests unitaires, intégration stockage/UI/DOM |
| Qualité | **ESLint 9** (`eslint.config.js`) | Vérification statique JS/TS |

---

## 2. Architecture des répertoires (`src/`)

```text
src/
├── main.js                      # Point d'entrée, bootstrap état, thème, routeur, PWA & rendu UI
├── app-state.js                 # État applicatif in-memory et accesseurs
├── app.css                      # Feuille de style globale (tokens, responsive, infobulles, cartes)
├── ui.js                        # Orchestrateur de vues, cartes, modales, chrono & liaisons DOM
├── category-selector.js         # Sélecteur hiérarchique de catégories
├── charts/                      # Rendu D3 & graphiques
│   ├── dashboard.js             # Agrégations du tableau de bord & filtres globaux
│   ├── custom-charts.js         # Moteur de rendu des widgets personnalisables
│   ├── category-hierarchy.js    # Hiérarchie et statistiques par catégorie
│   └── category-activity-tree.js# Arbre interactif Catégories <-> Activités
├── components/                  # Composants DOM encapsulés
│   ├── categories/              # Gestionnaire & modales CRUD catégories
│   ├── entries/                 # Éditeur / listes complémentaires d'entrées
│   ├── geo/                     # Contrôles GPS et carte modale
│   ├── map/                     # Carte Google Maps & clustering GPS
│   ├── merge/                   # Assistant de fusion catégories / activités
│   └── templates/               # Constructeur de gabarits et sous-gabarits
├── core/                        # Logique métier pure, stockage, synchro, sécurité
│   ├── geo/                     # Calculs haversine, distance, vitesse, géolocalisation
│   ├── sync/                    # Google Drive AppData, WebRTC P2P & fusion CRDT
│   ├── auth/                    # Client OAuth/OIDC Google côté navigateur (PKCE / GIS)
│   ├── analytics/               # Événements GA4 optionnels sans PII
│   ├── behavior/                # Graphe d'habitudes 100 % local
│   ├── mobile/                  # Contrôleur PWA & pont Capacitor / Quick Tiles
│   ├── tooltips.js              # Catalogue FEATURE_TOOLTIPS & contrôleur d'infobulles accessibles
│   ├── route-manager.js         # Routeur par hash (#entry, #dashboard, etc.) & profil d'appareil
│   ├── state-manager.js         # Store réactif avec historique Undo/Redo
│   ├── storage.js               # Couche IndexedDB + repli localStorage + quotas
│   ├── model.js & validation.js # Normalisation, validation & schémas d'entités
│   ├── entry-coalesce.js        # Regroupement temporel des sessions similaires rapprochées
│   ├── milestones.js & tags.js  # Jalons et étiquettes par phase (avant/pendant/après)
│   ├── reference-times.js       # Entrées de référence & comparaison auto/veille/période
│   ├── saved-activities.js      # Catalogue d'activités, contenu début/fin & URL app externe
│   ├── trash-manager.js         # Corbeille locale restaurable
│   └── html.js                  # Échappement XSS et sanitisation d'URL
├── state/                       # Actions pures par domaine (entry, category, activity, template, async...)
└── stores/                      # Stores TypeScript complémentaires
```

---

## 3. Modèle de données & Persistance

### Entités principales
Toutes les collections sont normalisées au chargement (`src/core/validation.js`, `src/core/model.js`, `src/core/persistence-migration.js`) :

- **`Entry`** (`id`, `activity`, `categoryId`, `date`, `endDate`, `start`, `end`, `mins`, `durationSecs`, `note`, `content`, `startLocation`, `endLocation`, `tags[]`, `milestones[]`, `referenceLinks[]`, `isReference`, `referencePhases[]`, `pauseHistory[]`, `pausedMs`, `updatedAt`, `deletedAt`)
- **`Activity`** (`id`, `label`, `categoryId`, `content`, `startContent`, `endContent`, `targetMins`, `isAsync`, `fullscreenMessages`, `launchAppUrl`, `autoLaunchApp`, `steps[]`)
- **`Category`** (`id`, `label`, `parentId`, `color`, `order`)
- **`Tag` & `Milestone`** (`id`, `label`, `color`, `defaultPhase` parmi `'avant' | 'pendant' | 'apres'`)
- **`ActivityTemplate`** (`id`, `label`, `steps[]` supportant les étapes simples et les sous-gabarits imbriqués via `templateId`)
- **`uiState` & préférences** : stockés dans IndexedDB/localStorage (`entryDistanceThresholdMeters`, `timerCompareMode`, `entriesCoalesceSimilar`, `entriesExpandMilestones`, `dashboardConfig`, etc.).

### Stockage, migrations et Undo/Redo
1. **IndexedDB primaire** (`src/core/storage.js`) avec repli automatique `localStorage` en environnement restreint.
2. **StateManager (`src/core/state-manager.js`)** et **HistoryManager (`src/core/history-manager.js`)** maintiennent une pile Undo/Redo bornée permettant `Ctrl+Z` / `Ctrl+Y` sur les mutations d'entrées, catégories, gabarits et activités.
3. **Corbeille (`src/core/trash-manager.js`)** : les suppressions conservent un enregistrement horodaté restaurable pendant 30 jours.

---

## 4. Moteurs métier clés

### 4.1 Routeur & Navigation responsive (`src/core/route-manager.js`, `src/core/device-navigation.js`)
- Utilise la navigation par hash (`#entry`, `#dashboard`, `#categories`, `#pages`, `#templates`, `#activities`, `#tags`, `#entries`, `#insights`, `#app-usage`, `#data`, `#sync`, `#account`, `#mobile`, `#tiles`).
- Détecte le facteur de forme (`mobile`, `tablet`, `desktop`) et commute entre barre inférieure + hub d'icônes (`Pages`) et rail latéral desktop.

### 4.2 Géolocalisation, Distance & Vitesse (`src/core/geo/geo-location.js`)
- Capture **ponctuelle et opt-in** via `getCurrentPosition()` (`navigator.geolocation` ou `@capacitor/geolocation`) uniquement au démarrage (`startLocation`) et à l'arrêt (`endLocation`).
- **`computeEntryDistanceMeters(entry)`** : calcule la distance orthodromique (formule de Haversine) en mètres entre `startLocation` et `endLocation`.
- **`computeEntrySpeedKmh(entry, distanceMeters)`** : calcule la vitesse moyenne en `km/h` à partir de `durationSecs` (ou `mins * 60`) avec arrondi à une décimale.
- **Seuil configurable** : `state.entryDistanceThresholdMeters` (défaut `50`, validé entre `0` et `50000` m dans `ui-state.js`) conditionne l'affichage du badge distance/vitesse sur chaque entrée (`src/ui.js`).

### 4.3 Coalescence, Jalons & Références
- **`coalesceNearbyEntries` (`src/core/entry-coalesce.js`)** : agrège dynamiquement pour l'affichage les sessions consécutives identiques séparées par un intervalle $\le$ `entriesCoalesceMaxGapMins`, sans modifier les données brutes persistées.
- **`expandEntriesByMilestones` (`src/core/milestones.js`)** : projette une entrée jalonnée en sous-lignes temporelles par jalon.
- **`buildAutomaticSessionComparison` (`src/core/reference-times.js`)** : calcule les deltas temps réel (`début`, `durée`, `fin`) entre le chrono actif et la session similaire de la veille, une agrégation statistique (`avg`, `median`, `last`) ou des entrées marquées `isReference`.

### 4.4 Système d'infobulles accessibles (`src/core/tooltips.js`)
- **`FEATURE_TOOLTIPS`** : registre centralisé des descriptions fonctionnelles en français.
- **`attachTooltip(el, keyOrText)`** : applique `data-tooltip` et `aria-description`.
- **`createFeatureInfoButton(keyOrText, label)`** : crée un bouton `?` (`data-info-bubble`) avec zone tactile étendue à `44x44px` via CSS `::after`.
- **`createTooltipController(root)`** : instance unique `<div id="tt-global-tooltip" role="tooltip">` montée sur `document.body`, gérant délégation `mouseover`/`focusin`/`click`/`Escape`, repositionnement dynamique dans le viewport et migration paresseuse des anciens attributs natifs `title`.

### 4.5 Synchronisation multi-appareils (`src/core/sync/`)
- **Google Drive** : stockage privé dans `appDataFolder` via token OAuth client (`src/core/auth/`).
- **WebRTC P2P** : échange de SDP compressés (`TT1:...`) sans serveur de signalisation, ouverture d'un `RTCDataChannel` et fusion CRDT déterministe (résolution LWW par `updatedAt` + tombes de suppression).

---

## 5. Sécurité et confidentialité

1. **Prévention XSS (`src/core/html.js`)** : l'interface manipule le DOM via `textContent`, `document.createElement` et échappement systématique.
2. **Assainissement des lanceurs externes (`sanitizeExternalAppUrl` dans `src/core/saved-activities.js`)** :
   - Bloque les schémas dangereux (`javascript:`, `data:`, `vbscript:`, `file:`, etc.).
   - Autorise uniquement `http(s):` ou des schémas d'applications natifs explicitement validés (ex. `obsidian:`, `notion:`, `vscode:`, `slack:`, `mailto:`, etc.).
   - N'utilise jamais `window.open` / `window.alert` bloqués en environnement restreint : privilégie des ancres sécurisées `rel="noopener noreferrer"` ou redirections contrôlées.
3. **Isolation des secrets** : aucune clé privée en dépôt ; seules les clés publiques client (`VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_MAPS_API_KEY`) sont lues via `.env` ou `env.js`.
4. **Données locales & analytique** : aucune coordonnée GPS ni libellé personnel n'est transmis au moteur analytique ; l'analyse comportementale (`src/core/behavior/`) reste 100 % dans le navigateur.

---

## 6. Scripts, tests et déploiement

```bash
# Installation des dépendances
npm install

# Serveur de développement Vite (port 3000)
npm run dev

# Suite complète de tests (Vitest + jsdom + fake-indexeddb)
npm test

# Lint statique ESLint
npm run lint

# Build production (GitHub Pages base '/TimeTracker/')
npm run build

# Publication sur la branche gh-pages
npm run deploy

# Packaging natif Capacitor (base './')
npm run cap:sync
npm run cap:android
npm run cap:ios
```

### Autres documents techniques disponibles
- [Analytics & KPIs](./ANALYTICS.md)
- [Suivi comportemental local](./BEHAVIOR_TRACKING.md)
- [Tuiles rapides Android](./ANDROID_QUICK_TILES.md)
- [Architecture de refactoring](./REFACTORING.md)
