const DEFAULT_SETTINGS = {
  globalEnabled: true,
  disabledSites: {},
  emphasisStrength: 3
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (values) => {
    chrome.storage.sync.set({
      ...DEFAULT_SETTINGS,
      ...values
    });
  });
});
