/// <reference types="chrome"/>

import {
  DEFAULT_FOCUS_FLASH_DURATION_SECONDS,
  normalizeFocusFlashDuration,
  isValidFocusFlashDuration
} from "./focus-flash.mjs";

const DEFAULT_SETTINGS = Object.freeze({
  showGroupCustomization: true,
  confirmUngroup: true,
  displayRecommendedCommands: true,
  focusFlashEnabled: true,
  focusFlashDurationSeconds: DEFAULT_FOCUS_FLASH_DURATION_SECONDS
});

export async function getSettings() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  return {
    showGroupCustomization:
      typeof stored.showGroupCustomization === "boolean"
        ? stored.showGroupCustomization
        : DEFAULT_SETTINGS.showGroupCustomization,
    confirmUngroup:
      typeof stored.confirmUngroup === "boolean"
        ? stored.confirmUngroup
        : DEFAULT_SETTINGS.confirmUngroup,
    displayRecommendedCommands:
      typeof stored.displayRecommendedCommands === "boolean"
        ? stored.displayRecommendedCommands
        : DEFAULT_SETTINGS.displayRecommendedCommands,
    focusFlashEnabled:
      typeof stored.focusFlashEnabled === "boolean"
        ? stored.focusFlashEnabled
        : DEFAULT_SETTINGS.focusFlashEnabled,
    focusFlashDurationSeconds: normalizeFocusFlashDuration(
      stored.focusFlashDurationSeconds
    )
  };
}

export async function updateSetting(name, value) {
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, name)) {
    throw new TypeError(`Unknown Better Hotkeys setting: ${name}`);
  }
  if (typeof value !== typeof DEFAULT_SETTINGS[name]) {
    throw new TypeError(
      `Better Hotkeys setting ${name} must be a ${typeof DEFAULT_SETTINGS[name]}.`
    );
  }
  if (
    name === "focusFlashDurationSeconds" &&
    !isValidFocusFlashDuration(value)
  ) {
    throw new RangeError(
      "The focus flash duration must be from 0 to 1 second in 0.1-second steps."
    );
  }

  await chrome.storage.local.set({ [name]: value });
}
