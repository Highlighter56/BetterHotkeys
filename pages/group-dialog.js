/// <reference types="chrome"/>

const params = new URLSearchParams(window.location.search);
const groupIdValue = params.get("groupId");
const groupId = groupIdValue === null ? NaN : Number(groupIdValue);
const mode = params.get("mode") || "customize";
const groupForm = document.querySelector("#group-form");
const titleInput = document.querySelector("#group-title");
const ungroupPanel = document.querySelector("#ungroup-panel");
const ungroupForm = document.querySelector("#ungroup-form");
const ungroupDescription = document.querySelector("#ungroup-description");
const confirmUngroupButton = document.querySelector("#confirm-ungroup");
const cancelUngroupButton = document.querySelector("#cancel-ungroup");
const status = document.querySelector("#status");
const colorInputs = [...groupForm.querySelectorAll('input[name="color"]')];
let isSubmitting = false;
let closeAfterSubmit = false;
let titleForwardColorIndex = 0;
let titleBackwardColorIndex = colorInputs.length - 1;
let isReturningFromColorWheel = false;

function focusColor(index) {
  colorInputs[index]?.focus();
}

function handleColorTab(event) {
  if (mode !== "customize" || event.key !== "Tab") {
    return false;
  }

  if (document.activeElement === titleInput) {
    event.preventDefault();
    focusColor(event.shiftKey ? titleBackwardColorIndex : titleForwardColorIndex);
    return true;
  }

  const currentIndex = colorInputs.indexOf(document.activeElement);
  if (currentIndex < 0) {
    return false;
  }

  event.preventDefault();
  if (event.shiftKey && currentIndex > 0) {
    focusColor(currentIndex - 1);
  } else if (!event.shiftKey && currentIndex < colorInputs.length - 1) {
    focusColor(currentIndex + 1);
  } else {
    titleForwardColorIndex = 0;
    titleBackwardColorIndex = colorInputs.length - 1;
    isReturningFromColorWheel = true;
    titleInput.focus();
  }
  return true;
}

titleInput.addEventListener("focus", () => {
  if (isReturningFromColorWheel) {
    isReturningFromColorWheel = false;
    return;
  }

  const selectedColorIndex = colorInputs.findIndex((input) => input.checked);
  if (selectedColorIndex >= 0) {
    titleForwardColorIndex = selectedColorIndex;
  }
  titleBackwardColorIndex = colorInputs.length - 1;
});

async function loadGroup() {
  if (!Number.isInteger(groupId)) {
    throw new Error("The group ID is missing or invalid.");
  }

  if (mode === "customize") {
    const group = await chrome.tabGroups.get(groupId);
    titleInput.value = group.title || "";
    const selectedColor = groupForm.querySelector(
      `input[name="color"][value="${group.color}"]`
    );
    if (selectedColor) {
      selectedColor.checked = true;
    }

    titleInput.focus();
    titleInput.select();
    return;
  }

  if (mode === "ungroup") {
    const group = await chrome.tabGroups.get(groupId);
    const tabs = await chrome.tabs.query({ groupId });
    const title = group.title ? `"${group.title}"` : "this group";
    ungroupDescription.textContent =
      `Ungroup ${title} and its ${tabs.length} tabs? Their order will stay the same.`;
    groupForm.hidden = true;
    ungroupPanel.hidden = false;
    confirmUngroupButton.focus();
    return;
  }

  throw new Error("The requested group dialog mode is not supported.");
}

async function saveGroup(closeOnFailure = false) {
  if (isSubmitting) {
    closeAfterSubmit = closeAfterSubmit || closeOnFailure;
    return;
  }
  isSubmitting = true;
  status.textContent = "";

  try {
    const selectedColor = groupForm.querySelector(
      'input[name="color"]:checked'
    );
    if (!selectedColor) {
      throw new Error("Select a group color.");
    }

    await chrome.tabGroups.update(groupId, {
      title: titleInput.value.trim(),
      color: selectedColor.value
    });
    window.close();
  } catch (error) {
    status.textContent = `Unable to update the group: ${error.message}`;
    isSubmitting = false;
    if (closeOnFailure || closeAfterSubmit) {
      console.error("Unable to apply group changes while dismissing the dialog.", error);
      window.close();
    }
  }
}

async function ungroup() {
  if (isSubmitting) {
    return;
  }
  isSubmitting = true;
  status.textContent = "";

  try {
    const tabs = await chrome.tabs.query({ groupId });
    if (tabs.length === 0) {
      throw new Error("This group no longer exists.");
    }

    await chrome.tabs.ungroup(tabs.map((tab) => tab.id));
    window.close();
  } catch (error) {
    status.textContent = `Unable to ungroup: ${error.message}`;
    isSubmitting = false;
  }
}

groupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void saveGroup();
});

ungroupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void ungroup();
});

document.querySelector("#cancel-ungroup").addEventListener("click", () => {
  window.close();
});

window.addEventListener("blur", () => {
  if (mode === "ungroup") {
    window.close();
  } else {
    void saveGroup(true);
  }
});

document.addEventListener("keydown", (event) => {
  if (handleColorTab(event)) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    if (mode === "ungroup") {
      window.close();
    } else {
      void saveGroup(true);
    }
    return;
  }

  if (
    event.key !== "Enter" ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.repeat
  ) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  if (mode === "ungroup") {
    if (document.activeElement === cancelUngroupButton) {
      cancelUngroupButton.click();
    } else {
      confirmUngroupButton.click();
    }
  } else {
    void saveGroup();
  }
}, true);

loadGroup().catch((error) => {
  status.textContent = error.message;
});
