/**
 * Viewport & Virtual Keyboard Coordination — Pure calculations + DOM/VisualViewport manager.
 * Prevents floating select/suggestion dropdowns and fixed bottom bars from covering the virtual
 * keyboard or obscuring active form controls when clicking/focusing inputs on mobile or desktop.
 */

const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'file',
  'color',
  'range',
  'hidden',
]);

export function isEditableFieldElement(el) {
  if (!el || typeof el.tagName !== 'string') return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName.toUpperCase();
  if (tag === 'TEXTAREA') return !el.readOnly && !el.disabled;
  if (tag === 'INPUT') {
    const type = String(el.type || 'text').toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(type) && !el.readOnly && !el.disabled;
  }
  return false;
}

export function isFormInteractiveElement(el) {
  if (!el || typeof el.tagName !== 'string') return false;
  if (isEditableFieldElement(el)) return true;
  return el.tagName.toUpperCase() === 'SELECT' && !el.disabled;
}

export function isCoarsePointerDevice(root = null) {
  if (root?.dataset?.deviceType === 'mobile') return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(pointer: coarse)').matches) return true;
    } catch {
      // ignore unsupported matchMedia
    }
  }
  return false;
}

export function computeViewportKeyboardMetrics({
  innerHeight = typeof window !== 'undefined' ? window.innerHeight : 0,
  visualViewport = typeof window !== 'undefined' ? window.visualViewport : null,
} = {}) {
  const safeInnerHeight = Number.isFinite(Number(innerHeight)) ? Math.max(0, Number(innerHeight)) : 0;
  const vvHeight = visualViewport && Number.isFinite(Number(visualViewport.height))
    ? Math.max(0, Number(visualViewport.height))
    : safeInnerHeight;
  const vvOffsetTop = visualViewport && Number.isFinite(Number(visualViewport.offsetTop))
    ? Math.max(0, Number(visualViewport.offsetTop))
    : 0;
  const keyboardInsetBottom = safeInnerHeight > 0 && vvHeight > 0
    ? Math.max(0, Math.round(safeInnerHeight - vvHeight - vvOffsetTop))
    : 0;

  return {
    viewportHeight: Math.round(vvHeight),
    offsetTop: Math.round(vvOffsetTop),
    keyboardInsetBottom,
    viewportKeyboardDetected: keyboardInsetBottom >= 100,
  };
}

/**
 * Computes and applies optimal placement (below vs flipped above) and max-height
 * for a floating suggestion/select dropdown so it never extends behind the virtual keyboard
 * or outside the visible viewport.
 */
export function positionFloatingDropdown(
  anchorEl,
  dropdownEl,
  {
    preferredMaxHeight = 240,
    minBelowForDown = 140,
    margin = 8,
    visualViewport = typeof window !== 'undefined' ? window.visualViewport : null,
    innerHeight = typeof window !== 'undefined' ? window.innerHeight : 0,
  } = {}
) {
  if (!anchorEl || !dropdownEl) {
    return { dropUp: false, spaceAbove: preferredMaxHeight, spaceBelow: preferredMaxHeight, maxHeight: preferredMaxHeight };
  }

  const metrics = computeViewportKeyboardMetrics({ innerHeight, visualViewport });
  const vvTop = metrics.offsetTop;
  const vvBottom = vvTop + metrics.viewportHeight;
  const rect = typeof anchorEl.getBoundingClientRect === 'function'
    ? anchorEl.getBoundingClientRect()
    : { top: 0, bottom: 0, height: 0 };

  // In non-layout environments (e.g. JSDOM default 0-rects), keep sensible default below-placement
  const hasMeasuredLayout = metrics.viewportHeight > 0 && (rect.height > 0 || rect.bottom > 0 || rect.top > 0);
  if (!hasMeasuredLayout) {
    dropdownEl.classList.remove('is-drop-up');
    dropdownEl.style.maxHeight = `${preferredMaxHeight}px`;
    return {
      dropUp: false,
      spaceAbove: preferredMaxHeight,
      spaceBelow: preferredMaxHeight,
      maxHeight: preferredMaxHeight,
    };
  }

  const spaceBelow = Math.max(0, Math.floor(vvBottom - rect.bottom - margin));
  const spaceAbove = Math.max(0, Math.floor(rect.top - vvTop - margin));
  const dropUp = spaceBelow < minBelowForDown && spaceAbove > spaceBelow;
  const available = dropUp ? spaceAbove : spaceBelow;
  const maxHeight = Math.max(96, Math.min(preferredMaxHeight, available || preferredMaxHeight));

  dropdownEl.classList.toggle('is-drop-up', dropUp);
  dropdownEl.style.maxHeight = `${maxHeight}px`;

  return {
    dropUp,
    spaceAbove,
    spaceBelow,
    maxHeight,
  };
}

/**
 * Prevents browsers/WebViews from popping up a native `<datalist>` overlay on inputs
 * that already render custom in-page suggestion chips/results. Keeps any companion
 * `<datalist>` element populated in the DOM without triggering the overlapping OS control.
 */
export function disableNativeDatalistPopup(inputEl) {
  if (!inputEl) return;
  inputEl.removeAttribute('list');
  inputEl.setAttribute('autocomplete', 'off');
  inputEl.setAttribute('autocorrect', 'off');
  inputEl.setAttribute('autocapitalize', 'none');
  inputEl.setAttribute('spellcheck', 'false');
}

export function installViewportKeyboardManager({ root } = {}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { sync: () => {}, destroy: () => {} };
  }

  const docEl = document.documentElement;
  let blurTimer = null;
  let scrollFrame = null;
  let lastKeyboardOpen = false;

  const ensureActiveFieldVisible = (targetEl) => {
    if (!targetEl || !isFormInteractiveElement(targetEl)) return;
    const rect = typeof targetEl.getBoundingClientRect === 'function'
      ? targetEl.getBoundingClientRect()
      : null;
    if (!rect || (rect.width === 0 && rect.height === 0)) return;
    const { offsetTop, viewportHeight } = computeViewportKeyboardMetrics();
    if (viewportHeight <= 0) return;
    const safeTop = offsetTop + 12;
    const safeBottom = offsetTop + viewportHeight - 16;
    if (rect.bottom > safeBottom || rect.top < safeTop) {
      targetEl.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  };

  const repositionOpenDropdowns = () => {
    const scope = root || document;
    scope.querySelectorAll('.cat-tree-search-suggestions:not([hidden])').forEach((dropdownEl) => {
      const anchorEl = dropdownEl.parentElement;
      if (anchorEl) positionFloatingDropdown(anchorEl, dropdownEl);
    });
  };

  const sync = () => {
    const activeEl = document.activeElement;
    const editableFocused = isEditableFieldElement(activeEl);
    const metrics = computeViewportKeyboardMetrics();
    const open = metrics.viewportKeyboardDetected || (editableFocused && isCoarsePointerDevice(root));

    if (metrics.viewportHeight > 0) {
      docEl.style.setProperty('--visual-viewport-height', `${metrics.viewportHeight}px`);
    } else {
      docEl.style.removeProperty('--visual-viewport-height');
    }
    docEl.style.setProperty('--keyboard-inset-bottom', `${metrics.keyboardInsetBottom}px`);
    docEl.classList.toggle('is-keyboard-open', open);
    if (root) {
      root.classList.toggle('is-keyboard-open', open);
    }

    repositionOpenDropdowns();

    if (open && !lastKeyboardOpen && isFormInteractiveElement(activeEl)) {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(() => ensureActiveFieldVisible(activeEl));
    }
    lastKeyboardOpen = open;
  };

  const handleFocusIn = (ev) => {
    if (blurTimer) {
      clearTimeout(blurTimer);
      blurTimer = null;
    }
    const target = ev.target;
    const scope = root || document;
    scope.querySelectorAll('.cat-tree-search-suggestions:not([hidden])').forEach((dropdownEl) => {
      if (!dropdownEl.parentElement?.contains(target)) {
        dropdownEl.hidden = true;
      }
    });
    sync();
    if (isFormInteractiveElement(target)) {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(() => ensureActiveFieldVisible(target));
    }
  };

  const handleFocusOut = () => {
    if (blurTimer) clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
      blurTimer = null;
      sync();
    }, 80);
  };

  const listenTarget = root || document;
  listenTarget.addEventListener('focusin', handleFocusIn);
  listenTarget.addEventListener('focusout', handleFocusOut);
  window.addEventListener('resize', sync, { passive: true });
  window.visualViewport?.addEventListener('resize', sync, { passive: true });
  window.visualViewport?.addEventListener('scroll', sync, { passive: true });

  sync();

  return {
    sync,
    destroy: () => {
      if (blurTimer) clearTimeout(blurTimer);
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      listenTarget.removeEventListener('focusin', handleFocusIn);
      listenTarget.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
      docEl.classList.remove('is-keyboard-open');
      docEl.style.removeProperty('--visual-viewport-height');
      docEl.style.removeProperty('--keyboard-inset-bottom');
      root?.classList.remove('is-keyboard-open');
    },
  };
}
