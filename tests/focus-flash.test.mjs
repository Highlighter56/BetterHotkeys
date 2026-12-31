import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_FOCUS_FLASH_DURATION_SECONDS,
  getFocusFlashDisposition,
  isSafeFocusFlashTab,
  isValidFocusFlashDuration,
  normalizeFocusFlashDuration,
  shouldMarkFocusFlashUserOwned,
  UNGROUPED_TAB_ID
} from "../scripts/focus-flash.mjs";

test("accepts only durations from zero to one in tenths of a second", () => {
  for (const duration of [0, 0.1, 0.5, 1]) {
    assert.equal(isValidFocusFlashDuration(duration), true);
  }

  for (const duration of [-0.1, 0.05, 1.1, Number.NaN, "0.5"]) {
    assert.equal(isValidFocusFlashDuration(duration), false);
  }
});

test("normalizes invalid stored durations to the default", () => {
  assert.equal(normalizeFocusFlashDuration(0.3), 0.3);
  assert.equal(
    normalizeFocusFlashDuration(4),
    DEFAULT_FOCUS_FLASH_DURATION_SECONDS
  );
});

test("does not create a flash when disabled or set to zero", () => {
  assert.equal(getFocusFlashDisposition({
    enabled: false,
    durationSeconds: 0.5
  }), "disabled");
  assert.equal(getFocusFlashDisposition({
    enabled: true,
    durationSeconds: 0
  }), "disabled");
});

test("creates a flash without a valid managed tab and reuses a safe one", () => {
  const record = {
    tabId: 12,
    windowId: 4,
    userOwned: false
  };
  const tab = {
    id: 12,
    windowId: 4,
    groupId: UNGROUPED_TAB_ID,
    active: false,
    highlighted: true
  };

  assert.equal(getFocusFlashDisposition({
    enabled: true,
    durationSeconds: 0.5
  }), "create");
  assert.equal(getFocusFlashDisposition({
    enabled: true,
    durationSeconds: 0.5,
    record,
    tab
  }), "reuse");
});

test("does not reuse a moved, grouped, missing, or user-owned tab", () => {
  const record = { tabId: 12, windowId: 4, userOwned: false };
  const tab = { id: 12, windowId: 4, groupId: UNGROUPED_TAB_ID };

  assert.equal(isSafeFocusFlashTab(null, record), false);
  assert.equal(isSafeFocusFlashTab({ ...tab, id: 13 }, record), false);
  assert.equal(isSafeFocusFlashTab({ ...tab, windowId: 5 }, record), false);
  assert.equal(isSafeFocusFlashTab({ ...tab, groupId: 8 }, record), false);
  assert.equal(
    isSafeFocusFlashTab(tab, { ...record, userOwned: true }),
    false
  );
});

test("marks a ready flash as user-owned after grouping or navigation", () => {
  assert.equal(
    shouldMarkFocusFlashUserOwned({ groupId: 7 }, false),
    true
  );
  assert.equal(
    shouldMarkFocusFlashUserOwned({ groupId: UNGROUPED_TAB_ID }, true),
    false
  );
  assert.equal(
    shouldMarkFocusFlashUserOwned({ status: "loading" }, true),
    true
  );
  assert.equal(
    shouldMarkFocusFlashUserOwned({ status: "loading" }, false),
    false
  );
});
