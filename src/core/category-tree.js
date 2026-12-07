/**
 * Hierarchical category domain model.
 *
 * A category is a node. `parentId: null` means root. Any node can have
 * children, so the depth is unlimited: category -> subcategory -> ...
 */

export function createCategory({ id, label, color = null, parentId = null, builtin = false }) {
  if (!id || !label) throw new Error('Une catégorie doit avoir un identifiant et un nom.');
  return { id, label: label.trim(), color, parentId, builtin };
}

export function migrateCategoryTree(customCategories = [], subCategories = []) {
  const nodes = [];
  const ids = new Set();

  for (const category of customCategories) {
    if (!category?.id || !category?.label || ids.has(category.id)) continue;
    nodes.push(createCategory({
      id: category.id,
      label: category.label,
      color: category.color ?? null,
      parentId: category.parentId ?? null,
      builtin: Boolean(category.builtin),
    }));
    ids.add(category.id);
  }

  for (const legacy of subCategories) {
    if (!legacy?.id || !legacy?.label) continue;
    const parentId = legacy.parentId ?? legacy.catId ?? null;
    if (parentId && !ids.has(parentId)) continue;

    // Legacy exports can contain the same id at different levels (e.g.
    // root `code` and `informatique -> code`). Category ids are globally
    // unique in the canonical tree, so make a deterministic id for a
    // colliding child while retaining the original id when there is no clash.
    let id = legacy.id;
    if (ids.has(id)) {
      id = `${parentId || 'root'}::${legacy.id}`;
      let suffix = 2;
      while (ids.has(id)) id = `${parentId || 'root'}::${legacy.id}-${suffix++}`;
    }

    nodes.push(createCategory({
      id,
      label: legacy.label,
      color: legacy.color ?? null,
      parentId,
      builtin: false,
    }));
    ids.add(id);
  }

  const knownIds = new Set(nodes.map(node => node.id));
  return nodes.map(node => ({
    ...node,
    parentId: node.parentId && knownIds.has(node.parentId) ? node.parentId : null,
  }));
}

export function compareFrenchLabels(a, b) {
  return String(a || '').localeCompare(String(b || ''), 'fr', { sensitivity: 'base' });
}

export function getChildren(nodes, parentId = null) {
  if (!Array.isArray(nodes)) return [];
  return nodes
    .filter(node => node && (node.parentId ?? null) === parentId)
    .sort((a, b) => compareFrenchLabels(a.label, b.label));
}

export function getRoots(nodes) {
  return getChildren(nodes, null);
}

export function flattenCategoryTree(nodes) {
  if (!Array.isArray(nodes) || !nodes.length) return [];
  const safe = nodes.filter(node => node?.id);
  const ids = new Set(safe.map(node => node.id));
  const byParent = new Map();
  for (const node of safe) {
    const pId = node.parentId && node.parentId !== node.id && ids.has(node.parentId) ? node.parentId : null;
    if (!byParent.has(pId)) byParent.set(pId, []);
    byParent.get(pId).push(node);
  }
  for (const siblings of byParent.values()) {
    siblings.sort((a, b) => compareFrenchLabels(a.label, b.label));
  }
  const result = [];
  const visited = new Set();
  const visit = (parentId) => {
    for (const node of byParent.get(parentId) || []) {
      if (visited.has(node.id)) continue;
      visited.add(node.id);
      result.push(node);
      visit(node.id);
    }
  };
  visit(null);
  if (result.length < safe.length) {
    const remaining = safe
      .filter(node => !visited.has(node.id))
      .sort((a, b) => compareFrenchLabels(a.label, b.label));
    result.push(...remaining);
  }
  return result;
}

export function getAncestors(nodes, nodeId) {
  if (!Array.isArray(nodes) || !nodeId) return [];
  const byId = new Map(nodes.filter(n => n?.id).map(node => [node.id, node]));
  const result = [];
  const visited = new Set([nodeId]);
  let current = byId.get(nodeId);
  while (current?.parentId && !visited.has(current.parentId)) {
    visited.add(current.parentId);
    current = byId.get(current.parentId);
    if (!current) break;
    result.unshift(current);
  }
  return result;
}

export function getDescendants(nodes, nodeId) {
  if (!Array.isArray(nodes) || !nodeId) return [];
  const result = [];
  const queue = [nodeId];
  const visited = new Set([nodeId]);
  const childrenByParent = new Map();
  for (const node of nodes) {
    if (!node?.id) continue;
    const key = node.parentId ?? null;
    if (!childrenByParent.has(key)) childrenByParent.set(key, []);
    childrenByParent.get(key).push(node);
  }
  let head = 0;
  while (head < queue.length) {
    const parentId = queue[head++];
    for (const child of childrenByParent.get(parentId) ?? []) {
      if (!child?.id || visited.has(child.id)) continue;
      visited.add(child.id);
      result.push(child);
      queue.push(child.id);
    }
  }
  return result;
}

export function wouldCreateCycle(nodes, nodeId, newParentId) {
  if (!newParentId || !nodeId || nodeId === newParentId) return true;
  if (!Array.isArray(nodes)) return false;
  if (getDescendants(nodes, nodeId).some(node => node.id === newParentId)) {
    return true;
  }
  // Walk ancestors of newParentId safely to catch any pre-existing cycle
  const byId = new Map(nodes.filter(n => n?.id).map(n => [n.id, n]));
  const visited = new Set([nodeId]);
  let cursorId = newParentId;
  let steps = 0;
  while (cursorId && steps <= nodes.length) {
    if (visited.has(cursorId)) return true;
    visited.add(cursorId);
    cursorId = byId.get(cursorId)?.parentId ?? null;
    steps += 1;
  }
  return false;
}

export function getCategoryPath(nodes, nodeId) {
  if (!Array.isArray(nodes) || !nodeId) return [];
  return [...getAncestors(nodes, nodeId), ...nodes.filter(node => node?.id === nodeId)];
}

export function formatCategoryPath(nodes, nodeId, separator = ' > ') {
  return getCategoryPath(nodes, nodeId).map(node => node.label).join(separator);
}

export function validateCategoryTree(nodes) {
  if (!Array.isArray(nodes)) return false;
  const byId = new Map();
  for (const node of nodes) {
    if (!node || typeof node !== 'object') return false;
    if (typeof node.id !== 'string' || !node.id.trim()) return false;
    if (typeof node.label !== 'string' || !node.label.trim()) return false;
    if (node.parentId !== null && node.parentId !== undefined && typeof node.parentId !== 'string') {
      return false;
    }
    if (byId.has(node.id)) return false;
    byId.set(node.id, node);
  }

  for (const node of nodes) {
    const parentId = node.parentId ?? null;
    if (parentId !== null) {
      if (parentId === node.id || !byId.has(parentId)) return false;
    }
  }

  // O(N) iterative 3-state cycle detection (0 = unvisited, 1 = visiting, 2 = verified acyclic)
  const state = new Map();
  for (const node of nodes) {
    if (state.get(node.id) === 2) continue;
    const path = [];
    let current = node;
    while (current) {
      const s = state.get(current.id) || 0;
      if (s === 1) return false;
      if (s === 2) break;
      state.set(current.id, 1);
      path.push(current.id);
      const pid = current.parentId ?? null;
      current = pid ? byId.get(pid) : null;
    }
    for (const id of path) {
      state.set(id, 2);
    }
  }
  return true;
}
