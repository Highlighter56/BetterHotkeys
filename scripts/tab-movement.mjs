export function mergeActiveTabIntoSelection(selectedTabs, activeTab) {
  const tabsById = new Map(
    selectedTabs
      .filter((tab) => Number.isInteger(tab.id))
      .map((tab) => [tab.id, tab])
  );
  if (Number.isInteger(activeTab?.id)) {
    tabsById.set(activeTab.id, activeTab);
  }

  return [...tabsById.values()].sort(
    (left, right) => left.index - right.index
  );
}

export function planGroupCollapseStateUpdates(expectedGroups, currentGroups) {
  const currentGroupsById = new Map(
    currentGroups.map((group) => [group.id, group])
  );
  const updates = [];

  for (const expectedGroup of expectedGroups) {
    const currentGroup = currentGroupsById.get(expectedGroup.id);
    if (!currentGroup) {
      throw new Error(`Tab group ${expectedGroup.id} no longer exists.`);
    }
    if (currentGroup.collapsed !== expectedGroup.collapsed) {
      updates.push({
        groupId: expectedGroup.id,
        collapsed: expectedGroup.collapsed
      });
    }
  }

  return updates;
}

export function planTabBlockMoves(tabs, tabIds, targetIndex) {
  if (!Number.isInteger(targetIndex)) {
    throw new TypeError("Tab block target index must be an integer.");
  }

  const sortedTabs = [...tabs].sort((left, right) => left.index - right.index);
  const selectedIds = new Set(tabIds);
  const tabsById = new Map(sortedTabs.map((tab) => [tab.id, tab]));
  const selectedTabs = tabIds.map((tabId) => tabsById.get(tabId));
  if (selectedTabs.length !== selectedIds.size) {
    throw new Error("Every tab in a move block must exist in the target window.");
  }
  if (selectedTabs.some((tab) => !tab)) {
    throw new Error("Every tab in a move block must exist in the target window.");
  }

  const remainingTabs = sortedTabs.filter((tab) => !selectedIds.has(tab.id));
  const insertionIndex = Math.max(
    0,
    Math.min(targetIndex, remainingTabs.length)
  );
  const targetTabIds = [
    ...remainingTabs.slice(0, insertionIndex),
    ...selectedTabs,
    ...remainingTabs.slice(insertionIndex)
  ].map((tab) => tab.id);
  const targetSelectedIds = targetTabIds.filter((tabId) =>
    selectedIds.has(tabId)
  );
  const targetStart = targetTabIds.indexOf(targetSelectedIds[0]);
  const currentStart = selectedTabs[0]?.index ?? -1;
  const moveOrder = targetStart > currentStart
    ? [...targetSelectedIds].reverse()
    : targetSelectedIds;
  const currentTabIds = sortedTabs.map((tab) => tab.id);
  const moves = [];

  while (currentTabIds.some((tabId, index) => tabId !== targetTabIds[index])) {
    const moveCountBeforePass = moves.length;
    for (const tabId of moveOrder) {
      const targetPosition = targetTabIds.indexOf(tabId);
      const currentPosition = currentTabIds.indexOf(tabId);
      if (currentPosition === targetPosition) {
        continue;
      }

      currentTabIds.splice(currentPosition, 1);
      currentTabIds.splice(targetPosition, 0, tabId);
      moves.push({ tabId, index: targetPosition });
    }

    if (
      moves.length === moveCountBeforePass ||
      moves.length > sortedTabs.length ** 2
    ) {
      throw new Error("Unable to create the requested tab block order.");
    }
  }

  return { tabIds: targetTabIds, moves };
}

export function planCollapsedGroupCrossings(
  tabs,
  collapsedGroupIds,
  selectedTabIds,
  direction
) {
  if (direction !== -1 && direction !== 1) {
    throw new TypeError("Tab movement direction must be -1 or 1.");
  }

  const sortedTabs = [...tabs].sort((left, right) => left.index - right.index);
  const selectedIds = new Set(selectedTabIds);
  const selectedTabs = sortedTabs.filter((tab) => selectedIds.has(tab.id));
  const isSelectionContiguous = selectedTabs.length > 0 &&
    selectedTabs[selectedTabs.length - 1].index -
      selectedTabs[0].index + 1 === selectedTabs.length;
  const moves = [];

  for (const groupId of collapsedGroupIds) {
    const groupTabs = sortedTabs.filter((tab) => tab.groupId === groupId);
    if (groupTabs.length === 0) {
      continue;
    }

    const groupStart = groupTabs[0].index;
    const groupEnd = groupTabs[groupTabs.length - 1].index;
    const groupEdge = direction > 0 ? groupStart - 1 : groupEnd + 1;
    const block = [];
    let nextIndex = groupEdge;

    while (true) {
      const tab = sortedTabs.find((candidate) => candidate.index === nextIndex);
      if (
        !tab ||
        !selectedIds.has(tab.id) ||
        tab.groupId !== -1 ||
        tab.pinned !== groupTabs[0].pinned
      ) {
        break;
      }

      block.push(tab);
      if (!isSelectionContiguous) {
        break;
      }
      nextIndex -= direction;
    }

    if (block.length === 0) {
      continue;
    }

    block.sort((left, right) => left.index - right.index);
    moves.push({
      groupId,
      tabIds: block.map((tab) => tab.id),
      targetIndex: direction > 0
        ? groupEnd + 1 - block.length
        : groupStart,
      index: groupStart
    });
  }

  return moves.sort((left, right) => (
    direction > 0
      ? right.index - left.index
      : left.index - right.index
  ));
}
