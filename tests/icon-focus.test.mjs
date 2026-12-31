import assert from "node:assert/strict";
import test from "node:test";
import {
  getTabActionIconData,
  getWindowActionIconState,
  resolveWindowFocusTransition
} from "../scripts/icon-focus.mjs";

test("only the focused Chrome window uses the focused icon state", () => {
  assert.equal(getWindowActionIconState(7, 7), "focused");
  assert.equal(getWindowActionIconState(8, 7), "unfocused");
  assert.equal(getWindowActionIconState(7, null), "unfocused");
});

test("colors only the active tab in the focused window", () => {
  const iconData = { focused: { color: true }, unfocused: { gray: true } };

  assert.equal(
    getTabActionIconData(iconData, { active: true, windowId: 7 }, 7),
    iconData.focused
  );
  assert.equal(
    getTabActionIconData(iconData, { active: true, windowId: 8 }, 7),
    iconData.unfocused
  );
  assert.equal(
    getTabActionIconData(iconData, { active: true, windowId: 7 }, null),
    iconData.unfocused
  );
  assert.equal(
    getTabActionIconData(iconData, { active: false, windowId: 7 }, 7),
    iconData.unfocused
  );
});

test("focus gain animates when focus enters Chrome or switches windows", () => {
  assert.deepEqual(resolveWindowFocusTransition(null, 7), {
    focusedWindowId: 7,
    shouldAnimate: true
  });
  assert.deepEqual(resolveWindowFocusTransition(7, 8), {
    focusedWindowId: 8,
    shouldAnimate: true
  });
});

test("focus loss and repeated focus do not trigger the animation", () => {
  assert.deepEqual(resolveWindowFocusTransition(7, null), {
    focusedWindowId: null,
    shouldAnimate: false
  });
  assert.deepEqual(resolveWindowFocusTransition(7, 7), {
    focusedWindowId: 7,
    shouldAnimate: false
  });
});

test("a pending loss counts as a focus gain even when the same window returns", () => {
  assert.deepEqual(resolveWindowFocusTransition(7, 7, {
    focusLossPending: true
  }), {
    focusedWindowId: 7,
    shouldAnimate: true
  });
});

test("opening the action popup does not change window focus or interrupt the spin", () => {
  assert.deepEqual(resolveWindowFocusTransition(7, null, {
    actionPopupOpen: true
  }), {
    focusedWindowId: 7,
    shouldAnimate: false
  });
});
