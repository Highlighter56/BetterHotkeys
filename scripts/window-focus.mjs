export function resolveWindowFocusTransition(
  previousWindowId,
  nextWindowId,
  { actionPopupOpen = false } = {}
) {
  if (actionPopupOpen) {
    return { focusedWindowId: previousWindowId };
  }

  return { focusedWindowId: nextWindowId ?? null };
}
