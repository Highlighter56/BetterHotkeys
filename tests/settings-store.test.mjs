import assert from "node:assert/strict";
import test from "node:test";
import { getSettings, updateSetting } from "../scripts/settings-store.js";

function installChromeStorage(stored = {}) {
  const writes = [];
  globalThis.chrome = {
    storage: {
      local: {
        async get(defaults) {
          return { ...defaults, ...stored };
        },
        async set(values) {
          writes.push(values);
          Object.assign(stored, values);
        }
      }
    }
  };
  return writes;
}

test("provides safe focus flash defaults and normalizes invalid stored values", async () => {
  installChromeStorage({
    focusFlashEnabled: "yes",
    focusFlashDurationSeconds: 1.5
  });

  const settings = await getSettings();
  assert.equal(settings.focusFlashEnabled, true);
  assert.equal(settings.focusFlashDurationSeconds, 0.5);
});

test("persists enabled state and valid focus flash durations", async () => {
  const writes = installChromeStorage();

  await updateSetting("focusFlashEnabled", false);
  await updateSetting("focusFlashDurationSeconds", 0.7);

  assert.deepEqual(writes, [
    { focusFlashEnabled: false },
    { focusFlashDurationSeconds: 0.7 }
  ]);
});

test("rejects invalid focus flash duration values without writing", async () => {
  const writes = installChromeStorage();

  await assert.rejects(
    updateSetting("focusFlashDurationSeconds", 0.35),
    RangeError
  );
  await assert.rejects(
    updateSetting("focusFlashDurationSeconds", 1.1),
    RangeError
  );
  await assert.rejects(
    updateSetting("focusFlashDurationSeconds", "0.5"),
    TypeError
  );
  assert.deepEqual(writes, []);
});
