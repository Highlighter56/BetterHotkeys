/// <reference types="chrome"/>

import { getSettings, updateSetting } from "../scripts/settings-store.js";

// Internal Command Name		Recomended Keybind
const recommendedShortcuts = {
  "00_display-popup": 			    "Alt+Shift+M",
  "01_focus-chrome": 			    "(Scope: Global) | Alt+Shift+C",
  "02_duplicate-tab": 			    "Alt+Shift+D",
  "03_new-window": 				    "Alt+N",
  "04_toggle-pin": 				    "Alt+Shift+X",
  "05_toggle-split-view":       	"Alt+Shift+N",
  "06_group-tabs": 				    "Alt+Shift+G",
  "07_toggle-group-collapse": 		"Alt+Shift+U",
  "08_cycle-next": 				    "Alt+Period",
  "09_cycle-previous": 			  	"Alt+Comma",
  "10_highlight-right": 		  	"Alt+Shift+Period",
  "11_highlight-left": 			  	"Alt+Shift+Comma",
  "12_move-next": 				    "Alt+Shift+L",
  "13_move-previous": 			  	"Alt+Shift+K",
  "14_move-window-next": 		  	"Ctrl+Shift+L",
  "15_move-window-previous": 		"Ctrl+Shift+K"
};

const manifestCommands = chrome.runtime.getManifest().commands || {};
const commands = Object.entries(manifestCommands)
  .filter(([name]) => name !== "_execute_action")
  .sort(([leftName], [rightName]) => (
    Number(leftName.split("_", 1)[0]) - Number(rightName.split("_", 1)[0])
  ))
  .map(([name, command]) => {
    return [
      name,
      command.description,
      recommendedShortcuts[name] || ""
    ];
  });

const list = document.querySelector("#commands");
const settingsStatus = document.querySelector("#settings-status");
const commandElements = new Map();
const recommendedElements = new Map();

for (const [name, label, suggested] of commands) {
  const item = document.createElement("li");

  const labelElement = document.createElement("span");
  labelElement.className = "command-label";
  labelElement.textContent = label;

  const shortcutElement = document.createElement("kbd");
  shortcutElement.textContent = "Loading...";

  const suggestedElement = document.createElement("span");
  suggestedElement.className = "command-suggested";
  suggestedElement.textContent = suggested || "";

  item.append(labelElement, shortcutElement, suggestedElement);
  list.append(item);
  commandElements.set(name, shortcutElement);
  recommendedElements.set(name, suggestedElement);
}

async function renderCurrentShortcuts() {
  const assignments = await chrome.commands.getAll();
  for (const element of commandElements.values()) {
    element.textContent = "Unassigned";
  }

  for (const assignment of assignments) {
    const element = commandElements.get(assignment.name);
    if (element) {
      element.textContent = assignment.shortcut || "Unassigned";
    }
  }
}

renderCurrentShortcuts().catch((error) => {
  for (const element of commandElements.values()) {
    element.textContent = "Unavailable";
  }
  settingsStatus.textContent =
    "Unable to load current shortcut assignments from Chrome.";
  console.error("Unable to read Chrome shortcut assignments.", error);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (
    message?.type !== "better-hotkeys.toggle-action-popup" ||
    !chrome.extension.getViews({ type: "popup" }).includes(window)
  ) {
    return false;
  }

  sendResponse({ closed: true });
  window.close();
  return false;
});

const configureButton = document.querySelector("#configure-btn");
if (configureButton) {
  configureButton.addEventListener("click", () => {
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" }).catch((error) => {
      console.error("Failed to open shortcuts page:", error);
    });
  });
}

const settingControls = new Map([
  ["showGroupCustomization", document.querySelector("#show-group-customization")],
  ["confirmUngroup", document.querySelector("#confirm-ungroup")],
  ["displayRecommendedCommands", document.querySelector("#display-recommended-commands")]
]);

async function renderRecommendedShortcuts() {
  const { os } = await chrome.runtime.getPlatformInfo();
  const isMac = os === "mac";

  for (const [name, element] of recommendedElements) {
    element.textContent = (recommendedShortcuts[name] || "")
      .replace(/\bAlt\b/g, isMac ? "Option" : "Alt")
      .replace(/\bCtrl\b/g, isMac ? "Command" : "Ctrl");
  }
}

renderRecommendedShortcuts().catch((error) => {
  settingsStatus.textContent = `Unable to detect the operating system for shortcut recommendations: ${error.message}`;
  console.error("Unable to detect the operating system for shortcut recommendations.", error);
});

function updateRecommendedCommandsVisibility(isVisible) {
  list.classList.toggle("hide-recommendations", !isVisible);
}

async function loadSettings() {
  const settings = await getSettings();
  for (const [name, control] of settingControls) {
    if (control) {
      control.checked = settings[name];
    }
  }
  updateRecommendedCommandsVisibility(settings.displayRecommendedCommands);
}

for (const [name, control] of settingControls) {
  if (!control) {
    continue;
  }

  control.addEventListener("change", async () => {
    control.disabled = true;
    settingsStatus.textContent = "";
    try {
      await updateSetting(name, control.checked);
      if (name === "displayRecommendedCommands") {
        updateRecommendedCommandsVisibility(control.checked);
      }
      settingsStatus.textContent = "Settings saved.";
    } catch (error) {
      control.checked = !control.checked;
      settingsStatus.textContent = `Unable to save settings: ${error.message}`;
      console.error("Unable to save Better Hotkeys settings.", error);
    } finally {
      control.disabled = false;
    }
  });
}

loadSettings().catch((error) => {
  settingsStatus.textContent = `Unable to load settings: ${error.message}`;
  console.error("Unable to load Better Hotkeys settings.", error);
});
