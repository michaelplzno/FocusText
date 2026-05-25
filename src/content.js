const GLOBAL_ENABLED_KEY = "globalEnabled";
const DISABLED_SITES_KEY = "disabledSites";
const EMPHASIS_STRENGTH_KEY = "emphasisStrength";
const FOCUSTEXT_WORD_CLASS = "focustext-word";
const FOCUSTEXT_LEAD_CLASS = "focustext-lead";
const FOCUSTEXT_PROCESSED_ATTR = "data-focustext-processed";
const DEFAULT_SETTINGS = {
  [GLOBAL_ENABLED_KEY]: true,
  [DISABLED_SITES_KEY]: {},
  [EMPHASIS_STRENGTH_KEY]: 3
};

const SKIPPED_TAGS = new Set([
  "AREA",
  "BASE",
  "BR",
  "CANVAS",
  "CODE",
  "HEAD",
  "IFRAME",
  "IMG",
  "INPUT",
  "KBD",
  "MATH",
  "NOSCRIPT",
  "OBJECT",
  "OPTION",
  "PRE",
  "SCRIPT",
  "SELECT",
  "STYLE",
  "SVG",
  "TEXTAREA",
  "VAR"
]);

let settings = { ...DEFAULT_SETTINGS };
let observer;
let applying = false;

init();

async function init() {
  settings = await loadSettings();

  if (isEnabledForCurrentSite()) {
    applyFocusText(document.body);
  }

  observeDocument();
  listenForSettingChanges();
}

function loadSettings() {
  return new Promise((resolve) => {
    if (!chrome?.storage?.sync) {
      resolve({ ...DEFAULT_SETTINGS });
      return;
    }

    chrome.storage.sync.get(DEFAULT_SETTINGS, (values) => {
      resolve(normalizeSettings(values));
    });
  });
}

function listenForSettingChanges() {
  chrome?.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== "sync") {
      return;
    }

    const oldEnabled = isEnabledForCurrentSite();
    const oldStrength = settings[EMPHASIS_STRENGTH_KEY];

    settings = normalizeSettings({
      ...settings,
      ...Object.fromEntries(
        Object.entries(changes).map(([key, change]) => [key, change.newValue])
      )
    });

    const newEnabled = isEnabledForCurrentSite();
    const newStrength = settings[EMPHASIS_STRENGTH_KEY];

    if (newEnabled && (!oldEnabled || oldStrength !== newStrength)) {
      removeFocusText(document.body);
      applyFocusText(document.body);
    } else if (!newEnabled && oldEnabled) {
      removeFocusText(document.body);
    }
  });
}

function observeDocument() {
  observer = new MutationObserver((mutations) => {
    if (!isEnabledForCurrentSite() || applying) {
      return;
    }

    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          processTextNode(node);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          applyFocusText(node);
        }
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
}

function applyFocusText(root) {
  if (!root) {
    return;
  }

  applying = true;

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(textNode) {
        if (shouldSkipTextNode(textNode)) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  for (const textNode of textNodes) {
    processTextNode(textNode);
  }

  applying = false;
}

function processTextNode(textNode) {
  if (shouldSkipTextNode(textNode)) {
    return;
  }

  const fragment = createFocusedFragment(textNode.textContent);
  if (!fragment) {
    return;
  }

  textNode.replaceWith(fragment);
}

function createFocusedFragment(text) {
  if (!/\p{L}/u.test(text)) {
    return null;
  }

  const fragment = document.createDocumentFragment();
  const tokenPattern = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;
  let cursor = 0;
  let changed = false;

  for (const match of text.matchAll(tokenPattern)) {
    const word = match[0];
    const index = match.index ?? 0;

    if (index > cursor) {
      fragment.append(document.createTextNode(text.slice(cursor, index)));
    }

    fragment.append(createFocusedWord(word));
    cursor = index + word.length;
    changed = true;
  }

  if (!changed) {
    return null;
  }

  if (cursor < text.length) {
    fragment.append(document.createTextNode(text.slice(cursor)));
  }

  return fragment;
}

function createFocusedWord(word) {
  const leadLength = getLeadLength(word);
  const wrapper = document.createElement("span");
  const lead = document.createElement("span");

  wrapper.className = FOCUSTEXT_WORD_CLASS;
  wrapper.setAttribute(FOCUSTEXT_PROCESSED_ATTR, "true");

  lead.className = FOCUSTEXT_LEAD_CLASS;
  lead.textContent = word.slice(0, leadLength);

  wrapper.append(lead, document.createTextNode(word.slice(leadLength)));
  return wrapper;
}

function getLeadLength(word) {
  const letters = Array.from(word);
  const strength = settings[EMPHASIS_STRENGTH_KEY];

  if (letters.length <= 2) {
    return word.length;
  }

  if (letters.length === 3) {
    return letters[0].length;
  }

  if (letters.length === 4) {
    return letters.slice(0, 2).join("").length;
  }

  const baseline = letters.length === 5 ? 2 : 3;
  const emphasizedLetters = Math.max(1, Math.min(letters.length - 1, baseline + strength - 3));

  return letters.slice(0, emphasizedLetters).join("").length;
}

function shouldSkipTextNode(textNode) {
  if (!textNode.textContent?.trim()) {
    return true;
  }

  const parent = textNode.parentElement;
  if (!parent) {
    return true;
  }

  return shouldSkipElement(parent);
}

function shouldSkipElement(element) {
  if (SKIPPED_TAGS.has(element.tagName)) {
    return true;
  }

  if (element.closest(`.${FOCUSTEXT_WORD_CLASS}, [contenteditable="true"]`)) {
    return true;
  }

  if (element.isContentEditable) {
    return true;
  }

  return false;
}

function removeFocusText(root) {
  applying = true;

  for (const wrapper of root.querySelectorAll(`.${FOCUSTEXT_WORD_CLASS}`)) {
    wrapper.replaceWith(document.createTextNode(wrapper.textContent));
  }

  root.normalize();
  applying = false;
}

function isEnabledForCurrentSite() {
  const disabledSites = settings[DISABLED_SITES_KEY] ?? {};
  return Boolean(settings[GLOBAL_ENABLED_KEY]) && !disabledSites[getSiteKey(location.href)];
}

function getSiteKey(url) {
  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol === "file:") {
      return "file://";
    }

    return parsedUrl.hostname;
  } catch {
    return location.hostname;
  }
}

function normalizeSettings(values) {
  return {
    [GLOBAL_ENABLED_KEY]: values[GLOBAL_ENABLED_KEY] !== false,
    [DISABLED_SITES_KEY]: values[DISABLED_SITES_KEY] && typeof values[DISABLED_SITES_KEY] === "object"
      ? values[DISABLED_SITES_KEY]
      : {},
    [EMPHASIS_STRENGTH_KEY]: clampStrength(values[EMPHASIS_STRENGTH_KEY])
  };
}

function clampStrength(value) {
  const strength = Number(value);

  if (!Number.isFinite(strength)) {
    return DEFAULT_SETTINGS[EMPHASIS_STRENGTH_KEY];
  }

  return Math.min(5, Math.max(1, Math.round(strength)));
}
