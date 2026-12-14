export function getWindowActionIconState(windowId, focusedWindowId) {
  return windowId === focusedWindowId ? "focused" : "unfocused";
}

export function getWindowActionIconData(
  iconData,
  windowId,
  focusedWindowId
) {
  return iconData[getWindowActionIconState(windowId, focusedWindowId)];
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
