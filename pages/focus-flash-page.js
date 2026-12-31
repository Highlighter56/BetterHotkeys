/// <reference types="chrome"/>

import {
  isValidFocusFlashDuration
} from "../scripts/focus-flash.mjs";

const messageTypes = {
  ready: "better-hotkeys.focus-flash-ready",
  expired: "better-hotkeys.focus-flash-expired",
  reset: "better-hotkeys.focus-flash-reset"
};
const params = new URLSearchParams(window.location.search);
const windowId = Number(params.get("windowId"));
const token = params.get("token");

let timerId = null;
let timerGeneration = null;

function stopTimer() {
  if (timerId !== null) {
    clearTimeout(timerId);
    timerId = null;
  }
  timerGeneration = null;
}

function scheduleTimer(durationSeconds, generation) {
  stopTimer();
  if (
    !isValidFocusFlashDuration(durationSeconds) ||
    durationSeconds === 0 ||
    !Number.isInteger(generation)
  ) {
    return;
  }

  timerGeneration = generation;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (timerGeneration !== generation) {
        return;
      }
      timerId = setTimeout(() => {
        expireTimer(generation).catch((error) => {
          console.error("Unable to request temporary focus tab cleanup.", error);
        });
      }, durationSeconds * 1000);
    });
  });
}

async function expireTimer(generation) {
  if (timerGeneration !== generation) {
    return;
  }

  timerId = null;
  const response = await chrome.runtime.sendMessage({
    type: messageTypes.expired,
    windowId,
    token,
    generation
  });

  if (response?.action === "reset") {
    scheduleTimer(response.durationSeconds, response.generation);
    return;
  }

  stopTimer();
  if (response?.action === "error") {
    console.error("The service worker could not safely clean up the focus tab.");
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (
    message?.type !== messageTypes.reset ||
    message.token !== token ||
    !Number.isInteger(message.generation) ||
    message.generation <= (timerGeneration ?? 0)
  ) {
    return false;
  }

  scheduleTimer(message.durationSeconds, message.generation);
  return false;
});

async function startTimer() {
  if (
    !Number.isInteger(windowId) ||
    windowId < 0 ||
    typeof token !== "string" ||
    token.length === 0
  ) {
    console.error("The temporary focus tab has invalid startup parameters.");
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      type: messageTypes.ready,
      windowId,
      token
    });
    if (response?.action === "start") {
      scheduleTimer(response.durationSeconds, response.generation);
    } else if (response?.action === "error") {
      console.error("The service worker could not start the focus tab timer.");
    }
  } catch (error) {
    console.error("Unable to start the temporary focus tab timer.", error);
  }
}

startTimer();
