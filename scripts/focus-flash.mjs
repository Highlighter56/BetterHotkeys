export const DEFAULT_FOCUS_FLASH_DURATION_SECONDS = 0.5;
export const MAX_FOCUS_FLASH_DURATION_SECONDS = 1;
export const FOCUS_FLASH_DURATION_STEP_SECONDS = 0.1;
export const UNGROUPED_TAB_ID = -1;

export function isValidFocusFlashDuration(value) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > MAX_FOCUS_FLASH_DURATION_SECONDS
  ) {
    return false;
  }

  return Math.abs(
    value / FOCUS_FLASH_DURATION_STEP_SECONDS -
    Math.round(value / FOCUS_FLASH_DURATION_STEP_SECONDS)
  ) < 1e-8;
}

export function normalizeFocusFlashDuration(value) {
  return isValidFocusFlashDuration(value)
    ? Number((
        Math.round(value / FOCUS_FLASH_DURATION_STEP_SECONDS) *
        FOCUS_FLASH_DURATION_STEP_SECONDS
      ).toFixed(1))
    : DEFAULT_FOCUS_FLASH_DURATION_SECONDS;
}

export function getFocusFlashDisposition({
  enabled,
  durationSeconds,
  record,
  tab
}) {
  if (
    enabled !== true ||
    !isValidFocusFlashDuration(durationSeconds) ||
    durationSeconds === 0
  ) {
    return "disabled";
  }

  if (!record || !Number.isInteger(record.tabId)) {
    return "create";
  }

  return isSafeFocusFlashTab(tab, record) ? "reuse" : "create";
}

export function isSafeFocusFlashTab(tab, record) {
  return Boolean(
    tab &&
    record &&
    Number.isInteger(record.tabId) &&
    tab.id === record.tabId &&
    tab.windowId === record.windowId &&
    tab.groupId === UNGROUPED_TAB_ID &&
    record.userOwned !== true
  );
}

export function shouldMarkFocusFlashUserOwned(changeInfo, isReady) {
  return Boolean(
    changeInfo &&
    (
      (typeof changeInfo.groupId === "number" &&
        changeInfo.groupId !== UNGROUPED_TAB_ID) ||
      (isReady && changeInfo.status === "loading")
    )
  );
}
