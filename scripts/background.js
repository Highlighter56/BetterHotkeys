/// <reference types="chrome"/>

import { getSettings } from "./settings-store.js";

/**
 * Better Hotkeys - Background Service Worker
 */

const DEFAULT_QUERY = {
  active: true,
  currentWindow: true,
  windowType: "normal"
};

const WINDOW_FOCUS_DEBOUNCE_MS = 75;
const NO_GROUP_ID = -1;

let chromeWindowQueue = [];
let chromeHasFocus = false;
let isProgrammaticFocus = false;
let focusLossTimer = null;
let programmaticFocusTimer = null;
let windowQueueReady;

/* =================================v=========================
 * UTILITY HELPERS
 * ========================================================== */

function removeWindowFromQueue(windowId) {
  chromeWindowQueue = chromeWindowQueue.filter((id) => id !== windowId);
}

function addWindowToQueue(windowId, toFront = true) {
  removeWindowFromQueue(windowId);
  if (toFront) {
    chromeWindowQueue.unshift(windowId);
  } else {
    chromeWindowQueue.push(windowId);
  }
}

async function initializeWindowQueue() {
  const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
  const focusedWindow = windows.find((window) => window.focused);
  const remainingWindows = windows
    .filter((window) => window.id !== focusedWindow?.id)
    .sort((left, right) => left.id - right.id);

  chromeWindowQueue = [
    ...(focusedWindow ? [focusedWindow.id] : []),
    ...remainingWindows.map((window) => window.id)
  ];
  chromeHasFocus = Boolean(focusedWindow);
}

function ensureWindowQueueReady() {
  if (!windowQueueReady) {
    windowQueueReady = initializeWindowQueue().catch((error) => {
      windowQueueReady = null;
      console.error("Better Hotkeys failed to initialize Chrome windows", error);
      throw error;
    });
  }
  return windowQueueReady;
}

async function pruneWindowQueue() {
  const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
  const validIds = new Set(windows.map((window) => window.id));
  chromeWindowQueue = chromeWindowQueue.filter((id) => validIds.has(id));

  for (const window of windows) {
    if (!chromeWindowQueue.includes(window.id)) {
      chromeWindowQueue.push(window.id);
    }
  }

  const focusedWindow = windows.find((window) => window.focused);
  chromeHasFocus = Boolean(focusedWindow);
  return windows;
}

function clearProgrammaticFocusGuard() {
  isProgrammaticFocus = false;
  if (programmaticFocusTimer !== null) {
    clearTimeout(programmaticFocusTimer);
    programmaticFocusTimer = null;
  }
}

function setProgrammaticFocusGuard() {
  isProgrammaticFocus = true;
  if (programmaticFocusTimer !== null) {
    clearTimeout(programmaticFocusTimer);
  }
  programmaticFocusTimer = setTimeout(() => {
    programmaticFocusTimer = null;
    isProgrammaticFocus = false;
  }, WINDOW_FOCUS_DEBOUNCE_MS * 4);
}

async function focusQueuedWindow(windowId) {
  setProgrammaticFocusGuard();
  try {
    const window = await chrome.windows.get(windowId);
    const updateInfo = { focused: true };
    if (window.state === "minimized") {
      updateInfo.state = "normal";
    }

    await chrome.windows.update(windowId, updateInfo);
    chromeHasFocus = true;

    return true;
  } catch (error) {
    removeWindowFromQueue(windowId);
    clearProgrammaticFocusGuard();
    console.warn(`Better Hotkeys could not focus Chrome window ${windowId}`, error);
    return false;
  }
}

async function focusChrome() {
  await ensureWindowQueueReady();
  let windows = await pruneWindowQueue();

  while (chromeWindowQueue.length > 0) {
    const focusedWindow = windows.find((window) => window.focused);
    const targetId = focusedWindow && chromeHasFocus
      ? (() => {
          addWindowToQueue(focusedWindow.id, false);
          return chromeWindowQueue[0];
        })()
      : chromeWindowQueue[0];

    if (targetId === undefined) {
      return;
    }

    const focused = await focusQueuedWindow(targetId);
    if (focused) {
      removeWindowFromQueue(targetId);
      chromeWindowQueue.push(targetId);
      return;
    }

    windows = await pruneWindowQueue();
  }
}

ensureWindowQueueReady().catch(() => {
  // The command handler reports subsequent command failures.
});

chrome.windows.onCreated.addListener((window) => {
  if (window.type === "normal") {
    addWindowToQueue(window.id);
  }
});

chrome.windows.onRemoved.addListener((windowId) => {
  removeWindowFromQueue(windowId);
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (focusLossTimer !== null) {
    clearTimeout(focusLossTimer);
    focusLossTimer = null;
  }

  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    focusLossTimer = setTimeout(async () => {
      focusLossTimer = null;
      try {
        const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
        chromeHasFocus = windows.some((window) => window.focused);
      } catch (error) {
        console.error("Better Hotkeys failed to check Chrome focus", error);
      }
    }, WINDOW_FOCUS_DEBOUNCE_MS);
    return;
  }

  chromeHasFocus = true;
  if (isProgrammaticFocus) {
    clearProgrammaticFocusGuard();
    return;
  }

  try {
    const window = await chrome.windows.get(windowId);
    if (window.type === "normal") {
      addWindowToQueue(windowId);
    }
  } catch (error) {
    console.error(`Better Hotkeys failed to inspect focused window ${windowId}`, error);
  }
});

async function getActiveTab() {
  const tabs = await chrome.tabs.query(DEFAULT_QUERY);
  return tabs[0] || null;
}

async function getOperationTabs() {
  const activeTab = await getActiveTab();
  if (!activeTab) {
    return [];
  }

  const highlightedTabs = await chrome.tabs.query({
    highlighted: true,
    windowId: activeTab.windowId
  });

  return highlightedTabs.length > 0 ? highlightedTabs : [activeTab];
}

function sortTabs(tabs) {
  return [...tabs].sort((left, right) => left.index - right.index);
}

function isSplitViewTab(tab) {
  return Number.isInteger(tab.splitViewId) &&
    tab.splitViewId !== chrome.tabs.SPLIT_VIEW_ID_NONE;
}

function getSplitViewPairs(tabs) {
  const tabsBySplitViewId = new Map();
  for (const tab of tabs) {
    if (!isSplitViewTab(tab)) {
      continue;
    }

    const pair = tabsBySplitViewId.get(tab.splitViewId) || [];
    pair.push(tab);
    tabsBySplitViewId.set(tab.splitViewId, pair);
  }

  return [...tabsBySplitViewId.values()]
    .filter((pair) => pair.length === 2)
    .map(sortTabs);
}

function getSplitViewPair(tab, tabs) {
  if (!isSplitViewTab(tab)) {
    return null;
  }

  const pair = sortTabs(
    tabs.filter((candidate) => candidate.splitViewId === tab.splitViewId)
  );
  return pair.length === 2 ? pair : null;
}

function expandSelectedTabsToSplitViews(selectedTabs, windowTabs) {
  const expandedTabs = new Map(selectedTabs.map((tab) => [tab.id, tab]));
  for (const selectedTab of selectedTabs) {
    const pair = getSplitViewPair(selectedTab, windowTabs);
    for (const tab of pair || []) {
      expandedTabs.set(tab.id, tab);
    }
  }

  return sortTabs([...expandedTabs.values()]);
}

async function expandTabsToWholeSplitViews(tabs) {
  const expandedTabs = new Map(tabs.map((tab) => [tab.id, tab]));
  const windowIds = new Set(tabs.map((tab) => tab.windowId));
  for (const windowId of windowIds) {
    const windowTabs = await chrome.tabs.query({ windowId });
    const selectedIds = new Set(
      [...expandedTabs.values()]
        .filter((tab) => tab.windowId === windowId)
        .map((tab) => tab.id)
    );
    for (const pair of getSplitViewPairs(windowTabs)) {
      if (pair.some((tab) => selectedIds.has(tab.id))) {
        for (const tab of pair) {
          expandedTabs.set(tab.id, tab);
        }
      }
    }
  }

  return sortTabs([...expandedTabs.values()]);
}

async function restoreSplitView(tabIds) {
  if (typeof chrome.tabs.createSplit !== "function") {
    throw new Error("Unable to restore Split View: Chrome does not support Split View.");
  }

  const pair = sortTabs(await Promise.all(
    tabIds.map((tabId) => chrome.tabs.get(tabId))
  ));
  if (
    pair.length !== 2 ||
    pair[0].windowId !== pair[1].windowId ||
    pair[0].pinned !== pair[1].pinned ||
    pair[0].groupId !== pair[1].groupId ||
    pair[1].index !== pair[0].index + 1
  ) {
    throw new Error("Unable to restore Split View: its tabs are no longer compatible.");
  }

  await chrome.tabs.createSplit(pair.map((tab) => tab.id));
}

async function moveTabIdsAsBlock(tabIds, targetIndex) {
  const tabs = sortTabs(await Promise.all(
    tabIds.map((tabId) => chrome.tabs.get(tabId))
  ));
  if (tabs.length === 0 || targetIndex === tabs[0].index) {
    return;
  }

  if (targetIndex < tabs[0].index) {
    for (let index = 0; index < tabs.length; index += 1) {
      await chrome.tabs.move(tabs[index].id, { index: targetIndex + index });
    }
    return;
  }

  for (let index = tabs.length - 1; index >= 0; index -= 1) {
    await chrome.tabs.move(tabs[index].id, { index: targetIndex + index });
  }
}

async function moveSplitViewsTogether(tabIds, targetIndex, splitPairs) {
  const pairsBySplitViewId = new Map(
    splitPairs.map((pair) => [pair.splitViewId, pair])
  );
  const pairs = [...pairsBySplitViewId.values()];
  const unsplitPairs = [];

  try {
    for (const pair of pairs) {
      await chrome.tabs.unsplit(pair.splitViewId);
      unsplitPairs.push(pair);
    }
    await moveTabIdsAsBlock(tabIds, targetIndex);
  } finally {
    for (const pair of unsplitPairs) {
      await restoreSplitView(pair.tabIds);
    }
  }
}

async function ungroupSplitViewPair(pair) {
  await chrome.tabs.unsplit(pair[0].splitViewId);
  try {
    await chrome.tabs.ungroup(pair.map((tab) => tab.id));
  } finally {
    await restoreSplitView(pair.map((tab) => tab.id));
  }
}


/* ==========================================================
 * TAB ACTION HANDLERS (Duplicate, Pin, Group, Split View)
 * ========================================================== */

async function splitTabs(tabs) {
  if (tabs.length !== 2) {
    return;
  }

  const [leftTab, rightTab] = sortTabs(tabs);
  if (
    typeof leftTab.id !== "number" ||
    typeof rightTab.id !== "number" ||
    leftTab.windowId !== rightTab.windowId ||
    leftTab.pinned !== rightTab.pinned ||
    leftTab.groupId !== rightTab.groupId
  ) {
    return;
  }

  const noSplitViewId = chrome.tabs.SPLIT_VIEW_ID_NONE;
  if (
    (leftTab.splitViewId !== undefined && leftTab.splitViewId !== noSplitViewId) ||
    (rightTab.splitViewId !== undefined && rightTab.splitViewId !== noSplitViewId)
  ) {
    return;
  }

  if (rightTab.index !== leftTab.index + 1) {
    await chrome.tabs.move(rightTab.id, { index: leftTab.index + 1 });
  }
  await chrome.tabs.createSplit([leftTab.id, rightTab.id]);
}

async function toggleSplitView() {
  if (
    typeof chrome.tabs.createSplit !== "function" ||
    typeof chrome.tabs.unsplit !== "function"
  ) {
    return;
  }

  const activeTab = await getActiveTab();
  if (!activeTab || typeof activeTab.id !== "number") {
    return;
  }

  const selectedTabs = sortTabs(await chrome.tabs.query({
    highlighted: true,
    windowId: activeTab.windowId
  }));
  if (selectedTabs.length > 2) {
    return;
  }

  const noSplitViewId = chrome.tabs.SPLIT_VIEW_ID_NONE;
  if (
    activeTab.splitViewId !== undefined &&
    activeTab.splitViewId !== noSplitViewId
  ) {
    await chrome.tabs.unsplit(activeTab.splitViewId);
    return;
  }

  if (selectedTabs.length === 2) {
    await splitTabs(selectedTabs);
    return;
  }

  const compatibleTabs = sortTabs(await chrome.tabs.query({
    windowId: activeTab.windowId
  })).filter((tab) => (
    tab.id !== activeTab.id &&
    tab.pinned === activeTab.pinned &&
    tab.groupId === activeTab.groupId &&
    (tab.splitViewId === undefined || tab.splitViewId === noSplitViewId)
  ));
  const neighbor = compatibleTabs.sort(
    (left, right) => (
      Math.abs(left.index - activeTab.index) -
      Math.abs(right.index - activeTab.index)
    )
  )[0];

  if (neighbor) {
    await splitTabs([activeTab, neighbor]);
  }
}

async function duplicateTabs() {
  const tabs = sortTabs(await getOperationTabs());
  for (const tab of tabs) {
    await chrome.tabs.duplicate(tab.id);
  }
}

async function togglePin() {
  const tabs = await getOperationTabs();
  if (tabs.length === 0) {
    return;
  }

  const shouldPin = tabs.some((tab) => !tab.pinned);
  for (const tab of tabs) {
    await chrome.tabs.update(tab.id, { pinned: shouldPin });
  }
}

async function groupTabs() {
  const activeTab = await getActiveTab();
  if (!activeTab) {
    return;
  }

  if (activeTab.groupId !== NO_GROUP_ID) {
    const settings = await getSettings();
    if (settings.confirmUngroup) {
      await openGroupDialog(activeTab.groupId, "ungroup");
    } else {
      await ungroupGroup(activeTab.groupId);
    }
    return;
  }

  const settings = await getSettings();
  const selectedTabs = sortTabs(await getOperationTabs());
  if (selectedTabs.length === 0) {
    return;
  }

  const tabs = await expandTabsToWholeGroups(selectedTabs);
  const groupId = await chrome.tabs.group({
    tabIds: tabs.map((tab) => tab.id)
  });
  if (settings.showGroupCustomization) {
    await openGroupDialog(groupId, "customize");
  }
}

async function expandTabsToWholeGroups(tabs) {
  const expandedTabs = new Map(tabs.map((tab) => [tab.id, tab]));
  const groupIds = new Set(
    tabs
      .filter((tab) => tab.groupId !== NO_GROUP_ID)
      .map((tab) => tab.groupId)
  );

  for (const groupId of groupIds) {
    const groupTabs = await chrome.tabs.query({ groupId });
    for (const tab of groupTabs) {
      expandedTabs.set(tab.id, tab);
    }
  }

  return sortTabs([...expandedTabs.values()]);
}

async function openGroupDialog(groupId, mode) {
  const params = new URLSearchParams({
    groupId: String(groupId),
    mode
  });
  await chrome.windows.create({
    url: `${chrome.runtime.getURL("pages/group-dialog.html")}?${params}`,
    type: "popup",
    focused: true,
    width: 380,
    height: mode === "ungroup" ? 200 : 170
  });
}

async function ungroupGroup(groupId) {
  const tabs = await chrome.tabs.query({ groupId });
  if (tabs.length === 0) {
    throw new Error(`Tab group ${groupId} no longer exists.`);
  }
  await chrome.tabs.ungroup(tabs.map((tab) => tab.id));
}

async function toggleGroupCollapse() {
  const activeTab = await getActiveTab();
  if (!activeTab || activeTab.groupId === NO_GROUP_ID) {
    return;
  }

  const group = await chrome.tabGroups.get(activeTab.groupId);
  await chrome.tabGroups.update(group.id, { collapsed: !group.collapsed });
}


/* ==========================================================
 * NAVIGATION & SELECTION HANDLERS (Cycling & Highlighting)
 * ========================================================== */

function getNavigationStops(tabs, collapsedGroupIds) {
  const stops = [];
  const groupStops = new Map();

  for (const tab of tabs) {
    if (collapsedGroupIds.has(tab.groupId)) {
      let stop = groupStops.get(tab.groupId);
      if (!stop) {
        stop = { key: `group:${tab.groupId}`, tabs: [] };
        groupStops.set(tab.groupId, stop);
        stops.push(stop);
      }
      stop.tabs.push(tab);
    } else {
      stops.push({ key: `tab:${tab.id}`, tabs: [tab] });
    }
  }

  return stops;
}

async function getNavigationTarget(activeTab, direction) {
  if (!activeTab || activeTab.index < 0) {
    return null;
  }

  const [windowTabs, groups] = await Promise.all([
    chrome.tabs.query({ windowId: activeTab.windowId }),
    chrome.tabGroups.query({ windowId: activeTab.windowId })
  ]);
  const collapsedGroups = groups.filter((group) => group.collapsed);
  const collapsedGroupIds = new Set(collapsedGroups.map((group) => group.id));
  const stops = getNavigationStops(sortTabs(windowTabs), collapsedGroupIds);
  if (stops.length < 2) {
    return null;
  }

  const currentStopIndex = stops.findIndex((stop) =>
    stop.tabs.some((tab) => tab.id === activeTab.id)
  );
  if (currentStopIndex < 0) {
    return null;
  }

  const targetIndex =
    (currentStopIndex + direction + stops.length) % stops.length;
  const targetStop = stops[targetIndex];
  const targetTab = direction > 0
    ? targetStop.tabs[0]
    : targetStop.tabs[targetStop.tabs.length - 1];

  return {
    tabId: targetTab.id,
    collapsedGroups
  };
}

async function preserveCollapsedGroups(groups) {
  for (const group of groups) {
    const currentGroup = await chrome.tabGroups.get(group.id);
    if (!currentGroup.collapsed) {
      await chrome.tabGroups.update(group.id, { collapsed: true });
    }
  }
}

async function cycleTab(direction) {
  const target = await getNavigationTarget(await getActiveTab(), direction);
  if (!target) {
    return;
  }

  await chrome.tabs.update(target.tabId, { active: true });
  await preserveCollapsedGroups(target.collapsedGroups);
}

async function highlightAdjacentTab(direction) {
  const activeTab = await getActiveTab();
  const target = await getNavigationTarget(activeTab, direction);
  if (!activeTab || !target) {
    return;
  }

  const targetTab = await chrome.tabs.get(target.tabId);
  const highlightedIds = new Set(
    (await chrome.tabs.query({ windowId: activeTab.windowId }))
      .filter((tab) => tab.highlighted)
      .map((tab) => tab.id)
  );

  if (highlightedIds.has(targetTab.id)) {
    highlightedIds.delete(activeTab.id);
  } else {
    highlightedIds.add(activeTab.id);
    highlightedIds.add(targetTab.id);
  }

  await highlightTabsAndActivate(
    activeTab.windowId,
    [...highlightedIds],
    targetTab.id
  );
  await preserveCollapsedGroups(target.collapsedGroups);
}

async function highlightTabsAndActivate(windowId, tabIds, activeTabId) {
  const tabs = await chrome.tabs.query({ windowId });
  const selectedIds = new Set(tabIds);

  const selectedTabs = tabs.filter((tab) => selectedIds.has(tab.id));
  const activeTab = selectedTabs.find((tab) => tab.id === activeTabId);

  if (!activeTab || selectedTabs.length === 0) return;

  const indexes = [
    activeTab.index,
    ...selectedTabs.filter((t) => t.id !== activeTabId).map((t) => t.index)
  ];

  await chrome.tabs.highlight({
    windowId,
    tabs: indexes
  });
}


/* ==========================================================
 * WINDOW & MOVEMENT HANDLERS
 * ========================================================== */

function getGroupEdgeTabIds(selectedTabs, windowTabs, direction) {
  const edgeTabIds = new Set();
  for (const tab of selectedTabs) {
    if (tab.groupId === NO_GROUP_ID) {
      continue;
    }

    const groupTabs = windowTabs.filter(
      (windowTab) => windowTab.groupId === tab.groupId
    );
    const edgeTab = direction < 0
      ? groupTabs[0]
      : groupTabs[groupTabs.length - 1];
    if (edgeTab?.id === tab.id) {
      edgeTabIds.add(tab.id);
    }
  }
  return edgeTabIds;
}

function getTabMoveUnits(selectedTabs, windowTabs) {
  const units = [];
  const seenSplitViewIds = new Set();
  for (const tab of sortTabs(selectedTabs)) {
    const pair = getSplitViewPair(tab, windowTabs);
    if (!pair) {
      units.push({ tabIds: [tab.id], index: tab.index });
      continue;
    }

    if (seenSplitViewIds.has(pair[0].splitViewId)) {
      continue;
    }
    seenSplitViewIds.add(pair[0].splitViewId);
    units.push({
      tabIds: pair.map((pairTab) => pairTab.id),
      index: pair[0].index
    });
  }

  return units.sort((left, right) => left.index - right.index);
}

async function groupSplitViewPair(pair, groupId) {
  const tabIds = pair.map((tab) => tab.id);
  const originalIndex = pair[0].index;
  const group = await chrome.tabGroups.get(groupId);
  await chrome.tabs.unsplit(pair[0].splitViewId);
  try {
    await chrome.tabs.group({ tabIds, groupId });

    const groupedPair = sortTabs(await Promise.all(
      tabIds.map((tabId) => chrome.tabs.get(tabId))
    ));
    if (groupedPair[0].index !== originalIndex) {
      await moveTabIdsAsBlock(tabIds, originalIndex);
    }
  } finally {
    await restoreSplitView(tabIds);
  }

  if (group.collapsed) {
    const currentGroup = await chrome.tabGroups.get(groupId);
    if (!currentGroup.collapsed) {
      await chrome.tabGroups.update(groupId, { collapsed: true });
    }
  }
}

async function moveSplitViewPair(pair, direction, windowTabs) {
  const [leftTab, rightTab] = sortTabs(pair);
  const splitPair = {
    splitViewId: leftTab.splitViewId,
    tabIds: [leftTab.id, rightTab.id]
  };

  if (leftTab.groupId !== NO_GROUP_ID) {
    const groupTabs = windowTabs.filter(
      (tab) => tab.groupId === leftTab.groupId
    );
    const groupEdge = direction < 0
      ? leftTab.index === groupTabs[0]?.index
      : rightTab.index === groupTabs[groupTabs.length - 1]?.index;
    if (groupEdge) {
      await ungroupSplitViewPair([leftTab, rightTab]);
      return;
    }
  }

  const neighborIndex = direction < 0
    ? leftTab.index - 1
    : rightTab.index + 1;
  const neighbor = windowTabs.find((tab) => tab.index === neighborIndex);
  if (!neighbor) {
    if (leftTab.groupId !== NO_GROUP_ID) {
      return;
    }

    const samePinState = windowTabs.filter(
      (tab) => tab.pinned === leftTab.pinned
    );
    const firstIndex = samePinState[0]?.index;
    const lastIndex = samePinState[samePinState.length - 1]?.index;
    if (direction < 0 && leftTab.index === firstIndex) {
      await moveSplitViewsTogether(
        splitPair.tabIds,
        lastIndex - 1,
        [splitPair]
      );
    } else if (direction > 0 && rightTab.index === lastIndex) {
      await moveSplitViewsTogether(
        splitPair.tabIds,
        firstIndex,
        [splitPair]
      );
    }
    return;
  }

  if (neighbor.pinned !== leftTab.pinned) {
    return;
  }

  if (
    leftTab.groupId === NO_GROUP_ID &&
    neighbor.groupId !== NO_GROUP_ID
  ) {
    await groupSplitViewPair([leftTab, rightTab], neighbor.groupId);
    return;
  }
  if (leftTab.groupId !== neighbor.groupId) {
    return;
  }

  const neighborPair = getSplitViewPair(neighbor, windowTabs);
  const neighborSize = neighborPair ? 2 : 1;
  const targetIndex = leftTab.index + direction * neighborSize;
  const splitPairs = [splitPair];
  if (neighborPair) {
    splitPairs.push({
      splitViewId: neighborPair[0].splitViewId,
      tabIds: neighborPair.map((tab) => tab.id)
    });
  }

  await moveSplitViewsTogether(splitPair.tabIds, targetIndex, splitPairs);
}

async function moveSplitPairAcrossTab(pair, current, direction) {
  const [leftTab] = sortTabs(pair);
  if (
    leftTab.pinned !== current.pinned ||
    leftTab.groupId !== current.groupId
  ) {
    return false;
  }

  const targetIndex = direction > 0
    ? current.index
    : current.index - 1;
  await moveSplitViewsTogether(
    pair.map((tab) => tab.id),
    targetIndex,
    [{
      splitViewId: leftTab.splitViewId,
      tabIds: pair.map((tab) => tab.id)
    }]
  );
  return true;
}

async function moveSelectedTab(tabId, direction, edgeTabIds) {
  const current = await chrome.tabs.get(tabId);
  const windowTabs = sortTabs(
    await chrome.tabs.query({ windowId: current.windowId })
  );

  const currentPair = getSplitViewPair(current, windowTabs);
  if (currentPair) {
    await moveSplitViewPair(currentPair, direction, windowTabs);
    return;
  }

  if (current.groupId !== NO_GROUP_ID) {
    if (edgeTabIds.has(current.id)) {
      await chrome.tabs.ungroup(current.id);
      return;
    }

    const neighbor = windowTabs.find(
      (tab) => tab.index === current.index + direction
    );
    const neighborPair = neighbor && getSplitViewPair(neighbor, windowTabs);
    if (
      neighborPair &&
      await moveSplitPairAcrossTab(neighborPair, current, direction)
    ) {
      return;
    }
    if (neighbor?.groupId === current.groupId) {
      await chrome.tabs.move(current.id, {
        index: current.index + direction
      });
    }
    return;
  }

  const neighbor = windowTabs.find(
    (tab) => tab.index === current.index + direction
  );
  const neighborPair = neighbor && getSplitViewPair(neighbor, windowTabs);
  if (
    neighborPair &&
    await moveSplitPairAcrossTab(neighborPair, current, direction)
  ) {
    return;
  }
  if (
    neighbor &&
    !current.pinned &&
    neighbor.groupId !== NO_GROUP_ID
  ) {
    const group = await chrome.tabGroups.get(neighbor.groupId);
    await chrome.tabs.group({
      tabIds: current.id,
      groupId: neighbor.groupId
    });

    const joinedTab = await chrome.tabs.get(current.id);
    if (joinedTab.index !== current.index) {
      await chrome.tabs.move(current.id, { index: current.index });
    }

    if (group.collapsed) {
      const currentGroup = await chrome.tabGroups.get(group.id);
      if (!currentGroup.collapsed) {
        await chrome.tabGroups.update(group.id, { collapsed: true });
      }
    }
    return;
  }

  const samePinState = windowTabs.filter(
    (tab) => tab.pinned === current.pinned
  );
  const firstIndex = samePinState[0].index;
  const lastIndex = samePinState[samePinState.length - 1].index;
  const targetIndex = current.index + direction;

  if (targetIndex >= firstIndex && targetIndex <= lastIndex) {
    await chrome.tabs.move(current.id, { index: targetIndex });
    return;
  }

  await chrome.tabs.move(current.id, {
    index: direction < 0 ? lastIndex : firstIndex
  });
}

async function moveTabs(direction) {
  const operationTabs = sortTabs(await getOperationTabs());
  if (operationTabs.length === 0) {
    return;
  }

  const windowTabs = sortTabs(await chrome.tabs.query({
    windowId: operationTabs[0].windowId
  }));
  const selectedTabs = expandSelectedTabsToSplitViews(
    operationTabs,
    windowTabs
  );
  const edgeTabIds = getGroupEdgeTabIds(
    selectedTabs,
    windowTabs,
    direction
  );
  const moveUnits = getTabMoveUnits(selectedTabs, windowTabs);
  const edgeUnits = moveUnits.filter((unit) =>
    unit.tabIds.some((tabId) => edgeTabIds.has(tabId))
  );
  const tabsToMove = moveUnits.filter((unit) => !edgeUnits.includes(unit));
  if (direction > 0) {
    tabsToMove.reverse();
  }

  for (const unit of edgeUnits) {
    await moveSelectedTab(unit.tabIds[0], direction, edgeTabIds);
  }

  for (const unit of tabsToMove) {
    await moveSelectedTab(unit.tabIds[0], direction, edgeTabIds);
  }
}

async function createWindowMoveEntries(selectedTabs) {
  const groupedTabs = await expandTabsToWholeGroups(selectedTabs);
  const tabs = await expandTabsToWholeSplitViews(groupedTabs);
  const entries = [];
  const seenGroupIds = new Set();
  const seenSplitViewIds = new Set();

  for (const tab of tabs) {
    if (tab.groupId === NO_GROUP_ID) {
      const pair = getSplitViewPair(tab, tabs);
      if (pair) {
        if (seenSplitViewIds.has(pair[0].splitViewId)) {
          continue;
        }
        seenSplitViewIds.add(pair[0].splitViewId);
        entries.push({
          type: "split",
          splitPair: {
            splitViewId: pair[0].splitViewId,
            tabIds: pair.map((pairTab) => pairTab.id)
          },
          index: pair[0].index
        });
      } else {
        entries.push({ type: "tab", tabId: tab.id, index: tab.index });
      }
      continue;
    }

    if (seenGroupIds.has(tab.groupId)) {
      continue;
    }
    seenGroupIds.add(tab.groupId);

    const groupTabs = tabs.filter(
      (groupTab) => groupTab.groupId === tab.groupId
    );
    const group = await chrome.tabGroups.get(tab.groupId);
    const splitPairs = getSplitViewPairs(groupTabs).map((pair) => ({
      splitViewId: pair[0].splitViewId,
      tabIds: pair.map((pairTab) => pairTab.id)
    }));
    entries.push({
      type: "group",
      group,
      tabIds: groupTabs.map((groupTab) => groupTab.id),
      splitPairs,
      index: groupTabs[0].index
    });
  }

  return entries.sort((left, right) => left.index - right.index);
}

async function moveWindowEntries(entries, windowId) {
  const movedGroups = [];
  const splitPairsBySplitViewId = new Map();
  for (const entry of entries) {
    const splitPairs = entry.type === "split"
      ? [entry.splitPair]
      : entry.splitPairs || [];
    for (const pair of splitPairs) {
      splitPairsBySplitViewId.set(pair.splitViewId, pair);
    }
  }
  const splitPairs = [...splitPairsBySplitViewId.values()];
  const unsplitPairs = [];
  try {
    for (const pair of splitPairs) {
      await chrome.tabs.unsplit(pair.splitViewId);
      unsplitPairs.push(pair);
    }

    for (const entry of entries) {
      if (entry.type === "tab") {
        await chrome.tabs.move(entry.tabId, { windowId, index: -1 });
        continue;
      }
      if (entry.type === "split") {
        await chrome.tabs.move(entry.splitPair.tabIds, {
          windowId,
          index: -1
        });
        continue;
      }

      const movedGroup = await chrome.tabGroups.move(entry.group.id, {
        windowId,
        index: -1
      });
      const groupId = movedGroup?.id ?? entry.group.id;
      const currentGroup = await chrome.tabGroups.get(groupId);
      const updates = {};
      if (currentGroup.title !== entry.group.title) {
        updates.title = entry.group.title || "";
      }
      if (currentGroup.color !== entry.group.color) {
        updates.color = entry.group.color;
      }
      if (currentGroup.collapsed !== entry.group.collapsed) {
        updates.collapsed = entry.group.collapsed;
      }
      if (Object.keys(updates).length > 0) {
        await chrome.tabGroups.update(groupId, updates);
      }
      movedGroups.push({
        ...currentGroup,
        ...updates,
        id: groupId,
        collapsed: entry.group.collapsed
      });
    }
  } finally {
    for (const pair of unsplitPairs) {
      await restoreSplitView(pair.tabIds);
    }
  }
  return movedGroups;
}

async function moveTabsToNewWindow() {
  const selectedTabs = sortTabs(await getOperationTabs());
  if (selectedTabs.length === 0) {
    return;
  }

  const entries = await createWindowMoveEntries(selectedTabs);
  const tabsToHighlight = await expandTabsToWholeSplitViews(selectedTabs);
  const newWindow = await chrome.windows.create({ focused: false });
  const placeholderTabs = await chrome.tabs.query({ windowId: newWindow.id });
  const movedGroups = await moveWindowEntries(entries, newWindow.id);
  if (placeholderTabs.length > 0) {
    await chrome.tabs.remove(placeholderTabs.map((tab) => tab.id));
  }

  await highlightTabsAndActivate(
    newWindow.id,
    tabsToHighlight.map((tab) => tab.id),
    selectedTabs.find((tab) => tab.active)?.id || selectedTabs[0].id
  );
  await preserveCollapsedGroups(movedGroups);
  await chrome.windows.update(newWindow.id, { focused: true });
}

async function moveTabsBetweenWindows(direction) {
  const activeTab = await getActiveTab();
  if (!activeTab) {
    return;
  }

  const windows = (await chrome.windows.getAll({ windowTypes: ["normal"] }))
    .sort((left, right) => left.id - right.id);
  if (windows.length < 2) {
    return;
  }
  const currentIndex = windows.findIndex((window) => window.id === activeTab.windowId);
  if (currentIndex < 0) {
    return;
  }

  const targetIndex =
    (currentIndex + direction + windows.length) % windows.length;
  const targetWindow = windows[targetIndex];

  const selectedTabs = sortTabs(await getOperationTabs());
  if (selectedTabs.length === 0) {
    return;
  }

  const entries = await createWindowMoveEntries(selectedTabs);
  const tabsToHighlight = await expandTabsToWholeSplitViews(selectedTabs);
  const movedGroups = await moveWindowEntries(entries, targetWindow.id);
  await highlightTabsAndActivate(
    targetWindow.id,
    tabsToHighlight.map((tab) => tab.id),
    selectedTabs.find((tab) => tab.active)?.id || selectedTabs[0].id
  );
  await preserveCollapsedGroups(movedGroups);
  await chrome.windows.update(targetWindow.id, { focused: true });
}


/* ==========================================================
 * COMMAND ROUTING & EVENT LISTENER
 * ========================================================== */

// Map manifest command names to their respective handler functions
const commandHandlers = {
  "00_display-popup": () => chrome.action.openPopup(),
  "01_focus-chrome": focusChrome,
  "02_duplicate-tab": duplicateTabs,
  "04_toggle-pin": togglePin,
  "09_cycle-previous": () => cycleTab(-1),
  "08_cycle-next": () => cycleTab(1),
  "11_highlight-left": () => highlightAdjacentTab(-1),
  "10_highlight-right": () => highlightAdjacentTab(1),
  "05_toggle-split-view": toggleSplitView,
  "13_move-previous": () => moveTabs(-1),
  "12_move-next": () => moveTabs(1),
  "06_group-tabs": groupTabs,
  "07_toggle-group-collapse": toggleGroupCollapse,
  "03_new-window": moveTabsToNewWindow,
  "15_move-window-previous": () => moveTabsBetweenWindows(-1),
  "14_move-window-next": () => moveTabsBetweenWindows(1)
};

chrome.commands.onCommand.addListener(async (command) => {
  const handler = commandHandlers[command];
  if (!handler) {
    console.warn(`Unknown Better Hotkeys command: ${command}`);
    return;
  }

  try {
    await handler();
  } catch (error) {
    console.error(`Better Hotkeys command failed: ${command}`, error);
  }
});