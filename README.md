# TimeTracker

Application web et mobile (PWA / Capacitor) légère et 100 % locale-first de suivi du temps, pensée pour structurer vos activités en catégories hiérarchiques, poser des jalons et références temporelles, suivre vos déplacements GPS (distance & vitesse) et analyser votre temps avec un tableau de bord personnalisable.

## 🌐 Démo en ligne

**GitHub Pages :** https://mohamedgh.github.io/TimeTracker/

---

## 📚 Documentation complète

| Document | Public | Contenu |
| --- | --- | --- |
| **[Guide Utilisateur](./docs/USER_GUIDE.md)** | Utilisateurs | Prise en main, infobulles `?`, chrono, jalons Avant/Pendant/Après, références, distance/vitesse GPS, gabarits, synchro & tuiles Android |
| **[Documentation Technique](./docs/TECHNICAL.md)** | Développeurs | Architecture `src/`, modèles de données, IndexedDB/CRDT, sécurité XSS & URL, GPS/Haversine, système d'infobulles, tests & Capacitor |
| **[Tuiles rapides Android](./docs/ANDROID_QUICK_TILES.md)** | Mobile Android | Configuration des 6 tuiles Quick Settings et notifications sur écran verrouillé |
| **[Suivi comportemental local](./docs/BEHAVIOR_TRACKING.md)** | Architecture | Moteur local d'habitudes et suggestions de raccourcis sans serveur |
| **[Analytics & KPI](./docs/ANALYTICS.md)** | Architecture | Événements analytiques anonymisés (sans PII) |

---

## ✨ Fonctionnalités principales

- **Chronomètre polyvalent & recherche rapide** : lancement instantané avec suggestions intelligentes, retard configurable, mode **Pause & lancer**, tâches **En parallèle**, ajustement début/fin en temps réel et barre flottante persistante.
- **Infobulles sur chaque fonctionnalité (`?`)** : aide contextuelle accessible au survol, au clavier (`aria-describedby`) et par bouton `?` épinglable sur mobile/tactile.
- **Catégories hiérarchiques & Arbre interactif** : arborescence multi-niveaux avec couleurs, glisser-déposer, recherche et fusion sans perte.
- **Étiquettes, Jalons & Temps de référence (Avant / Pendant / Après)** : auto-création à la volée, statistiques par phase, case **« Marquer comme temps de référence »** et comparaison en direct (veille, moyenne, médiane ou référence liée).
- **Messages plein écran & Ouverture d'application externe** : consignes de début/fin affichées en plein écran et lancement sécurisé d'URL ou d'applications (`obsidian://`, `https://`, etc.) au démarrage du chrono.
- **Historique avancé** : filtres multicritères, **regroupement (coalescence)** des sessions peu espacées, **éclatement par jalons**, découpage horaire, corbeille restaurable (30 jours).
- **Distance parcourue & Vitesse GPS** : capture GPS opt-in départ/arrivée, affichage automatique de la distance (`m`/`km`) et de la vitesse moyenne (`km/h`) lorsque la distance dépasse le seuil configurable, plus carte interactive Google Maps.
- **Gabarits imbriqués & Tableau de bord personnalisable** : routines multi-étapes exécutables pas à pas et graphiques D3 modulaires.
- **Multi-appareils & Hors ligne** : synchronisation **Google Drive (`appDataFolder`)**, transfert direct **WebRTC P2P** par fusion CRDT, **PWA installable** et **Capacitor Android/iOS**.

---

## 📊 Architecture & Processus BPMN (Diagrammes de flux)

Les diagrammes de processus et d'architecture de l'application (format BPMN / Mermaid) sont détaillés ci-dessous :

### 1. Vue d'ensemble de l'application (Architecture Globale)
```mermaid
graph TD
    User([Utilisateur]) --> UI[Interface Utilisateur / Menu Icônes & Infobulles ?]
    UI --> TimerEngine[Moteur de Chrono & Tâches Parallèles]
    UI --> Dashboard[Tableau de Bord D3 & Carte GPS]
    UI --> SavedActivities[Activités Sauvegardées & Suggestions]
    UI --> ReferenceEngine[Jalons, Étiquettes & Entrées de Référence]
    UI --> GeoEngine[Moteur GPS, Distance & Vitesse]

    TimerEngine --> Storage[(IndexedDB / LocalStorage & Undo-Redo)]
    Dashboard --> Storage
    SavedActivities --> Storage
    ReferenceEngine --> Storage
    GeoEngine --> Storage

    Storage <--> Sync[Synchro Google Drive AppData & WebRTC P2P]
    TimerEngine -.->|Lancement App Externe| ExtApp[URL / Application Externe]
    TimerEngine -.->|Message Plein Écran| Fullscreen[Overlay Plein Écran]
```

### 2. Processus de Gestion du Chrono & Lancement Externe
```mermaid
flowchart TD
    Start([Début : Sélection / Démarrage d'Activité]) --> CheckSaved{Activité enregistrée ?}
    CheckSaved -->|Oui| LoadMeta[Charger Métadonnées, Cible, URL externe & Message Plein Écran]
    CheckSaved -->|Non| DefaultMeta[Paramètres par défaut]
    LoadMeta --> CheckFullscreen{Message Plein Écran configuré ?}
    DefaultMeta --> StartChrono[Démarrer le Chronomètre en cours]
    CheckFullscreen -->|Oui| ShowFS[Afficher Message de Début Plein Écran] --> StartChrono
    CheckFullscreen -->|Non| StartChrono
    StartChrono --> CaptureStartGPS{GPS activé ?}
    CaptureStartGPS -->|Oui| SaveStartPos[Capturer startLocation] --> CheckExt
    CaptureStartGPS -->|Non| CheckExt
    CheckExt{URL / App Externe configurée ?}
    CheckExt -->|Oui & AutoLaunch| LaunchApp[Lancer l'App / URL externe] --> Running[Chronomètre Actif]
    CheckExt -->|Non ou Manuel| Running
    Running --> Action{Action Utilisateur}
    Action -->|Pause| PauseChrono[Mettre en Pause] --> Running
    Action -->|Ajustement / Jalons| Adjust[Ajuster Début/Fin ou Poser Jalons] --> Running
    Action -->|Arrêt / Fin| CaptureEndGPS{GPS activé ?}
    CaptureEndGPS -->|Oui| SaveEndPos[Capturer endLocation & Calculer Distance/Vitesse] --> CheckEndFS
    CaptureEndGPS -->|Non| CheckEndFS
    CheckEndFS{Message de fin Plein Écran ?}
    CheckEndFS -->|Oui| ShowEndFS[Afficher Message de Fin Plein Écran] --> SaveEntry[Enregistrer l'Entrée Temps]
    CheckEndFS -->|Non| SaveEntry
    SaveEntry --> End([Fin du processus])
```

### 3. Processus des Entrées de Référence & Comparaison Statistique
```mermaid
flowchart TD
    Entry([Création / Édition d'Entrée]) --> CheckRef{Marquée comme Référence ?}
    CheckRef -->|Oui| SetRef[Définir isReference = true & Enregistrer Phases]
    CheckRef -->|Non| SaveNormal[Enregistrer en tant qu'entrée standard]
    SetRef --> StatsEngine[Moteur Statistiques & Comparaison]
    SaveNormal --> StatsEngine
    StatsEngine --> Compare[Comparer Chrono Actuel vs Entrée Référence / Veille / Agrégation]
    Compare --> RenderStats[Afficher Rapports, Graphiques D3 & Écarts de Temps]
    RenderStats --> End([Fin])
```

### 4. Processus de Persistance, Distance GPS & Synchronisation
```mermaid
flowchart TD
    Init([Démarrage Application]) --> LoadState[Charger l'état depuis IndexedDB / LocalStorage]
    LoadState --> Validate[Valider et Assainir les données & Schémas]
    Validate --> Ready[Application Prête]
    Ready --> UserAction[Action Utilisateur]
    UserAction -->|Modification / Ajout| StateManager[Gestionnaire d'État / Undo-Redo]
    StateManager --> Persist[(Sauvegarde Persistante Locale)]
    Persist --> DistCheck{Distance GPS > Seuil ?}
    DistCheck -->|Oui| ShowSpeed[Afficher Distance & Vitesse km/h sur l'Entrée]
    UserAction -->|Export / Import JSON & CSV| IO[Fichiers d'Échange & Migration]
    IO --> Persist
    Persist <-->|Drive AppData / WebRTC P2P| CRDT[Fusion CRDT sans perte]
```

---

## 🛠️ Développement & Commandes

Installer les dépendances :
```bash
npm install
```

Démarrer le serveur de développement :
```bash
npm run dev
```

Lancer les tests unitaires et d'intégration (Vitest) :
```bash
npm test
```

Vérifier le lint (ESLint) :
```bash
npm run lint
```

Compiler pour la production :
```bash
npm run build
```

Prévisualiser le build de production :
```bash
npm run preview
```

---

## 🚀 Déploiement (GitHub Pages)

L'application est configurée pour le chemin `/TimeTracker/` et se déploie sur GitHub Pages :

```bash
npm run build
npm run deploy
```

Le script `deploy` publie le dossier `dist/` sur la branche `gh-pages`.

---

## 📱 Application Mobile (PWA & Capacitor)

TimeTracker supporte l'installation **PWA hors ligne** ainsi que le packaging natif **Android / iOS via Capacitor** :

```bash
# Générer le bundle mobile (base './') et synchroniser les projets natifs
npm run cap:sync

# Ouvrir les IDE natifs
npm run cap:android
npm run cap:ios
```

---

## 📍 Géolocalisation facultative & Carte Google Maps

TimeTracker permet d'enregistrer ponctuellement la position de démarrage (`startLocation`) et d'arrêt (`endLocation`) de vos activités, d'afficher la distance parcourue et la vitesse moyenne au-delà d'un seuil configurable (défaut `50 m`), et de les visualiser sur une carte interactive dans **Tableau de bord**.

### Variables d'environnement

Copiez `.env.example` vers `.env` (ou `env.example.js` vers `env.js` pour un déploiement statique sans build) :

- `VITE_GOOGLE_CLIENT_ID` : identifiant OAuth pour la synchronisation Google Drive uniquement.
- `VITE_GOOGLE_MAPS_API_KEY` : clé dédiée à **Google Maps JavaScript API** (ne jamais la confondre avec `VITE_GOOGLE_CLIENT_ID`).
- `VITE_GOOGLE_MAPS_MAP_ID` *(optionnel)* : identifiant Cloud Map pour `AdvancedMarkerElement` (utilise `DEMO_MAP_ID` par défaut).

> **Chargement différé & repli sans clé** : le SDK Google Maps (`@googlemaps/js-api-loader`) n'est téléchargé que lorsque des activités géolocalisées sont affichées sur le tableau de bord. Si `VITE_GOOGLE_MAPS_API_KEY` est absente ou invalide, l'application reste pleinement fonctionnelle et propose des liens directs Google Maps pour consulter chaque lieu.

### Confidentialité & permissions mobiles

- **Opt-in explicite** : désactivé par défaut.
- **Capture ponctuelle uniquement** : utilise `getCurrentPosition()` au démarrage et à l'arrêt (aucun suivi en arrière-plan).
- **Non-bloquant** : un refus ou timeout n'interrompt jamais le chronomètre.
- **Zéro fuite analytique** : aucune coordonnée GPS transmise aux analytics.
- **Contrôle total** : suppression possible par session ou globalement via *Données → Effacer les positions GPS*.

---

## 📦 Dépôt GitHub

https://github.com/MohamedGH/TimeTracker
