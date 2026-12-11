import { getRoots, getChildren, getDescendants, formatCategoryPath, wouldCreateCycle, compareFrenchLabels, flattenCategoryTree } from '../../core/category-tree.js';
import { addCategory, updateCategory, moveCategory, deleteCategory } from '../../state/category-actions.js';
import { CATEGORY_PALETTE, DEFAULT_CATEGORY_COLOR, createCategoryBadge } from '../../core/category-palette.js';
import { trackEvent } from '../../core/analytics/analytics.js';
import { categoryCreatedPayload, categoryDeletedPayload } from '../../core/analytics/events.js';
import { getBehaviorTracking } from '../../core/behavior/index.js';
import { isolateModalEvents } from '../../core/modal-events.js';
import { renderCategoryActivityTree } from '../../charts/category-activity-tree.js';
import { normalizeSearchText } from '../../core/ui-state.js';
import { positionFloatingDropdown } from '../../core/viewport-keyboard.js';
import { attachTooltip, createFeatureInfoButton } from '../../core/tooltips.js';

export function createCategoryManager({
  state,
  persist,
  rerender,
  onUiStateChange = null,
  onBeforeMutation = null,
  onStartActivity = null,
  onAddActivity = null,
  onEditActivity = null,
  onMoveCategory = null,
  onMoveActivity = null,
  onMergeCategory = null,
}) {
  const initialUi = state.uiState || {};
  let searchQuery = typeof initialUi.categorySearchQuery === 'string' ? initialUi.categorySearchQuery : '';
  let activeFilter = initialUi.categoryFilter || 'all'; // 'all' | 'roots' | 'children'
  let activeColorFilter = initialUi.categoryColorFilter || null;
  let treeController = null;
  let draggedCategoryId = null;
  let initializedCollapsedNodes = Array.isArray(initialUi.collapsedCategoryIds);
  const collapsedNodes = new Set(initializedCollapsedNodes ? initialUi.collapsedCategoryIds : []);
  let activeSectionKey = 'category-overview';
  let isSyncingDeck = false;
  const expandedSections = new Set();

  const CATEGORY_CARD_ICONS = {
    overview: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    tree: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 11.2 15.5 7.2"/><path d="M8.5 12.8 15.5 16.8"/></svg>',
    list: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
  };

  function syncCategoryDeck(deckEl, nextActiveKey) {
    if (!deckEl) return;
    isSyncingDeck = true;
    try {
      const cards = deckEl.querySelectorAll(':scope > .collapsible-card');
      for (const cardEl of cards) {
        const cardKey = cardEl.dataset.collapsibleKey;
        const shouldOpen = Boolean(nextActiveKey && cardKey === nextActiveKey);
        cardEl.dataset.collapsed = shouldOpen ? 'false' : 'true';
        const detailsEl = cardEl.querySelector(':scope > .collapsible-card-details');
        if (detailsEl) {
          detailsEl._lastAppliedOpen = shouldOpen;
          if (detailsEl.open !== shouldOpen) {
            detailsEl.open = shouldOpen;
          }
        }
      }
    } finally {
      isSyncingDeck = false;
    }
  }

  function createCollapsibleSection({
    key,
    titleText,
    compactLabel = '',
    iconSvg = '',
    badgeText = '',
    className = '',
    behaviorTarget = null,
  }) {
    const card = document.createElement('section');
    card.className = ['card', 'collapsible-card', className].filter(Boolean).join(' ');
    const isOpen = activeSectionKey === key;
    card.dataset.collapsed = isOpen ? 'false' : 'true';
    card.dataset.collapsibleKey = key;

    const details = document.createElement('details');
    details.className = 'collapsible-card-details';
    details._lastAppliedOpen = isOpen;
    details.open = isOpen;

    const summary = document.createElement('summary');
    summary.className = 'collapsible-card-summary';
    if (behaviorTarget) summary.dataset.behaviorTarget = behaviorTarget;
    summary.setAttribute('aria-label', titleText);
    summary.title = titleText;

    const main = document.createElement('span');
    main.className = 'collapsible-card-summary-main';
    const chev = document.createElement('span');
    chev.className = 'collapsible-chevron';
    chev.setAttribute('aria-hidden', 'true');
    chev.textContent = '▸';
    main.appendChild(chev);
    if (iconSvg) {
      const iconEl = document.createElement('span');
      iconEl.className = 'collapsible-card-icon';
      iconEl.setAttribute('aria-hidden', 'true');
      iconEl.innerHTML = iconSvg;
      main.appendChild(iconEl);
    }
    const title = document.createElement('h2');
    title.className = 'card-title collapsible-card-title';
    title.textContent = titleText;
    main.appendChild(title);
    if (compactLabel) {
      const compactEl = document.createElement('span');
      compactEl.className = 'collapsible-card-compact-label';
      compactEl.textContent = compactLabel;
      main.appendChild(compactEl);
    }
    summary.appendChild(main);

    if (badgeText) {
      const badge = document.createElement('span');
      badge.className = 'collapsible-card-badge';
      badge.textContent = badgeText;
      summary.appendChild(badge);
    }

    const body = document.createElement('div');
    body.className = 'collapsible-card-body';

    const applyToggle = (nextOpen) => {
      activeSectionKey = nextOpen ? key : null;
      const deckEl = card.closest('.single-card-deck');
      if (deckEl) {
        syncCategoryDeck(deckEl, activeSectionKey);
      } else {
        card.dataset.collapsed = nextOpen ? 'false' : 'true';
      }
    };

    summary.onclick = (e) => {
      e.preventDefault();
      const nextOpen = !details.open;
      isSyncingDeck = true;
      details._lastAppliedOpen = nextOpen;
      details.open = nextOpen;
      isSyncingDeck = false;
      applyToggle(nextOpen);
    };

    details.ontoggle = () => {
      if (isSyncingDeck || !details.isConnected || details.open === details._lastAppliedOpen) {
        return;
      }
      details._lastAppliedOpen = details.open;
      applyToggle(details.open);
    };

    details.append(summary, body);
    card.appendChild(details);
    return { card, body };
  }

  function ensureDefaultCollapsedNodes() {
    if (initializedCollapsedNodes) return;
    initializedCollapsedNodes = true;
    state.categories.forEach(c => {
      if (getChildren(state.categories, c.id).length > 0) {
        collapsedNodes.add(c.id);
      }
    });
  }

  function syncUiState(patch) {
    if (typeof onUiStateChange === 'function') {
      onUiStateChange(patch);
    } else if (state.uiState && typeof state.uiState === 'object') {
      state.uiState = { ...state.uiState, ...patch };
    }
  }

  async function handleMoveCategory(categoryId, newParentId) {
    if (typeof onMoveCategory === 'function') {
      return onMoveCategory(categoryId, newParentId);
    }
    onBeforeMutation?.('Déplacement de catégorie');
    state.categories = moveCategory(state.categories, categoryId, newParentId ?? null);
    await persist?.();
    rerender();
  }

  function destroy() {
    treeController?.destroy();
    treeController = null;
  }

  function render() {
    destroy();
    const deck = document.createElement('div');
    deck.className = 'single-card-deck';
    deck.dataset.singleCardDeck = 'categories';

    // 1. Header Card with Title & Quick Stats
    deck.appendChild(renderHeaderCard());

    // 2. Interactive Animated Tree Card (Categories <-> Activities)
    deck.appendChild(renderVisualTreeCard());

    // 3. Management Tree & List Card (CRUD)
    deck.appendChild(renderTreeCard());

    return deck;
  }

  function renderVisualTreeCard() {
    const { card, body } = createCollapsibleSection({
      key: 'category-visual-tree',
      titleText: 'Arbre des catégories et activités',
      compactLabel: 'Arbre',
      iconSvg: CATEGORY_CARD_ICONS.tree,
      className: 'category-visual-tree-card',
      behaviorTarget: 'category-visual-tree-toggle',
    });

    const subtitle = document.createElement('p');
    subtitle.className = 'muted';
    subtitle.style.margin = '0 0 12px';
    subtitle.textContent = 'Explorez la hiérarchie complète. Cliquez sur un nœud pour replier ou déplier ses branches et feuilles d’activités.';

    const host = document.createElement('div');
    host.className = 'category-visual-tree-host';

    body.append(subtitle, host);

    treeController = renderCategoryActivityTree({
      container: host,
      categories: state.categories,
      activities: state.activities,
      entries: state.entries,
      initialCollapsedIds: state.uiState?.collapsedTreeIds ?? null,
      initialSearchQuery: state.uiState?.treeSearchQuery || '',
      onCollapsedChange: (ids) => syncUiState({ collapsedTreeIds: ids }),
      onSearchChange: (query) => syncUiState({ treeSearchQuery: query }),
      onStartActivity,
      onAddCategory: (parentId) => openCategoryModal({ mode: 'create', parentId: parentId || null }),
      onAddActivity,
      onEditCategory: (categoryId) => openCategoryModal({ mode: 'edit', categoryId }),
      onEditActivity,
      onMoveCategory: handleMoveCategory,
      onMoveActivity,
    });

    return card;
  }

  function renderHeaderCard() {
    const rootsCount = getRoots(state.categories).length;
    const totalCount = state.categories.length;
    const subCount = totalCount - rootsCount;
    const entriesWithCat = state.entries.filter(e => Boolean(e.categoryId)).length;

    const { card, body } = createCollapsibleSection({
      key: 'category-overview',
      titleText: 'Gestion des catégories',
      compactLabel: 'Vue d’ensemble',
      iconSvg: CATEGORY_CARD_ICONS.overview,
      badgeText: String(totalCount),
      className: 'category-manager-header',
      behaviorTarget: 'category-overview-toggle',
    });

    const topRow = document.createElement('div');
    topRow.className = 'category-manager-header__top';

    const subtitle = document.createElement('p');
    subtitle.className = 'muted';
    subtitle.style.margin = '0';
    subtitle.textContent = 'Créez, modifiez et organisez vos catégories avec des étiquettes colorées pour catégoriser vos activités.';

    const headerActions = document.createElement('div');
    headerActions.className = 'category-header-actions';

    const addRootBtn = document.createElement('button');
    addRootBtn.type = 'button';
    addRootBtn.className = 'btn category-add-btn';
    addRootBtn.dataset.behaviorTarget = 'category-add-root';
    addRootBtn.innerHTML = `<span class="btn-icon">+</span> Nouvelle catégorie racine`;
    attachTooltip(addRootBtn, 'Créer une catégorie principale pouvant contenir des sous-catégories et activités');
    addRootBtn.onclick = () => {
      openCategoryModal({ mode: 'create', parentId: null });
    };

    const mergeBtn = document.createElement('button');
    mergeBtn.type = 'button';
    mergeBtn.className = 'btn secondary category-merge-open-btn';
    mergeBtn.dataset.behaviorTarget = 'category-merge-open';
    mergeBtn.textContent = '⇄ Fusionner';
    attachTooltip(mergeBtn, 'Fusionner deux catégories ou activités en conservant tout l’historique');
    mergeBtn.disabled = state.categories.length < 2;
    mergeBtn.onclick = () => {
      if (typeof onMergeCategory === 'function') {
        onMergeCategory(null);
      } else {
        openMergeCategoriesModal(null);
      }
    };

    const catInfoBtn = createFeatureInfoButton('nav.categories', 'Aide sur la gestion des catégories');
    headerActions.append(addRootBtn, mergeBtn, catInfoBtn);
    topRow.append(subtitle, headerActions);
    body.appendChild(topRow);

    const statsGrid = document.createElement('div');
    statsGrid.className = 'category-stats-grid';

    statsGrid.append(
      createStatPill('Total catégories', totalCount),
      createStatPill('Catégories racines', rootsCount),
      createStatPill('Sous-catégories', subCount),
      createStatPill('Entrées classées', entriesWithCat)
    );

    body.appendChild(statsGrid);
    return card;
  }

  function createStatPill(label, value) {
    const pill = document.createElement('div');
    pill.className = 'category-stat-pill';
    const lbl = document.createElement('span');
    lbl.className = 'category-stat-pill__label';
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = 'category-stat-pill__value';
    val.textContent = String(value);
    pill.append(lbl, val);
    return pill;
  }

  function renderTreeCard() {
    const { card, body } = createCollapsibleSection({
      key: 'category-tree-list',
      titleText: 'Liste et gestion des catégories',
      compactLabel: 'Liste',
      iconSvg: CATEGORY_CARD_ICONS.list,
      badgeText: String(state.categories.length),
      className: 'category-manager-content',
      behaviorTarget: 'category-list-card-toggle',
    });

    const filtersSub = document.createElement('details');
    filtersSub.className = 'card-sub-details category-filters-details';
    filtersSub.open = expandedSections.has('category-filters');
    filtersSub.ontoggle = () => {
      if (filtersSub.open) expandedSections.add('category-filters');
      else expandedSections.delete('category-filters');
    };
    const filtersSummary = document.createElement('summary');
    filtersSummary.className = 'card-sub-details-summary';
    filtersSummary.textContent = 'Filtres, couleurs & actions d’arbre';
    const filtersBody = document.createElement('div');
    filtersBody.className = 'card-sub-details-body';
    filtersSub.append(filtersSummary, filtersBody);

    // Search and Filter Bar
    const filterBar = document.createElement('div');
    filterBar.className = 'category-filter-bar';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'category-search-input-wrap';
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'category-search-input';
    searchInput.placeholder = 'Rechercher une catégorie…';
    searchInput.value = searchQuery;
    searchInput.setAttribute('aria-label', 'Rechercher une catégorie');
    attachTooltip(searchInput, 'Filtrer rapidement l’arbre et la liste des catégories');

    const suggestionsBox = document.createElement('div');
    suggestionsBox.className = 'cat-tree-search-suggestions category-search-suggestions';
    suggestionsBox.setAttribute('role', 'listbox');
    suggestionsBox.hidden = true;

    const renderCategorySuggestions = () => {
      const clean = normalizeSearchText(searchQuery);
      suggestionsBox.replaceChildren();
      if (!clean) {
        suggestionsBox.hidden = true;
        return;
      }
      const matches = state.categories
        .filter(c => {
          const normLabel = normalizeSearchText(c.label);
          const normPath = normalizeSearchText(formatCategoryPath(state.categories, c.id));
          return normLabel.includes(clean) || normPath.includes(clean);
        })
        .sort((a, b) => compareFrenchLabels(
          formatCategoryPath(state.categories, a.id) || a.label,
          formatCategoryPath(state.categories, b.id) || b.label
        ))
        .slice(0, 8);

      if (!matches.length) {
        suggestionsBox.hidden = true;
        return;
      }

      matches.forEach(cat => {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'cat-tree-search-suggestion';
        opt.setAttribute('role', 'option');
        const dot = document.createElement('span');
        dot.className = 'cat-tree-search-suggestion-dot';
        dot.style.backgroundColor = cat.color || DEFAULT_CATEGORY_COLOR;

        const main = document.createElement('span');
        main.className = 'cat-tree-search-suggestion-main';
        const lbl = document.createElement('strong');
        lbl.textContent = cat.label;
        main.appendChild(lbl);
        const path = formatCategoryPath(state.categories, cat.id);
        if (path && path !== cat.label) {
          const p = document.createElement('span');
          p.className = 'cat-tree-search-suggestion-path';
          p.textContent = path;
          main.appendChild(p);
        }

        opt.append(dot, main);
        const selectSuggestion = (ev) => {
          ev.preventDefault();
          searchQuery = cat.label;
          searchInput.value = cat.label;
          suggestionsBox.hidden = true;
          syncUiState({ categorySearchQuery: searchQuery });
          renderCategoryList(treeContainer);
        };
        opt.addEventListener('mousedown', selectSuggestion);
        opt.addEventListener('click', selectSuggestion);
        suggestionsBox.appendChild(opt);
      });
      suggestionsBox.hidden = false;
      positionFloatingDropdown(searchWrap, suggestionsBox, { preferredMaxHeight: 240 });
    };

    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      syncUiState({ categorySearchQuery: searchQuery });
      renderCategorySuggestions();
      renderCategoryList(treeContainer);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        suggestionsBox.hidden = true;
      }
    });
    searchInput.addEventListener('blur', () => {
      setTimeout(() => {
        suggestionsBox.hidden = true;
      }, 120);
    });
    searchWrap.append(searchInput, suggestionsBox);

    const filterGroup = document.createElement('div');
    filterGroup.className = 'category-filter-chips';

    const filters = [
      { id: 'all', label: 'Toutes' },
      { id: 'roots', label: 'Racines' },
      { id: 'children', label: 'Sous-catégories' },
    ];

    filters.forEach(f => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `btn small ${activeFilter === f.id ? 'active' : 'secondary'}`;
      chip.textContent = f.label;
      chip.onclick = () => {
        activeFilter = f.id;
        syncUiState({ categoryFilter: activeFilter });
        rerender();
      };
      filterGroup.appendChild(chip);
    });

    filterBar.append(searchWrap, filterGroup);
    filtersBody.appendChild(filterBar);

    // Color Swatch Filter Row
    const colorFilterBar = document.createElement('div');
    colorFilterBar.className = 'category-color-filter-bar';

    const colorFilterLabel = document.createElement('span');
    colorFilterLabel.className = 'muted text-xs';
    colorFilterLabel.textContent = 'Filtrer par couleur :';
    colorFilterBar.appendChild(colorFilterLabel);

    const swatchesContainer = document.createElement('div');
    swatchesContainer.className = 'category-color-filter-swatches';

    const allColorsBtn = document.createElement('button');
    allColorsBtn.type = 'button';
    allColorsBtn.className = `category-color-swatch-btn ${!activeColorFilter ? 'is-selected' : ''}`;
    allColorsBtn.title = 'Toutes les couleurs';
    allColorsBtn.textContent = '×';
    allColorsBtn.onclick = () => {
      activeColorFilter = null;
      syncUiState({ categoryColorFilter: null });
      rerender();
    };
    swatchesContainer.appendChild(allColorsBtn);

    // Get unique colors used in current categories
    const usedColors = [...new Set(state.categories.map(c => c.color || DEFAULT_CATEGORY_COLOR))];
    usedColors.forEach(color => {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = `category-color-swatch-btn ${activeColorFilter === color ? 'is-selected' : ''}`;
      swatch.style.backgroundColor = color;
      swatch.title = `Filtrer par ${color}`;
      swatch.onclick = () => {
        activeColorFilter = activeColorFilter === color ? null : color;
        syncUiState({ categoryColorFilter: activeColorFilter });
        rerender();
      };
      swatchesContainer.appendChild(swatch);
    });

    colorFilterBar.appendChild(swatchesContainer);

    // Tree actions (Expand all / Collapse all)
    const treeActions = document.createElement('div');
    treeActions.className = 'category-tree-toolbar-actions';

    const expandAllBtn = document.createElement('button');
    expandAllBtn.type = 'button';
    expandAllBtn.className = 'btn small secondary';
    expandAllBtn.dataset.categoryTreeAction = 'expand-all';
    expandAllBtn.innerHTML = '▾ Tout déplier';
    expandAllBtn.title = 'Déplier toutes les branches de l’arbre';
    expandAllBtn.onclick = () => {
      initializedCollapsedNodes = true;
      collapsedNodes.clear();
      syncUiState({ collapsedCategoryIds: [] });
      renderCategoryList(treeContainer);
    };

    const collapseAllBtn = document.createElement('button');
    collapseAllBtn.type = 'button';
    collapseAllBtn.className = 'btn small secondary';
    collapseAllBtn.dataset.categoryTreeAction = 'collapse-all';
    collapseAllBtn.innerHTML = '▸ Tout replier';
    collapseAllBtn.title = 'Replier toutes les branches de l’arbre';
    collapseAllBtn.onclick = () => {
      initializedCollapsedNodes = true;
      collapsedNodes.clear();
      state.categories.forEach(c => {
        if (getChildren(state.categories, c.id).length > 0) {
          collapsedNodes.add(c.id);
        }
      });
      syncUiState({ collapsedCategoryIds: [...collapsedNodes] });
      renderCategoryList(treeContainer);
    };

    treeActions.append(expandAllBtn, collapseAllBtn);
    colorFilterBar.appendChild(treeActions);
    filtersBody.appendChild(colorFilterBar);
    body.appendChild(filtersSub);

    // Tree container
    const treeContainer = document.createElement('div');
    treeContainer.className = 'category-tree-container';
    ensureDefaultCollapsedNodes();
    renderCategoryList(treeContainer);
    body.appendChild(treeContainer);

    return card;
  }

  function countCategoryUsage(categoryId) {
    const descendants = getDescendants(state.categories, categoryId);
    const allIds = new Set([categoryId, ...descendants.map(d => d.id)]);
    const entryCount = state.entries.filter(e => allIds.has(e.categoryId)).length;
    const activityCount = state.activities.filter(a => allIds.has(a.categoryId)).length;
    return { entryCount, activityCount };
  }

  function matchesFilters(category) {
    if (activeFilter === 'roots' && category.parentId !== null) return false;
    if (activeFilter === 'children' && category.parentId === null) return false;
    if (activeColorFilter && (category.color || DEFAULT_CATEGORY_COLOR) !== activeColorFilter) return false;

    const cleanSearch = normalizeSearchText(searchQuery);
    if (cleanSearch) {
      const name = normalizeSearchText(category.label);
      const path = normalizeSearchText(formatCategoryPath(state.categories, category.id));
      if (!name.includes(cleanSearch) && !path.includes(cleanSearch)) return false;
    }
    return true;
  }

  function renderCategoryList(container) {
    container.replaceChildren();

    const allCategories = state.categories;
    if (!allCategories.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Aucune catégorie trouvée.';
      container.appendChild(empty);
      return;
    }

    // If searching or filtering by flat criteria, show matching list
    if (searchQuery.trim() || activeColorFilter || activeFilter !== 'all') {
      const matching = allCategories
        .filter(matchesFilters)
        .sort((a, b) => compareFrenchLabels(
          formatCategoryPath(allCategories, a.id) || a.label,
          formatCategoryPath(allCategories, b.id) || b.label
        ));
      if (!matching.length) {
        const empty = document.createElement('div');
        empty.className = 'empty';
        empty.textContent = 'Aucune catégorie ne correspond aux filtres sélectionnés.';
        container.appendChild(empty);
        return;
      }

      const list = document.createElement('div');
      list.className = 'category-flat-list';
      matching.forEach(cat => {
        list.appendChild(renderCategoryRow(cat, 0, false));
      });
      container.appendChild(list);
      return;
    }

    // Root dropzone (visible while dragging a subcategory)
    const rootDropzone = document.createElement('div');
    rootDropzone.className = 'category-root-dropzone';
    rootDropzone.hidden = true;
    rootDropzone.textContent = 'Déposer ici pour placer en catégorie racine';
    rootDropzone.addEventListener('dragover', (e) => {
      if (!draggedCategoryId) return;
      const dragged = state.categories.find(c => c.id === draggedCategoryId);
      if (!dragged || dragged.parentId === null) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      rootDropzone.classList.add('is-drop-target');
    });
    rootDropzone.addEventListener('dragleave', () => {
      rootDropzone.classList.remove('is-drop-target');
    });
    rootDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      rootDropzone.classList.remove('is-drop-target');
      const sourceId = draggedCategoryId || e.dataTransfer?.getData('text/plain');
      draggedCategoryId = null;
      rootDropzone.hidden = true;
      if (sourceId) handleMoveCategory(sourceId, null);
    });
    container.appendChild(rootDropzone);

    // Otherwise render hierarchical tree
    const rootCategories = getRoots(allCategories);
    const tree = document.createElement('div');
    tree.className = 'category-tree-view';

    rootCategories.forEach(rootCat => {
      tree.appendChild(renderTreeNode(rootCat, container, 0));
    });

    container.appendChild(tree);
  }

  function renderTreeNode(category, listContainer, depth = 0) {
    const nodeWrap = document.createElement('div');
    nodeWrap.className = `category-tree-node depth-${depth}`;
    nodeWrap.dataset.categoryId = category.id;

    const children = getChildren(state.categories, category.id);
    const hasChildren = children.length > 0;
    const isCollapsed = collapsedNodes.has(category.id);

    // Row element
    const row = renderCategoryRow(category, depth, hasChildren, isCollapsed, () => {
      initializedCollapsedNodes = true;
      if (collapsedNodes.has(category.id)) {
        collapsedNodes.delete(category.id);
      } else {
        collapsedNodes.add(category.id);
      }
      syncUiState({ collapsedCategoryIds: [...collapsedNodes] });
      renderCategoryList(listContainer);
    });
    nodeWrap.appendChild(row);

    // Children wrapper
    if (hasChildren && !isCollapsed) {
      const childrenWrap = document.createElement('div');
      childrenWrap.className = 'category-tree-children';
      children.forEach(child => {
        childrenWrap.appendChild(renderTreeNode(child, listContainer, depth + 1));
      });
      nodeWrap.appendChild(childrenWrap);
    }

    return nodeWrap;
  }

  function renderCategoryRow(category, depth = 0, hasChildren = false, isCollapsed = false, onToggle = null) {
    const row = document.createElement('div');
    row.className = 'category-item-row';
    row.dataset.categoryId = category.id;
    row.draggable = true;

    row.addEventListener('dragstart', (e) => {
      draggedCategoryId = category.id;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', category.id);
      }
      row.classList.add('is-dragging');
      const dropzone = row.closest('.category-tree-container')?.querySelector('.category-root-dropzone');
      if (dropzone && category.parentId !== null) {
        dropzone.hidden = false;
      }
    });

    row.addEventListener('dragover', (e) => {
      const sourceId = draggedCategoryId || e.dataTransfer?.getData('text/plain');
      if (!sourceId || sourceId === category.id) return;
      const source = state.categories.find(c => c.id === sourceId);
      const isAlreadyChild = (source?.parentId ?? null) === category.id;
      const createsCycle = wouldCreateCycle(state.categories, sourceId, category.id);
      if (isAlreadyChild || createsCycle) {
        row.classList.add('is-drop-invalid');
        row.classList.remove('is-drop-target');
        return;
      }
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      row.classList.add('is-drop-target');
      row.classList.remove('is-drop-invalid');
    });

    row.addEventListener('dragleave', () => {
      row.classList.remove('is-drop-target', 'is-drop-invalid');
    });

    row.addEventListener('drop', (e) => {
      e.preventDefault();
      row.classList.remove('is-drop-target', 'is-drop-invalid');
      const sourceId = draggedCategoryId || e.dataTransfer?.getData('text/plain');
      draggedCategoryId = null;
      const dropzone = row.closest('.category-tree-container')?.querySelector('.category-root-dropzone');
      if (dropzone) dropzone.hidden = true;
      if (!sourceId || sourceId === category.id) return;
      if (wouldCreateCycle(state.categories, sourceId, category.id)) return;
      handleMoveCategory(sourceId, category.id);
    });

    row.addEventListener('dragend', () => {
      draggedCategoryId = null;
      row.classList.remove('is-dragging');
      const treeRoot = row.closest('.category-tree-container');
      treeRoot?.querySelectorAll('.is-drop-target, .is-drop-invalid').forEach(el => {
        el.classList.remove('is-drop-target', 'is-drop-invalid');
      });
      const dropzone = treeRoot?.querySelector('.category-root-dropzone');
      if (dropzone) dropzone.hidden = true;
    });

    // Left info
    const left = document.createElement('div');
    left.className = 'category-item-row__left';

    const dragHandle = document.createElement('span');
    dragHandle.className = 'category-drag-handle';
    dragHandle.setAttribute('aria-hidden', 'true');
    dragHandle.title = 'Glisser pour déplacer';
    dragHandle.textContent = '⋮⋮';
    left.appendChild(dragHandle);

    // Expand/Collapse chevron if children exist
    if (hasChildren && onToggle) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'category-tree-toggle-btn';
      toggleBtn.innerHTML = isCollapsed ? '▸' : '▾';
      toggleBtn.title = isCollapsed ? 'Déplier' : 'Replier';
      toggleBtn.onclick = (e) => {
        e.stopPropagation();
        onToggle();
      };
      left.appendChild(toggleBtn);
    } else if (depth > 0) {
      const indentSpacer = document.createElement('span');
      indentSpacer.className = 'category-tree-indent-spacer';
      indentSpacer.textContent = '└';
      left.appendChild(indentSpacer);
    }

    // Color-coded label badge
    const badge = createCategoryBadge(category, state.categories, {
      showPath: depth > 0,
      size: 'normal',
      className: 'category-item-row__badge',
    });
    left.appendChild(badge);

    // Usage counts
    const { entryCount, activityCount } = countCategoryUsage(category.id);
    if (entryCount > 0 || activityCount > 0) {
      const usagePill = document.createElement('span');
      usagePill.className = 'category-usage-badge';
      usagePill.textContent = `${entryCount} entrée${entryCount > 1 ? 's' : ''}`;
      usagePill.title = `${entryCount} entrées de temps et ${activityCount} activités enregistrées`;
      left.appendChild(usagePill);
    }

    if (category.builtin) {
      const builtinTag = document.createElement('span');
      builtinTag.className = 'category-builtin-tag';
      builtinTag.textContent = 'Par défaut';
      left.appendChild(builtinTag);
    }

    // Right actions
    const actions = document.createElement('div');
    actions.className = 'category-item-row__actions';

    // 1. Add Subcategory button
    const addChildBtn = document.createElement('button');
    addChildBtn.type = 'button';
    addChildBtn.className = 'btn small secondary';
    addChildBtn.dataset.behaviorTarget = 'category-add-child';
    addChildBtn.textContent = '+ Sous-catégorie';
    addChildBtn.title = `Ajouter une sous-catégorie dans "${category.label}"`;
    addChildBtn.onclick = (e) => {
      e.stopPropagation();
      openCategoryModal({ mode: 'create', parentId: category.id });
    };

    // 2. Edit button
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn small secondary';
    editBtn.dataset.behaviorTarget = 'category-edit';
    editBtn.textContent = 'Modifier';
    editBtn.title = `Modifier "${category.label}"`;
    editBtn.onclick = (e) => {
      e.stopPropagation();
      openCategoryModal({ mode: 'edit', categoryId: category.id });
    };

    // 3. Merge button
    const mergeRowBtn = document.createElement('button');
    mergeRowBtn.type = 'button';
    mergeRowBtn.className = 'btn small secondary';
    mergeRowBtn.dataset.behaviorTarget = 'category-merge';
    mergeRowBtn.textContent = 'Fusionner';
    mergeRowBtn.title = `Fusionner « ${category.label} » dans une autre catégorie`;
    mergeRowBtn.disabled = state.categories.length < 2;
    mergeRowBtn.onclick = (e) => {
      e.stopPropagation();
      if (typeof onMergeCategory === 'function') {
        onMergeCategory(category.id);
      } else {
        openMergeCategoriesModal(category.id);
      }
    };

    // 4. Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn small danger';
    deleteBtn.dataset.behaviorTarget = 'category-delete';
    deleteBtn.textContent = 'Supprimer';
    deleteBtn.title = `Supprimer "${category.label}"`;
    deleteBtn.onclick = (e) => {
      e.stopPropagation();
      openDeleteConfirmModal(category.id);
    };

    actions.append(addChildBtn, editBtn, mergeRowBtn, deleteBtn);
    row.append(left, actions);
    return row;
  }

  function openCategoryModal({ mode, categoryId = null, parentId = null }) {
    const existing = categoryId ? state.categories.find(c => c.id === categoryId) : null;
    const parentCategory = parentId ? state.categories.find(c => c.id === parentId) : null;

    let initialColor = existing?.color || (parentCategory?.color || DEFAULT_CATEGORY_COLOR);
    let initialLabel = existing?.label || '';
    let initialParentId = existing ? existing.parentId : parentId;

    state.modal = {
      type: 'custom-category-editor',
      mode,
      categoryId,
      label: initialLabel,
      color: initialColor,
      parentId: initialParentId,
    };
    state.error = null;
    rerender();
  }

  function openDeleteConfirmModal(categoryId) {
    const category = state.categories.find(c => c.id === categoryId);
    if (!category) return;

    const descendants = getDescendants(state.categories, categoryId);
    const { entryCount, activityCount } = countCategoryUsage(categoryId);

    state.modal = {
      type: 'custom-category-delete-confirm',
      categoryId,
      category,
      descendants,
      entryCount,
      activityCount,
    };
    state.error = null;
    rerender();
  }

  function openMergeCategoriesModal(sourceCategoryId = null) {
    state.modal = {
      type: 'merge-items',
      mode: 'categories',
      sourceCategoryId,
      targetCategoryId: null,
    };
    state.error = null;
    rerender();
  }

  return {
    render,
    destroy,
    openCategoryModal,
    openDeleteConfirmModal,
  };
}

/**
 * Renders the category create/edit modal dialog.
 */
export function renderCategoryEditorModal({ state, modal, persist, rerender, onBeforeMutation = null }) {
  const isEdit = modal.mode === 'edit';
  const existingCategory = isEdit ? state.categories.find(c => c.id === modal.categoryId) : null;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const closeModal = () => {
    state.modal = null;
    rerender();
  };

  const box = document.createElement('div');
  box.className = 'modal-box category-editor-modal';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');

  const head = document.createElement('div');
  head.className = 'modal-head';

  let titleText = isEdit
    ? `Modifier la catégorie`
    : modal.parentId
      ? `Nouvelle sous-catégorie`
      : `Nouvelle catégorie`;

  const title = document.createElement('h2');
  title.className = 'card-title';
  title.textContent = titleText;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'modal-close';
  closeBtn.textContent = '×';
  closeBtn.onclick = () => {
    state.modal = null;
    rerender();
  };

  head.append(title, closeBtn);
  box.appendChild(head);

  const form = document.createElement('form');
  form.className = 'category-editor-form';
  form.dataset.behaviorForm = 'category-form';

  let currentColor = modal.color || DEFAULT_CATEGORY_COLOR;
  let currentLabel = modal.label || '';
  let currentParentId = modal.parentId || null;

  // Live Badge Preview
  const previewWrap = document.createElement('div');
  previewWrap.className = 'category-preview-container';
  const previewTitle = document.createElement('span');
  previewTitle.className = 'category-preview-title';
  previewTitle.textContent = 'Aperçu de l’étiquette :';
  previewWrap.appendChild(previewTitle);

  const previewBadge = createCategoryBadge(
    { id: 'preview', label: currentLabel || 'Exemple de catégorie', color: currentColor, parentId: currentParentId },
    state.categories,
    { showPath: Boolean(currentParentId) }
  );
  previewWrap.appendChild(previewBadge);
  form.appendChild(previewWrap);

  function updatePreview() {
    previewBadge.replaceWith(
      createCategoryBadge(
        {
          id: 'preview',
          label: nameInput.value.trim() || 'Exemple de catégorie',
          color: currentColor,
          parentId: parentSelect.value || null,
        },
        state.categories,
        { showPath: Boolean(parentSelect.value) }
      )
    );
  }

  // 1. Name Field
  const nameField = document.createElement('div');
  nameField.className = 'field';
  const nameLabel = document.createElement('label');
  nameLabel.textContent = 'Nom de la catégorie *';
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.required = true;
  nameInput.maxLength = 60;
  nameInput.placeholder = 'Ex. Développement, Réunions, Sport…';
  nameInput.value = currentLabel;
  nameInput.dataset.behaviorField = 'name';
  nameInput.addEventListener('input', () => updatePreview());
  nameField.append(nameLabel, nameInput);
  form.appendChild(nameField);

  // 2. Parent Category Field
  const parentField = document.createElement('div');
  parentField.className = 'field';
  const parentLabel = document.createElement('label');
  parentLabel.textContent = 'Catégorie parente';
  const parentSelect = document.createElement('select');
  parentSelect.dataset.behaviorField = 'parent';

  const rootOption = document.createElement('option');
  rootOption.value = '';
  rootOption.textContent = '— Aucune (Catégorie racine) —';
  parentSelect.appendChild(rootOption);

  // Filter candidates to avoid cycles if editing
  const invalidParentIds = new Set();
  if (isEdit && existingCategory) {
    invalidParentIds.add(existingCategory.id);
    getDescendants(state.categories, existingCategory.id).forEach(d => invalidParentIds.add(d.id));
  }

  flattenCategoryTree(state.categories)
    .filter(c => !invalidParentIds.has(c.id))
    .forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = formatCategoryPath(state.categories, c.id);
      if (c.id === currentParentId) opt.selected = true;
      parentSelect.appendChild(opt);
    });

  parentSelect.addEventListener('change', () => updatePreview());
  parentField.append(parentLabel, parentSelect);
  form.appendChild(parentField);

  // 3. Color Picker Palette & Custom HEX
  const colorField = document.createElement('div');
  colorField.className = 'field category-color-selection-field';
  const colorLabel = document.createElement('label');
  colorLabel.textContent = 'Couleur de l’étiquette';

  const paletteWrap = document.createElement('div');
  paletteWrap.className = 'category-palette-picker';

  const swatchGrid = document.createElement('div');
  swatchGrid.className = 'category-palette-grid';

  const customHexWrap = document.createElement('div');
  customHexWrap.className = 'category-custom-color-row';

  const customColorInput = document.createElement('input');
  customColorInput.type = 'color';
  customColorInput.className = 'category-color-input-native';
  customColorInput.value = currentColor;

  const hexInput = document.createElement('input');
  hexInput.type = 'text';
  hexInput.className = 'category-color-hex-input';
  hexInput.value = currentColor.toUpperCase();
  hexInput.maxLength = 7;

  function selectColor(hex) {
    currentColor = hex;
    customColorInput.value = hex;
    hexInput.value = hex.toUpperCase();
    swatchGrid.querySelectorAll('.palette-swatch-button').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.color.toLowerCase() === hex.toLowerCase());
    });
    updatePreview();
  }

  CATEGORY_PALETTE.forEach(item => {
    const swatchBtn = document.createElement('button');
    swatchBtn.type = 'button';
    swatchBtn.className = `palette-swatch-button ${currentColor.toLowerCase() === item.hex.toLowerCase() ? 'is-active' : ''}`;
    swatchBtn.dataset.color = item.hex;
    swatchBtn.style.backgroundColor = item.hex;
    swatchBtn.title = `${item.name} (${item.hex})`;
    swatchBtn.onclick = () => selectColor(item.hex);
    swatchGrid.appendChild(swatchBtn);
  });

  customColorInput.addEventListener('input', (e) => {
    selectColor(e.target.value);
  });

  hexInput.addEventListener('change', (e) => {
    let val = e.target.value.trim();
    if (!val.startsWith('#')) val = '#' + val;
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      selectColor(val);
    }
  });

  const customLabel = document.createElement('span');
  customLabel.className = 'muted text-xs';
  customLabel.textContent = 'Personnalisée :';

  customHexWrap.append(customLabel, customColorInput, hexInput);
  paletteWrap.append(swatchGrid, customHexWrap);
  colorField.append(colorLabel, paletteWrap);
  form.appendChild(colorField);

  // Submit & Cancel Buttons
  const actionsRow = document.createElement('div');
  actionsRow.className = 'action-row modal-actions';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'btn';
  saveBtn.dataset.behaviorTarget = 'category-save';
  saveBtn.textContent = isEdit ? 'Enregistrer les modifications' : 'Créer la catégorie';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn secondary';
  cancelBtn.textContent = 'Annuler';
  cancelBtn.onclick = () => {
    state.modal = null;
    rerender();
  };

  actionsRow.append(saveBtn, cancelBtn);
  form.appendChild(actionsRow);

  form.onsubmit = async (e) => {
    e.preventDefault();
    const labelVal = nameInput.value.trim();
    if (!labelVal) {
      showModalError(box, 'Veuillez saisir un nom de catégorie.');
      return;
    }

    const parentIdVal = parentSelect.value || null;
    const colorVal = currentColor || DEFAULT_CATEGORY_COLOR;

    try {
      onBeforeMutation?.(isEdit ? 'Modification de catégorie' : 'Création de catégorie');
      if (isEdit) {
        state.categories = updateCategory(state.categories, modal.categoryId, {
          label: labelVal,
          color: colorVal,
          parentId: parentIdVal,
        });
        trackEvent('category_renamed');
      } else {
        const id = generateCategoryId(labelVal, state.categories);
        state.categories = addCategory(state.categories, {
          id,
          label: labelVal,
          color: colorVal,
          parentId: parentIdVal,
          builtin: false,
        });
        trackEvent('category_created', categoryCreatedPayload({ depth: parentIdVal ? 1 : 0 }));
      }

      state.modal = null;
      state.error = null;
      await persist();
      getBehaviorTracking()?.tracker.trackFormResult('category-form', 'success', { object: 'category' });
      rerender();
    } catch (err) {
      showModalError(box, err.message || 'Impossible d’enregistrer la catégorie.');
      getBehaviorTracking()?.tracker.trackFormResult('category-form', 'error', { object: 'category', code: 'save-failed' });
    }
  };

  box.appendChild(form);
  overlay.appendChild(box);
  isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
  return overlay;
}

/**
 * Renders the category delete confirmation modal dialog.
 */
export function renderCategoryDeleteConfirmModal({
  state,
  modal,
  persist,
  rerender,
  onBeforeMutation = null,
  onCategoryDeleted = null,
}) {
  const { category, descendants, entryCount, activityCount } = modal;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const closeModal = () => {
    state.modal = null;
    rerender();
  };

  const box = document.createElement('div');
  box.className = 'modal-box category-delete-modal';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');

  const head = document.createElement('div');
  head.className = 'modal-head';

  const title = document.createElement('h2');
  title.className = 'card-title text-danger';
  title.textContent = 'Confirmer la suppression';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'modal-close';
  closeBtn.textContent = '×';
  closeBtn.onclick = () => {
    state.modal = null;
    rerender();
  };

  head.append(title, closeBtn);
  box.appendChild(head);

  const content = document.createElement('div');
  content.className = 'category-delete-content';

  const desc = document.createElement('p');
  desc.textContent = `Êtes-vous sûr de vouloir supprimer la catégorie suivante ?`;
  content.appendChild(desc);

  const badgeWrap = document.createElement('div');
  badgeWrap.className = 'category-delete-badge-wrap';
  badgeWrap.appendChild(createCategoryBadge(category, state.categories, { showPath: true, size: 'large' }));
  content.appendChild(badgeWrap);

  const impactList = document.createElement('div');
  impactList.className = 'category-delete-impact-list';

  if (descendants.length > 0) {
    const subNotice = document.createElement('div');
    subNotice.className = 'impact-item impact-warning';
    const strong = document.createElement('strong');
    strong.textContent = `${descendants.length} sous-catégorie${descendants.length > 1 ? 's' : ''}`;
    subNotice.append(
      document.createTextNode('⚠️ '),
      strong,
      document.createTextNode(` seront également supprimées en cascade (${descendants.map(d => d.label).join(', ')}).`),
    );
    impactList.appendChild(subNotice);
  }

  if (entryCount > 0) {
    const entryNotice = document.createElement('div');
    entryNotice.className = 'impact-item';
    const strong = document.createElement('strong');
    strong.textContent = `${entryCount} entrée${entryCount > 1 ? 's' : ''} de temps`;
    entryNotice.append(
      document.createTextNode('⏱️ '),
      strong,
      document.createTextNode(` associée${entryCount > 1 ? 's' : ''} deviendront non catégorisées (vos données temporelles restent conservées).`),
    );
    impactList.appendChild(entryNotice);
  }

  if (activityCount > 0) {
    const actNotice = document.createElement('div');
    actNotice.className = 'impact-item';
    const strong = document.createElement('strong');
    strong.textContent = `${activityCount} activité${activityCount > 1 ? 's' : ''} enregistrée${activityCount > 1 ? 's' : ''}`;
    actNotice.append(
      document.createTextNode('📋 '),
      strong,
      document.createTextNode(` seront dissociée${activityCount > 1 ? 's' : ''}.`),
    );
    impactList.appendChild(actNotice);
  }

  content.appendChild(impactList);

  const actions = document.createElement('div');
  actions.className = 'action-row modal-actions';

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'btn danger';
  confirmBtn.dataset.behaviorTarget = 'category-delete-confirm';
  confirmBtn.textContent = 'Supprimer définitivement';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn secondary';
  cancelBtn.textContent = 'Annuler';
  cancelBtn.onclick = () => {
    state.modal = null;
    rerender();
  };

  confirmBtn.onclick = async () => {
    onBeforeMutation?.(`Suppression de catégorie « ${category.label} »`);
    const allIdsToDelete = new Set([category.id, ...descendants.map(d => d.id)]);
    const reassignedEntryCategoryIds = {};
    const reassignedActivityCategoryIds = {};

    state.entries = state.entries.map((e) => {
      if (!allIdsToDelete.has(e.categoryId)) return e;
      reassignedEntryCategoryIds[e.id] = e.categoryId;
      return { ...e, categoryId: null };
    });
    state.activities = state.activities.map((a) => {
      if (!allIdsToDelete.has(a.categoryId)) return a;
      reassignedActivityCategoryIds[a.id] = a.categoryId;
      return { ...a, categoryId: null };
    });
    state.categories = deleteCategory(state.categories, category.id, { cascade: true });

    if (state.activeTimer && allIdsToDelete.has(state.activeTimer.categoryId)) {
      state.activeTimer = { ...state.activeTimer, categoryId: null };
    }

    state.modal = null;
    await onCategoryDeleted?.({
      category,
      descendants,
      reassignedEntryCategoryIds,
      reassignedActivityCategoryIds,
    });
    await persist();
    trackEvent('category_deleted', categoryDeletedPayload({ cascade: true, descendantCount: descendants.length }));
    rerender();
  };

  actions.append(confirmBtn, cancelBtn);
  box.append(content, actions);
  overlay.appendChild(box);
  isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
  return overlay;
}

function showModalError(parent, message) {
  const old = parent.querySelector('.modal-error-box');
  old?.remove();
  const errorBox = document.createElement('div');
  errorBox.className = 'error modal-error-box';
  errorBox.textContent = message;
  const form = parent.querySelector('form') || parent;
  form.prepend(errorBox);
}

function generateCategoryId(text, categories) {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'category';

  let id = base;
  let counter = 2;
  while (categories.some(c => c.id === id)) {
    id = `${base}-${counter++}`;
  }
  return id;
}
