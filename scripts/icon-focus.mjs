export function getWindowActionIconState(windowId, focusedWindowId) {
  return windowId === focusedWindowId ? "focused" : "unfocused";
}

export function getTabActionIconData(iconData, tab, focusedWindowId) {
  const state = tab.active
    ? getWindowActionIconState(tab.windowId, focusedWindowId)
    : "unfocused";
  return iconData[state];
}

export function resolveWindowFocusTransition(
  previousWindowId,
  nextWindowId,
  { actionPopupOpen = false, focusLossPending = false } = {}
) {
  if (actionPopupOpen) {
    return {
      focusedWindowId: previousWindowId,
      shouldAnimate: false
    };
  }

  const focusedWindowId = nextWindowId ?? null;
  return {
    focusedWindowId,
    shouldAnimate: focusedWindowId !== null &&
      (previousWindowId !== focusedWindowId || focusLossPending)
  };
}
