# Guide Utilisateur — TimeTracker

Bienvenue dans **TimeTracker**, votre carnet de suivi du temps conçu pour organiser vos activités, analyser vos habitudes, suivre vos déplacements et comparer vos sessions en toute autonomie (100 % local avec sauvegarde navigateur, sans serveur requis).

---

## Table des matières

1. [Navigation et prise en main](#1-navigation-et-prise-en-main)
2. [Aide intégrée et infobulles (`?`)](#2-aide-intégrée-et-infobulles-)
3. [Chronomètre, recherche rapide et tâches parallèles](#3-chronomètre-recherche-rapide-et-tâches-parallèles)
4. [Comparaison en direct, messages plein écran et application externe](#4-comparaison-en-direct-messages-plein-écran-et-application-externe)
5. [Saisie manuelle et chaînage](#5-saisie-manuelle-et-chaînage)
6. [Catégories hiérarchiques et catalogue d'activités](#6-catégories-hiérarchiques-et-catalogue-dactivités)
7. [Étiquettes, Jalons et Entrées de référence (Avant / Pendant / Après)](#7-étiquettes-jalons-et-entrées-de-référence-avant--pendant--après)
8. [Gabarits et sous-gabarits séquentiels](#8-gabarits-et-sous-gabarits-séquentiels)
9. [Historique des entrées, coalescence, distance et vitesse GPS](#9-historique-des-entrées-coalescence-distance-et-vitesse-gps)
10. [Tableau de bord analytique et carte Google Maps](#10-tableau-de-bord-analytique-et-carte-google-maps)
11. [Habitudes locales, Temps actif et Données / Corbeille](#11-habitudes-locales-temps-actif-et-données--corbeille)
12. [Synchronisation multi-appareils, PWA et Tuiles rapides Android](#12-synchronisation-multi-appareils-pwa-et-tuiles-rapides-android)

---

## 1. Navigation et prise en main

TimeTracker adapte automatiquement sa navigation selon votre écran :

- **Sur mobile / tablette** : barre d'onglets inférieure avec icônes dédiées + bouton **Pages & Outils** donnant accès au menu complet par icônes (style *TimeApp*).
- **Sur ordinateur** : barre latérale gauche regroupant les 4 vues principales et l'ensemble des pages secondaires.
- **Barre flottante de chrono actif** : lorsque vous naviguez vers un autre onglet pendant qu'un chronomètre tourne, une barre persistante en bas d'écran affiche le temps écoulé, la pause, l'arrêt et le retour rapide.
- **Raccourcis clavier** :
  - `Alt+1` : Chrono / Saisie
  - `Alt+2` : Tableau de bord
  - `Alt+3` : Catégories
  - `Alt+4` : Pages & Outils
  - `Ctrl+Z` / `Ctrl+Y` (ou `Cmd+Z` / `Cmd+Shift+Z`) : Annuler / Rétablir jusqu'aux dernières modifications.

---

## 2. Aide intégrée et infobulles (`?`)

Chaque fonctionnalité du site dispose d'une **infobulle instantanée** :

- **Sur ordinateur** : survolez un bouton, un champ, un filtre ou un onglet (ou parcourez-le au clavier avec `Tab`) pour afficher son explication sans délai.
- **Sur tactile et mobile (boutons `?`)** : chaque carte et outil clé propose un bouton circulaire **`?`**. Appuyez dessus pour épingler la bulle d'explication à l'écran, puis appuyez à nouveau, touchez ailleurs ou appuyez sur `Échap` pour la fermer.

---

## 3. Chronomètre, recherche rapide et tâches parallèles

Dans l'onglet **Saisie / Chrono** (`#entry`) :

### Lancer par recherche ou raccourci
1. Tapez quelques lettres dans **Lancer un chrono par recherche** pour filtrer vos activités passées, activités enregistrées et suggestions intelligentes.
2. Filtrer facultativement par **Catégorie** grâce au sélecteur à droite du champ.
3. Choisissez le **mode de lancement** dans le panneau *Modes, retard & raccourcis* :
   - **Chrono normal** : démarre immédiatement l'activité (si un chrono tournait déjà, il est enregistré proprement avant de démarrer le nouveau).
   - **Pause & lancer** : met le chronomètre en cours en pause avec son temps écoulé conservé, puis démarre la nouvelle tâche.
   - **En parallèle** : lance un chronomètre secondaire simultané (avec durée cible optionnelle de 5 à 45 min ou personnalisée) sans interrompre le chrono principal.
4. Utilisez la barre **Retard** si vous démarrez en retard (ex. `-5 min`, `-15 min` ou personnalisé).

### Contrôler un chronomètre actif
- **Ajuster le début / la fin** : reculez ou avancez l'heure de début (`-5 min`, `-1 min`, `-30 s`, `-10 s`, `+30 s`) ou réglez précisément l'heure de fin prévue (ou revenez à *Maintenant*).
- **Mettre en pause / Reprendre** : conserve l'historique exact des intervalles de pause.
- **Basculer en parallèle** : transfère un chrono principal vers la liste des tâches parallèles.
- **Arrêter et enregistrer** ou **Annuler** (avec confirmation de sécurité).

---

## 4. Comparaison en direct, messages plein écran et application externe

- **Comparaison automatique dans le chrono** : compare en temps réel votre session en cours avec l'activité similaire d'**Hier** (même activité / créneau horaire configurable) ou avec une **Agrégation** (Moyenne, Médiane ou Dernière session sur 7j, 14j, 30j, 90j ou Tout).
- **Messages de début et de fin en plein écran** : si une activité possède du **Contenu de début** ou **Contenu de fin**, vous pouvez activer l'affichage en plein écran (par activité ou globalement dans *Données*) afin d'afficher vos consignes ou check-lists en grand format au démarrage et à l'arrêt.
- **Ouverture automatique d'une application externe** : associez une URL (`https://...`) ou un schéma d'application (`obsidian://...`, `notion://...`, etc.) à une activité enregistrée. Au démarrage du chrono, TimeTracker peut ouvrir directement le lien ou afficher un bouton de lancement rapide sécurisé.

---

## 5. Saisie manuelle et chaînage

La carte **Nouvelle entrée** permet d'enregistrer une session passée ou planifiée :

- **Suggestions automatiques** sur le nom d'activité, la catégorie, les étiquettes et les jalons.
- **Chaînage automatique** : pré-remplit l'heure de début avec la fin de la dernière session enregistrée.
- **Capture ou saisie GPS** : bouton de géolocalisation ponctuelle ou sélection manuelle sur carte.
- **Case « Marquer comme temps de référence »** : permet d'utiliser directement cette entrée comme étalon de comparaison dans le chrono et dans le tableau de bord.

---

## 6. Catégories hiérarchiques et catalogue d'activités

### Catégories (`#categories`)
- Créez des **catégories racines** et des **sous-catégories** sur plusieurs niveaux avec couleurs personnalisables.
- Visualisez et naviguez dans **l'arbre interactif Catégories & Activités** (pliage/dépliage, recherche avec surbrillance, glisser-déposer pour réorganiser, actions rapides sur chaque nœud).
- Fusionnez deux catégories tout en conservant 100 % de votre historique.

### Catalogue d'activités (`#activities`)
Chaque activité enregistrée peut stocker :
- Son **Contenu permanent** (visible uniquement dans le catalogue et les sessions, selon vos réglages),
- Des consignes dédiées de **Début** et de **Fin** (avec option plein écran),
- Une **Durée cible** en minutes,
- Une **URL / application externe** à lancer au démarrage,
- Des **Sous-activités (processus)** et l'option de lancement en **tâche parallèle par défaut**.

---

## 7. Étiquettes, Jalons et Entrées de référence (Avant / Pendant / Après)

TimeTracker gère la dimension temporelle fine de vos sessions grâce aux **3 phases** :
- **Avant** : préparation, prérequis, mise en route.
- **Pendant** : exécution principale, événements en cours de séance.
- **Après** : bilan, rangement, récupération, suivi.

### Étiquettes & Jalons (`#tags`)
- Posez des **étiquettes** ou des **jalons** avant, pendant ou après une session (depuis le chrono actif, la recherche rapide, la saisie manuelle ou l'édition d'une entrée).
- Si un nom de jalon ou d'étiquette n'existe pas encore au moment où vous le saisissez, **TimeTracker le crée automatiquement** dans votre catalogue.
- Consultez les **statistiques par phase**, le nombre d'occurrences et la durée cumulée par étiquette et par jalon.

### Entrées de référence
- Cochez **« Marquer comme temps de référence »** sur n'importe quelle entrée (et sélectionnez les phases concernées : Avant / Pendant / Après).
- Vous pouvez aussi **mentionner une ou plusieurs entrées comme références** directement depuis le panneau *Étiquettes, Jalons & Références* d'une session ou du chrono actif pour afficher les écarts de début, durée et fin.

---

## 8. Gabarits et sous-gabarits séquentiels

Dans **Gabarits** (`#templates`) :

- Créez des routines composées de plusieurs étapes ordonnées (activités et **sous-gabarits imbriqués** avec protection anti-cycle).
- Lancez un gabarit en mode **guidé** : le chrono enchaîne les étapes une par une, vous permet de **passer** ou **terminer** chaque étape depuis la carte chrono ou la barre flottante.
- Utilisez **Tout enregistrer d'un coup** pour journaliser instantanément une routine effectuée sans chrono.

---

## 9. Historique des entrées, coalescence, distance et vitesse GPS

Dans **Entrées** (`#entries`) et **Résumé du jour** :

- **Filtres multicritères** : recherche texte, catégorie, activité, étiquette, jalon, phase (Avant/Pendant/Après) et plage de dates (Toutes, Aujourd'hui, 7 jours).
- **Regrouper peu espacées (coalescence)** : cochez cette option et choisissez l'écart maximal (ex. `≤ 15 min`) pour afficher les sessions consécutives d'une même activité comme une seule entrée regroupée.
- **Afficher selon jalons** : déplie chaque entrée jalonnée en plusieurs sous-lignes (une par jalon posé avec son heure et sa note) pour analyser le découpage réel d'une session.
- **Découpage et édition en lot** : coupez une entrée en deux à une heure donnée ou sélectionnez plusieurs entrées pour changer leur catégorie ou les supprimer en lot.
- **Distance parcourue et Vitesse** : lorsqu'une entrée possède un point de départ (`startLocation`) et un point d'arrivée (`endLocation`) et que la distance calculée dépasse le seuil configuré (par défaut `50 m`, réglable dans *Données*), l'entrée affiche automatiquement :
  - `📏 Distance` (en mètres ou kilomètres),
  - `⚡ Vitesse : X km/h` (vitesse moyenne calculée sur la durée effective de la session).

---

## 10. Tableau de bord analytique et carte Google Maps

Dans **Tableau de bord** (`#dashboard`) :

- **Périodes** : Aujourd'hui, 7 jours, 30 jours, Ce mois, Tout ou plage personnalisée.
- **Filtres globaux combinés** : catégorie, activité, étiquette, jalon, phase et créneau horaire (avec tolérance).
- **Vues préconfigurées & personnalisation** : ajoutez, réordonnez ou modifiez chaque widget (répartition D3, tendances quotidiennes, comparaison par activité, bilan étiquettes/jalons/références).
- **Carte interactive** : affiche les positions de départ/arrivée, les trajets et les regroupements géographiques (ou propose des liens directs Google Maps si aucune clé API Maps n'est configurée).

---

## 11. Habitudes locales, Temps actif et Données / Corbeille

- **Habitudes (`#insights`)** : moteur local analysant vos séquences fréquentes pour suggérer des raccourcis utiles sans envoyer de données à un serveur tiers.
- **Temps sur l'app (`#app-usage`)** : mesure automatiquement votre temps d'attention actif sur TimeTracker lorsque l'onglet est visible.
- **Données & Paramètres (`#data`)** :
  - Export complet **JSON** (réimportable) et **CSV** (tableur), avec choix d'enregistrement (sélecteur de fichier, dossier, téléchargement, partage ou presse-papiers).
  - Réglage du suivi GPS facultatif et du **Seuil distance & vitesse (m)** (0 à 50 000 m).
  - Réglage global des messages en plein écran.
  - **Corbeille locale (30 jours)** : restaurez à tout moment des entrées, activités, catégories, gabarits, étiquettes ou jalons supprimés.

---

## 12. Synchronisation multi-appareils, PWA et Tuiles rapides Android

- **Synchronisation Google Drive (`#sync`)** : sauvegarde privée dans le dossier caché `appDataFolder` de votre Google Drive avec fusion CRDT sans perte.
- **Synchronisation P2P Direct (WebRTC)** : transfert direct de navigateur à navigateur par échange de codes (`TT1:...`), sans aucun serveur intermédiaire.
- **PWA hors ligne & Capacitor** : installez TimeTracker sur ordinateur, iOS ou Android pour travailler hors ligne. Sur Android natif, configurez jusqu'à **6 tuiles rapides** (*Quick Settings*) pour lancer ou arrêter vos chronos depuis le volet système ou l'écran verrouillé (voir [ANDROID_QUICK_TILES.md](./ANDROID_QUICK_TILES.md)).
