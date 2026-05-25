const GLOBAL_ENABLED_KEY = "globalEnabled";
const DISABLED_SITES_KEY = "disabledSites";
const EMPHASIS_STRENGTH_KEY = "emphasisStrength";
const DEFAULT_SETTINGS = {
  [GLOBAL_ENABLED_KEY]: true,
  [DISABLED_SITES_KEY]: {},
  [EMPHASIS_STRENGTH_KEY]: 3
};

const globalEnabledInput = document.querySelector("#global-enabled");
const siteEnabledInput = document.querySelector("#site-enabled");
const strengthInput = document.querySelector("#emphasis-strength");
const strengthValue = document.querySelector("#strength-value");
const siteLabel = document.querySelector("#site-label");

let activeSiteKey = "";
let settings = { ...DEFAULT_SETTINGS };

init();

async function init() {
  const tab = await getActiveTab();
  activeSiteKey = getSiteKey(tab?.url ?? "");
  siteLabel.textContent = activeSiteKey || "Current site";

  settings = await loadSettings();
  render();
  bindEvents();
}

function bindEvents() {
  globalEnabledInput.addEventListener("change", () => {
    saveSettings({
      [GLOBAL_ENABLED_KEY]: globalEnabledInput.checked
    });
  });

  siteEnabledInput.addEventListener("change", () => {
    const disabledSites = {
      ...settings[DISABLED_SITES_KEY],
      [activeSiteKey]: !siteEnabledInput.checked
    };

    if (siteEnabledInput.checked) {
      delete disabledSites[activeSiteKey];
    }

    saveSettings({
      [DISABLED_SITES_KEY]: disabledSites
    });
  });

  strengthInput.addEventListener("input", () => {
    strengthValue.textContent = strengthInput.value;
  });

  strengthInput.addEventListener("change", () => {
    saveSettings({
      [EMPHASIS_STRENGTH_KEY]: clampStrength(strengthInput.value)
    });
  });
}

function render() {
  const disabledSites = settings[DISABLED_SITES_KEY];
  const currentSiteSupported = Boolean(activeSiteKey);

  globalEnabledInput.checked = settings[GLOBAL_ENABLED_KEY];
  siteEnabledInput.checked = currentSiteSupported && !disabledSites[activeSiteKey];
  siteEnabledInput.disabled = !currentSiteSupported;
  strengthInput.value = settings[EMPHASIS_STRENGTH_KEY];
  strengthValue.textContent = settings[EMPHASIS_STRENGTH_KEY];
}

function getActiveTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      resolve(tab);
    });
  });
}

function loadSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (values) => {
      resolve(normalizeSettings(values));
    });
  });
}

function saveSettings(nextSettings) {
  settings = normalizeSettings({
    ...settings,
    ...nextSettings
  });

  chrome.storage.sync.set(nextSettings, render);
}

function getSiteKey(url) {
  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol === "file:") {
      return "file://";
    }

    if (!/^https?:$/.test(parsedUrl.protocol)) {
      return "";
    }

    return parsedUrl.hostname;
  } catch {
    return "";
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
