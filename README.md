# FocusText

FocusText is a Microsoft Edge / Chromium browser extension that improves readability by emphasizing the beginning portion of words on normal webpages.

Example:

```text
Blokaroka generates little bricks on the screen.
```

becomes visually similar to:

**Blo**karoka **gen**erates **lit**tle **bri**cks **on** **the** **scr**een.

with each word's first letters rendered in bold by modifying normal DOM text nodes.

## How it works

- A Manifest V3 content script walks normal webpage text nodes.
- Words are replaced with inline spans where the beginning segment uses bold font weight.
- Script, style, code, form controls, SVG, canvas, iframe, and editable regions are skipped.
- Newly added page content is handled with a `MutationObserver`.
- The popup can enable or disable the effect globally or for the current site.
- The emphasis slider controls how many starting letters are bolded.
- Disabling the effect reverts processed text back to plain text nodes.

The extension does not screenshot pages, use OCR, or draw a Windows-level overlay.

## Load locally

1. Open Microsoft Edge or another Chromium browser.
2. Go to `edge://extensions` or `chrome://extensions`.
3. Enable developer mode.
4. Choose "Load unpacked".
5. Select this folder.

## Package for Edge Add-ons

Microsoft Edge Add-ons accepts extension packages as `.zip` files. The archive should contain `manifest.json` at the root along with the `src/` and `icons/` folders.

Before uploading:

1. Test the unpacked extension locally.
2. Confirm `manifest.json` has the intended name, description, version, permissions, and icon paths.
3. Create a zip package from the extension files, excluding `.git`, `dist/`, and local-only files.
4. Upload the `.zip` in Partner Center when creating a new Microsoft Edge extension submission.

## Project status

This repo is intentionally small and dependency-free while the core behavior is being shaped.

## TODO

- Add a word-emphasis dictionary so specific words can use custom emphasis lengths.
- Add automated tests for word splitting, skip rules, settings changes, and text reversion.
- Prepare store listing assets, screenshots, privacy notes, and a release checklist.

## File structure

```text
manifest.json
src/
  background.js
  content.js
  popup.html
  popup.js
  popup.css
  styles.css
icons/
  icon16.png
  icon32.png
  icon48.png
  icon128.png
README.md
```

## License

MIT
