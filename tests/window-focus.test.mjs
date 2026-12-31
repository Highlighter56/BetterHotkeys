import assert from "node:assert/strict";
import test from "node:test";
import { resolveWindowFocusTransition } from "../scripts/window-focus.mjs";

test("tracks focus entering Chrome and switching windows", () => {
  assert.deepEqual(resolveWindowFocusTransition(null, 7), {
    focusedWindowId: 7
  });
  assert.deepEqual(resolveWindowFocusTransition(7, 8), {
    focusedWindowId: 8
  });
});

test("tracks focus loss and repeated focus", () => {
  assert.deepEqual(resolveWindowFocusTransition(7, null), {
    focusedWindowId: null
  });
  assert.deepEqual(resolveWindowFocusTransition(7, 7), {
    focusedWindowId: 7
  });
});

test("an open action popup does not change window focus state", () => {
  assert.deepEqual(resolveWindowFocusTransition(7, null, {
    actionPopupOpen: true
  }), {
    focusedWindowId: 7
  });
});
