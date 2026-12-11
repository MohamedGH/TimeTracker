/**
 * Centralized Tooltip ("info-bulle") Catalog & Accessible DOM Controller.
 * Provides instant styled tooltips on hover/focus (`data-tooltip`) and
 * touch-friendly `?` info-bubble popovers (`data-info-bubble`) for every feature.
 */

export const FEATURE_TOOLTIPS = Object.freeze({
  // Header
  'header.undo': 'Annuler la dernière modification (raccourci Ctrl+Z)',
  'header.redo': 'Rétablir la modification annulée (raccourci Ctrl+Y)',
  'header.activeTimer': 'Un chronomètre est en cours — cliquer pour y accéder',
  'header.installPwa': 'Installer TimeTracker sur cet appareil (mode hors ligne)',
  'header.account': 'Gérer votre connexion Google pour la synchronisation Drive',

  // Navigation
  'nav.entry': 'Chronomètre, recherche rapide, résumé du jour et saisie manuelle (Alt+1)',
  'nav.dashboard': 'Tableau de bord analytique, graphiques, carte GPS et comparaisons (Alt+2)',
  'nav.categories': 'Créer, organiser et colorer l’arborescence des catégories (Alt+3)',
  'nav.pages': 'Menu complet des outils et pages secondaires de TimeTracker (Alt+4)',
  'nav.templates': 'Séquences d’activités et gabarits imbriqués exécutables étape par étape',
  'nav.activities': 'Catalogue d’activités avec contenu début/fin, cible, mode plein écran et app externe',
  'nav.tags': 'Étiquettes, jalons (Avant/Pendant/Après), entrées de référence et statistiques associées',
  'nav.entries': 'Historique complet avec filtres, fusion (coalescence), distance/vitesse et édition',
  'nav.insights': 'Détection locale d’habitudes et suggestions de raccourcis sans envoi externe',
  'nav.app-usage': 'Mesure automatique du temps actif passé dans l’onglet de l’application',
  'nav.data': 'Export/Import JSON & CSV, réglages GPS/seuil de distance, plein écran et corbeille',
  'nav.sync': 'Synchronisation cloud Google Drive et transfert direct pair-à-pair (P2P)',
  'nav.account': 'Profil Google connecté et autorisations de synchronisation',
  'nav.mobile': 'Installation PWA, mode hors ligne et configuration mobile Android/iOS',
  'nav.tiles': 'Configuration des 6 tuiles rapides Android (Quick Settings) et écran verrouillé',

  // Chrono & Recherche
  'search.input': 'Saisissez une activité ou choisissez une suggestion pour lancer le chrono en un clic',
  'search.modeNormal': 'Démarrer un nouveau chronomètre (arrête et enregistre l’éventuel chrono actif)',
  'search.modePause': 'Mettre le chronomètre actuel en pause avant de démarrer le suivant',
  'search.categoryFilter': 'Filtrer les raccourcis rapides par catégorie',
  'search.launch': 'Lancer immédiatement le chronomètre pour cette activité',
  'search.async': 'Lancer cette activité en parallèle sans interrompre le chrono principal',
  'search.saveActivity': 'Enregistrer cette activité dans le catalogue avec ses options permanentes',
  'search.info': 'Tapez le nom d’une activité ou cliquez sur une tuile. Vous pouvez lancer en mode normal, mettre le chrono en pause, ou exécuter une tâche en parallèle.',

  // Timer Actif / Pause / Parallèle
  'timer.adjustStart': 'Reculer ou avancer l’heure de début du chronomètre en cours',
  'timer.adjustEnd': 'Ajuster l’heure de fin prévue (ou définir une heure de fin précise)',
  'timer.pause': 'Mettre en pause en conservant le temps écoulé pour reprendre plus tard',
  'timer.demoteAsync': 'Basculer ce chronomètre en arrière-plan (tâche parallèle)',
  'timer.stop': 'Arrêter le chronomètre et enregistrer la session dans votre journal',
  'timer.cancel': 'Abandonner ce chronomètre sans enregistrer de session (confirmation requise)',
  'timer.delay': 'Appliquer un décalage ou retard initial sur le démarrage du chronomètre',
  'timer.compare': 'Comparer en direct le chrono actuel avec la veille, la moyenne ou une entrée de référence',
  'timer.launchExternal': 'Ouvrir l’application ou l’URL externe associée à cette activité',
  'timer.fullscreenToggle': 'Afficher automatiquement les consignes de début et de fin en plein écran',
  'timer.info': 'Ajustez le début/fin en temps réel, ajoutez des étiquettes ou jalons (Avant/Pendant/Après), comparez avec une référence ou basculez en tâche parallèle.',

  // Résumé du jour
  'today.toggle': 'Afficher ou masquer la chronologie détaillée des activités du jour',
  'today.expandMilestones': 'Déplier chaque entrée jalonnée en sous-lignes par jalon',
  'today.coalesce': 'Regrouper visuellement les sessions similaires peu espacées dans le temps',
  'today.restart': 'Relancer immédiatement cette activité depuis le chronomètre',
  'today.info': 'Retrouvez vos sessions du jour en frise ou en liste, avec possibilité de regrouper les sessions rapprochées ou d’éclater les jalons.',

  // Saisie Manuelle
  'manual.activity': 'Nom de l’activité avec suggestions automatiques basées sur votre historique',
  'manual.category': 'Catégorie hiérarchique associée (optionnelle)',
  'manual.autoChain': 'Enchaîner automatiquement l’heure de début avec la fin de votre dernière session',
  'manual.gps': 'Capturer la position GPS actuelle ou la choisir manuellement sur la carte',
  'manual.reference': 'Marquer cette entrée comme temps de référence (utilisée dans les stats et comparaisons)',
  'manual.meta': 'Associer des étiquettes, poser des jalons et lier des références (Avant, Pendant, Après)',
  'manual.submit': 'Enregistrer cette session manuelle dans votre historique',
  'manual.info': 'Enregistrez une session passée ou planifiée, chaîne-la avec l’entrée précédente, attachez des jalons/étiquettes par phase ou marquez-la comme référence.',

  // Tableau de bord & Carte
  'dashboard.period': 'Choisir la plage temporelle analysée (Aujourd’hui, 7j, 30j, Mois, Tout ou Personnalisé)',
  'dashboard.filters': 'Filtrer tous les graphiques par catégorie, activité, étiquette, jalon, phase ou plage horaire',
  'dashboard.preset': 'Changer de disposition de tableau de bord ou personnaliser chaque graphique',
  'dashboard.widgetEdit': 'Modifier la source, le type de graphique, la métrique ou les filtres de ce widget',
  'dashboard.map': 'Visualiser vos sessions géolocalisées, trajets et regroupements par lieu sur la carte',
  'dashboard.compare': 'Comparer une session cible avec vos sessions similaires ou vos entrées de référence',
  'dashboard.info': 'Filtrez globalement par période, phase (Avant/Pendant/Après), créneau horaire ou étiquette, et personnalisez vos graphiques.',

  // Entrées & Distance/Vitesse
  'entries.filters': 'Rechercher et filtrer les entrées par texte, catégorie, étiquette, jalon ou heure',
  'entries.expandMilestones': 'Afficher chaque jalon posé comme une sous-ligne distincte',
  'entries.coalesce': 'Fusionner visuellement les activités identiques séparées par un court intervalle',
  'entries.coalesceGap': 'Écart maximal (en minutes) pour regrouper deux sessions consécutives similaires',
  'entries.bulk': 'Sélectionner plusieurs entrées pour changer leur catégorie ou les supprimer en lot',
  'entries.split': 'Découper une session en deux segments distincts à une heure donnée',
  'entries.attachMeta': 'Associer des étiquettes, jalons, liens de référence ou marquer comme référence',
  'entries.compare': 'Comparer cette entrée avec l’historique similaire dans le tableau de bord',
  'entries.distanceSpeed': 'Affiche la distance parcourue et la vitesse moyenne (km/h) si la distance dépasse le seuil configuré',
  'entries.info': 'Consultez vos sessions, activez la coalescence, affichez les jalons, ou inspectez distance parcourue et vitesse dès qu’un déplacement dépasse le seuil.',

  // Activités & Contenu permanent & App externe
  'activities.content': 'Consignes de début et de fin affichées uniquement lors du lancement/arrêt (Contenu permanent)',
  'activities.fullscreen': 'Ouvrir les messages de début et de fin en fenêtre plein écran pour cette activité',
  'activities.launchApp': 'URL web (https://) ou lien d’application (ex. obsidian://) ouvert automatiquement au démarrage du chrono',
  'activities.async': 'Lancer par défaut cette activité en parallèle sans couper le chrono principal',
  'activities.targetMins': 'Durée cible en minutes utilisée pour la barre de progression et les alertes',
  'activities.merge': 'Fusionner deux activités enregistrées et mettre à jour leur historique',
  'activities.info': 'Configurez vos activités types : consignes début/fin en plein écran, ouverture d’application externe au démarrage, durée cible et tâches parallèles.',

  // Étiquettes, Jalons & Références
  'tags.phaseFilter': 'Filtrer les statistiques par phase : Avant, Pendant ou Après la session',
  'tags.create': 'Créer une nouvelle étiquette réutilisable avec couleur et phase par défaut',
  'milestones.create': 'Créer un jalon temporel à poser avant, pendant ou après une activité',
  'reference.list': 'Entrées marquées comme temps de référence pour vos comparaisons de performance',
  'tags.info': 'Organisez vos étiquettes et jalons selon leur moment (Avant, Pendant, Après) et suivez leur répartition statistique ainsi que vos temps de référence.',

  // Gabarits
  'templates.create': 'Créer un gabarit séquentiel combinant activités et sous-gabarits imbriqués',
  'templates.run': 'Exécuter ce gabarit étape par étape avec suivi automatique de l’enchaînement',
  'templates.logAll': 'Enregistrer toutes les étapes du gabarit d’un coup sans lancer le chronomètre',
  'templates.info': 'Enchaînez automatiquement plusieurs tâches ou sous-gabarits, avec possibilité de réorganiser ou passer des étapes en cours de route.',

  // Données, GPS, Seuil Distance & Corbeille
  'data.export': 'Exporter toutes vos données en JSON (complet) ou CSV (tableur)',
  'data.import': 'Importer une sauvegarde JSON avec validation et migration automatique',
  'data.geoOptIn': 'Enregistrer ponctuellement la position GPS au démarrage et à l’arrêt du chrono (stockée localement)',
  'data.distanceThreshold': 'Seuil minimal en mètres au-delà duquel la distance parcourue et la vitesse s’affichent sur les entrées',
  'data.fullscreenPref': 'Activer globalement l’affichage en plein écran des messages de début et de fin de chrono',
  'data.clearGeo': 'Effacer toutes les coordonnées GPS enregistrées sans supprimer vos temps',
  'data.trash': 'Restaurer ou supprimer définitivement les entrées, activités, catégories ou jalons effacés',
  'data.info': 'Gérez vos sauvegardes, réglez le seuil d’affichage de distance/vitesse GPS, le mode plein écran et la corbeille.',

  // Sync, Insights, App Usage, Mobile, Tiles
  'sync.drive': 'Sauvegarder et synchroniser vos données dans le dossier privé AppData de Google Drive',
  'sync.p2p': 'Synchroniser deux appareils directement via WebRTC sans serveur central',
  'insights.info': 'Analyse locale de vos séquences d’utilisation pour suggérer des raccourcis utiles (aucune donnée envoyée)',
  'appUsage.info': 'Chronomètre automatiquement le temps actif passé sur l’application quand l’onglet est visible',
  'mobile.info': 'Installez TimeTracker en PWA hors ligne ou préparez les paquets natifs Android/iOS via Capacitor',
  'tiles.info': 'Associez jusqu’à 6 activités aux tuiles rapides d’Android et gérez la notification sur écran verrouillé',
});

/**
 * Resolves tooltip text from either a catalog key or a literal string.
 * Pure function.
 */
export function resolveTooltipText(keyOrText, fallback = '') {
  if (typeof keyOrText !== 'string') return String(fallback || '');
  const trimmed = keyOrText.trim();
  if (!trimmed) return String(fallback || '');
  return FEATURE_TOOLTIPS[trimmed] || trimmed;
}

/**
 * Attaches accessible tooltip metadata (`data-tooltip`) to any DOM element.
 */
export function attachTooltip(el, keyOrText, { ariaDescription = true } = {}) {
  if (!el || typeof el !== 'object') return el;
  const text = resolveTooltipText(keyOrText);
  if (!text) return el;
  if (el.dataset) {
    el.dataset.tooltip = text;
  } else if (typeof el.setAttribute === 'function') {
    el.setAttribute('data-tooltip', text);
  }
  if (ariaDescription && typeof el.setAttribute === 'function' && !el.getAttribute('aria-description')) {
    el.setAttribute('aria-description', text);
  }
  return el;
}

/**
 * Creates a touch- and keyboard-accessible `?` info-bubble button that toggles
 * a floating explanation popover for a feature section.
 */
export function createFeatureInfoButton(keyOrText, label = 'Aide sur cette fonctionnalité') {
  const text = resolveTooltipText(keyOrText);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'feature-info-btn';
  btn.textContent = '?';
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-expanded', 'false');
  btn.dataset.infoBubble = text;
  btn.dataset.tooltip = text;
  return btn;
}

/**
 * Installs delegated hover, focus, Escape, and touch/click info-bubble behavior on a root element.
 * Returns a cleanup `destroy()` function.
 */
export function createTooltipController(root) {
  if (!root || typeof document === 'undefined') {
    return { destroy() {}, hide() {} };
  }

  let tooltipEl = null;
  let activeTarget = null;
  let activePopoverTrigger = null;
  let popoverPinned = false;
  const tooltipId = 'tt-global-tooltip';

  function ensureTooltipEl() {
    if (tooltipEl && tooltipEl.isConnected) return tooltipEl;
    tooltipEl = document.createElement('div');
    tooltipEl.id = tooltipId;
    tooltipEl.className = 'app-tooltip';
    tooltipEl.setAttribute('role', 'tooltip');
    tooltipEl.hidden = true;
    document.body.appendChild(tooltipEl);
    return tooltipEl;
  }

  function extractTooltipText(target) {
    if (!target || typeof target.getAttribute !== 'function') return '';
    const explicit = target.dataset?.tooltip || target.getAttribute('data-tooltip') || target.dataset?.infoBubble;
    if (explicit) return explicit;
    const nativeTitle = target.getAttribute('title');
    if (nativeTitle) {
      target.dataset.tooltip = nativeTitle;
      if (!target.getAttribute('aria-label') && !String(target.textContent || '').trim()) {
        target.setAttribute('aria-label', nativeTitle);
      }
      target.removeAttribute('title');
      return nativeTitle;
    }
    return '';
  }

  function positionTooltip(target, el) {
    if (typeof target.getBoundingClientRect !== 'function' || typeof window === 'undefined') return;
    const rect = target.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement?.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement?.clientHeight || 768;
    const margin = 8;

    el.style.left = '0px';
    el.style.top = '0px';
    const tipRect = el.getBoundingClientRect();
    const tipWidth = tipRect.width || 220;
    const tipHeight = tipRect.height || 40;

    let top = rect.top - tipHeight - 8;
    let placement = 'top';
    if (top < margin) {
      top = rect.bottom + 8;
      placement = 'bottom';
    }
    if (top + tipHeight > vh - margin) {
      top = Math.max(margin, vh - tipHeight - margin);
    }

    let left = rect.left + (rect.width - tipWidth) / 2;
    left = Math.max(margin, Math.min(left, vw - tipWidth - margin));

    el.dataset.placement = placement;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function showFor(target, { pinned = false } = {}) {
    const text = extractTooltipText(target);
    if (!text) return;
    const el = ensureTooltipEl();
    if (activeTarget && activeTarget !== target) {
      activeTarget.removeAttribute?.('aria-describedby');
    }
    if (activePopoverTrigger && activePopoverTrigger !== target) {
      activePopoverTrigger.setAttribute('aria-expanded', 'false');
      activePopoverTrigger = null;
    }

    activeTarget = target;
    popoverPinned = pinned;
    if (pinned) {
      activePopoverTrigger = target;
      target.setAttribute('aria-expanded', 'true');
    }

    el.textContent = text;
    el.classList.toggle('is-pinned', pinned);
    el.hidden = false;
    target.setAttribute('aria-describedby', tooltipId);
    positionTooltip(target, el);
  }

  function hide({ force = false } = {}) {
    if (popoverPinned && !force) return;
    if (activeTarget) {
      activeTarget.removeAttribute?.('aria-describedby');
      activeTarget = null;
    }
    if (activePopoverTrigger) {
      activePopoverTrigger.setAttribute('aria-expanded', 'false');
      activePopoverTrigger = null;
    }
    popoverPinned = false;
    if (tooltipEl) {
      tooltipEl.hidden = true;
      tooltipEl.classList.remove('is-pinned');
    }
  }

  const findTooltipTarget = (node) => {
    if (!node || typeof node.closest !== 'function') return null;
    return node.closest('[data-tooltip], [data-info-bubble], [title]');
  };

  const onMouseOver = (e) => {
    if (popoverPinned) return;
    const target = findTooltipTarget(e.target);
    if (!target || target === activeTarget) return;
    showFor(target, { pinned: false });
  };

  const onMouseOut = (e) => {
    if (popoverPinned || !activeTarget) return;
    const related = e.relatedTarget;
    if (related && activeTarget.contains?.(related)) return;
    const target = findTooltipTarget(e.target);
    if (target === activeTarget) {
      hide({ force: true });
    }
  };

  const onFocusIn = (e) => {
    const target = findTooltipTarget(e.target);
    if (!target) return;
    showFor(target, { pinned: Boolean(target.dataset?.infoBubble && popoverPinned && activePopoverTrigger === target) });
  };

  const onFocusOut = () => {
    if (popoverPinned) return;
    hide({ force: true });
  };

  const onClick = (e) => {
    const infoBtn = e.target?.closest?.('[data-info-bubble]');
    if (infoBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (popoverPinned && activePopoverTrigger === infoBtn) {
        hide({ force: true });
      } else {
        showFor(infoBtn, { pinned: true });
      }
      return;
    }
    if (popoverPinned) {
      hide({ force: true });
    } else if (activeTarget && !e.target?.closest?.('[data-tooltip]')) {
      hide({ force: true });
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && activeTarget) {
      hide({ force: true });
    }
  };

  const onScrollOrResize = () => {
    if (activeTarget && tooltipEl && !tooltipEl.hidden) {
      if (!activeTarget.isConnected) {
        hide({ force: true });
      } else {
        positionTooltip(activeTarget, tooltipEl);
      }
    }
  };

  root.addEventListener('mouseover', onMouseOver);
  root.addEventListener('mouseout', onMouseOut);
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  root.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('scroll', onScrollOrResize, true);
  window.addEventListener('resize', onScrollOrResize);

  return {
    hide: () => hide({ force: true }),
    destroy() {
      hide({ force: true });
      root.removeEventListener('mouseover', onMouseOver);
      root.removeEventListener('mouseout', onMouseOut);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      if (tooltipEl?.parentNode) {
        tooltipEl.parentNode.removeChild(tooltipEl);
      }
      tooltipEl = null;
    },
  };
}
