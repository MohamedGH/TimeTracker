# TimeTracker

A lightweight time-tracking application for organizing work and activities through a hierarchical category structure, time tracking, milestones, reference entries, external app launchers, and analytics.

## 🌐 Live demo

**GitHub Pages:** https://mohamedgh.github.io/TimeTracker/

---

## 📊 Architecture & Processus BPMN (Diagrammes de flux)

Les diagrammes de processus et d'architecture de l'application (format BPMN / Mermaid) sont détaillés ci-dessous :

### 1. Vue d'ensemble de l'application (Architecture Globale)
```mermaid
graph TD
    User([Utilisateur]) --> UI[Interface Utilisateur / Menu Icônes]
    UI --> TimerEngine[Moteur de Chrono & Tâches]
    UI --> Dashboard[Tableau de Bord & Graphiques]
    UI --> SavedActivities[Activités Sauvegardées & Suggestions]
    UI --> ReferenceEngine[Entrées de Référence & Stats]
    
    TimerEngine --> Storage[(Stockage Local / LocalStorage & State)]
    Dashboard --> Storage
    SavedActivities --> Storage
    ReferenceEngine --> Storage
    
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
    StartChrono --> CheckExt{URL / App Externe configurée ?}
    CheckExt -->|Oui & AutoLaunch| LaunchApp[Lancer l'App / URL externe] --> Running[Chronomètre Actif]
    CheckExt -->|Non ou Manuel| Running
    Running --> Action{Action Utilisateur}
    Action -->|Pause| PauseChrono[Mettre en Pause] --> Running
    Action -->|Ajustement / Jalons| Adjust[Ajuster Début/Fin ou Poser Jalons] --> Running
    Action -->|Arrêt / Fin| CheckEndFS{Message de fin Plein Écran ?}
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
    StatsEngine --> Compare[Comparer Chrono Actuel vs Entrée Référence / Veille]
    Compare --> RenderStats[Afficher Rapports, Graphiques & Écarts de Temps]
    RenderStats --> End([Fin])
```

### 4. Processus de Persistance & Synchronisation
```mermaid
flowchart TD
    Init([Démarrage Application]) --> LoadState[Charger l'état depuis LocalStorage]
    LoadState --> Validate[Valider et Assainir les données & Schémas]
    Validate --> Ready[Application Prête]
    Ready --> UserAction[Action Utilisateur]
    UserAction -->|Modification / Ajout| StateManager[Gestionnaire d'État / Undo-Redo]
    StateManager --> Persist[(Sauvegarde Persistante LocalStorage)]
    UserAction -->|Export / Import JSON| IO[Fichiers d'Échange & Migration]
    IO --> Persist
```

---

## Features

- Hierarchical categories and sub-categories
- Activities and time entries
- Dashboard and category-based statistics
- Local persistence in the browser
- Import/export support
- Automated tests with Vitest
- Production build with Vite
- TimeApp-style Icon Menu & Fullscreen Start/End Messages
- External App / URL launch on chrono start
- Entry "isReference" checkbox used in statistics and comparisons

## Development

Install dependencies:
```bash
npm install
```

Start the development server:
```bash
npm run dev
```

Build for production:
```bash
npm run build
```

Preview the production build:
```bash
npm run preview
```

Run tests:
```bash
npm test
```

## Deployment

The application is configured for the repository project-page path `/TimeTracker/` and can be deployed to GitHub Pages.

```bash
npm run build
npm run deploy
```

The `deploy` script publishes the `dist/` directory to the `gh-pages` branch.

## Mobile App (PWA & Capacitor)

The app supports both **installable PWA** (with offline Service Worker, PNG icons, iOS install guide, and in-app install prompt) and **native Android / iOS packaging via Capacitor**:

```bash
# Build web bundle for Capacitor (base './') and sync native projects
npm run cap:sync

# Open native IDEs
npm run cap:android
npm run cap:ios
```

## Géolocalisation facultative & Carte Google Maps

TimeTracker permet d'enregistrer ponctuellement la position de démarrage (`startLocation`) et d'arrêt (`endLocation`) de vos activités et de les visualiser sur une carte interactive dans l'onglet **Tableau de bord**.

### Configuration des variables d'environnement

Copiez `.env.example` vers `.env` (ou `env.example.js` vers `env.js` pour un déploiement statique sans build) :

- `VITE_GOOGLE_CLIENT_ID` : identifiant OAuth pour la synchronisation Google Drive uniquement.
- `VITE_GOOGLE_MAPS_API_KEY` : clé dédiée à **Google Maps JavaScript API** (ne jamais la confondre avec `VITE_GOOGLE_CLIENT_ID`).
- `VITE_GOOGLE_MAPS_MAP_ID` *(optionnel)* : identifiant Cloud Map pour `AdvancedMarkerElement` (utilise `DEMO_MAP_ID` par défaut).

> **Chargement différé & repli sans clé** : le SDK Google Maps (`@googlemaps/js-api-loader`) n'est téléchargé que lorsque des activités géolocalisées sont affichées sur le tableau de bord. Si `VITE_GOOGLE_MAPS_API_KEY` est absente ou invalide, l'application reste pleinement fonctionnelle et propose des liens directs `https://www.google.com/maps/...` pour consulter chaque lieu.

### Confidentialité & permissions mobiles

- **Opt-in explicite** : l'option « Enregistrer automatiquement la position de mes activités » est **désactivée par défaut**.
- **Capture ponctuelle uniquement** : uses `getCurrentPosition()` au démarrage et à l'arrêt du chronomètre (aucun `watchPosition()`, aucun suivi en arrière-plan).
- **Non-bloquant** : un refus de permission, un timeout ou l'absence de GPS n'interrompt jamais le chronomètre.
- **Zéro fuite analytique** : aucune coordonnée GPS n'est envoyée à Google Analytics.
- **Contrôle total** : suppression possible par session (départ ou arrêt) ou globalement via *Données → Effacer les positions GPS* sans supprimer vos temps enregistrés.
- **Permissions natives** : `ACCESS_COARSE_LOCATION` / `ACCESS_FINE_LOCATION` dans `android/app/src/main/AndroidManifest.xml` et `NSLocationWhenInUseUsageDescription` dans `ios/App/App/Info.plist`, via `@capacitor/geolocation`.

## Project

Repository: https://github.com/MohamedGH/TimeTracker
