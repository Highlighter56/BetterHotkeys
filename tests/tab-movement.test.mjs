import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeActiveTabIntoSelection,
  planGroupCollapseStateUpdates,
  planCollapsedGroupCrossings,
  planTabBlockMoves
} from "../scripts/tab-movement.mjs";

function tab(id, index, groupId = -1) {
  return { id, index, groupId, pinned: false };
}

test("includes the active tab when it is missing from highlighted results", () => {
  const highlightedTabs = [
    tab(4, 3, 10)
  ];
  const activeTab = tab(5, 4, 10);
  activeTab.active = true;

  assert.deepEqual(
    mergeActiveTabIntoSelection(highlightedTabs, activeTab).map(({ id }) => id),
    [4, 5]
  );
});

test("does not duplicate the active tab when it is already highlighted", () => {
  const activeTab = tab(5, 4, 10);
  activeTab.active = true;

  assert.deepEqual(
    mergeActiveTabIntoSelection([tab(4, 3, 10), activeTab], activeTab)
      .map(({ id }) => id),
    [4, 5]
  );
});

test("restores moved groups to either expanded or collapsed state", () => {
  const expectedGroups = [
    { id: 10, collapsed: false },
    { id: 20, collapsed: true },
    { id: 30, collapsed: false }
  ];
  const currentGroups = [
    { id: 10, collapsed: true },
    { id: 20, collapsed: false },
    { id: 30, collapsed: false }
  ];

  assert.deepEqual(
    planGroupCollapseStateUpdates(expectedGroups, currentGroups),
    [
      { groupId: 10, collapsed: false },
      { groupId: 20, collapsed: true }
    ]
  );
});

test("fails explicitly if a group disappears before its state is restored", () => {
  assert.throws(
    () => planGroupCollapseStateUpdates([{ id: 10, collapsed: false }], []),
    /Tab group 10 no longer exists/
  );
});

test("keeps non-contiguous selected tabs in order when moving them right", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2),
    tab(4, 3),
    tab(5, 4)
  ];

  const plan = planTabBlockMoves(tabs, [1, 3], 3);

  assert.deepEqual(plan.tabIds, [2, 4, 5, 1, 3]);
  assert.deepEqual(applyMoves(tabs, plan.moves), plan.tabIds);
});

test("places a selected block before or after the remaining tabs", () => {
  const tabs = [tab(1, 0), tab(2, 1), tab(3, 2)];

  assert.deepEqual(planTabBlockMoves(tabs, [2], 0).tabIds, [2, 1, 3]);
  assert.deepEqual(planTabBlockMoves(tabs, [2], 3).tabIds, [1, 3, 2]);
});

test("keeps non-adjacent selected tabs in order when moving them left", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2),
    tab(4, 3),
    tab(5, 4)
  ];
  const plan = planTabBlockMoves(tabs, [2, 4], 0);

  assert.deepEqual(plan.tabIds, [2, 4, 1, 3, 5]);
  assert.deepEqual(applyMoves(tabs, plan.moves), plan.tabIds);
});

test("compacts a selection that begins at its final position", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2),
    tab(4, 3),
    tab(5, 4)
  ];

  assert.deepEqual(
    planTabBlockMoves(tabs, [1, 4, 5], 1).tabIds,
    [2, 1, 4, 5, 3]
  );
});

test("preserves order for adjacent selected tabs leaving a group to the right", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2, 10),
    tab(4, 3)
  ];
  const plan = planTabBlockMoves(tabs, [1, 2], 1);

  assert.deepEqual(plan.tabIds, [3, 1, 2, 4]);
  assert.deepEqual(applyMoves(tabs, plan.moves), plan.tabIds);
});

test("restores selection order if ungrouping changes tab positions", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1, 10),
    tab(3, 2, 10),
    tab(5, 3),
    tab(4, 4),
    tab(6, 5)
  ];
  const plan = planTabBlockMoves(tabs, [4, 5], 3);

  assert.deepEqual(plan.tabIds, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(applyMoves(tabs, plan.moves), plan.tabIds);
});

test("preserves order for three adjacent tabs leaving a group to the right", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2),
    tab(4, 3, 10),
    tab(5, 4)
  ];
  const plan = planTabBlockMoves(tabs, [1, 2, 3], 1);

  assert.deepEqual(plan.tabIds, [4, 1, 2, 3, 5]);
  assert.deepEqual(applyMoves(tabs, plan.moves), plan.tabIds);
});

test("keeps collapsed groups intact in the planned order", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2, 10),
    tab(4, 3, 10),
    tab(5, 4)
  ];

  assert.deepEqual(
    planTabBlockMoves(tabs, [1, 2], 2).tabIds,
    [3, 4, 1, 2, 5]
  );
});

test("moves one selected tab across the whole collapsed group", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1, 10),
    tab(3, 2, 10),
    tab(4, 3)
  ];

  assert.deepEqual(
    planCollapsedGroupCrossings(tabs, [10], [1], 1),
    [{ groupId: 10, tabIds: [1], targetIndex: 2, index: 1 }]
  );
});

test("moves a contiguous selected block across together", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2, 10),
    tab(4, 3, 10),
    tab(5, 4)
  ];

  assert.deepEqual(
    planCollapsedGroupCrossings(tabs, [10], [1, 2], 1),
    [{ groupId: 10, tabIds: [1, 2], targetIndex: 2, index: 2 }]
  );
});

test("only moves the adjacent selected tab when the overall selection is split", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1),
    tab(3, 2, 10),
    tab(4, 3, 10),
    tab(5, 4),
    tab(6, 5)
  ];

  assert.deepEqual(
    planCollapsedGroupCrossings(tabs, [10], [1, 2, 5], 1),
    [{ groupId: 10, tabIds: [2], targetIndex: 3, index: 2 }]
  );
});

test("moves an adjacent block left across a collapsed group", () => {
  const tabs = [
    tab(1, 0),
    tab(2, 1, 10),
    tab(3, 2, 10),
    tab(4, 3),
    tab(5, 4)
  ];

  assert.deepEqual(
    planCollapsedGroupCrossings(tabs, [10], [4, 5], -1),
    [{ groupId: 10, tabIds: [4, 5], targetIndex: 1, index: 1 }]
  );
});

test("does not cross into a group from pinned tabs", () => {
  const tabs = [
    { ...tab(1, 0), pinned: true },
    tab(2, 1, 10),
    tab(3, 2, 10)
  ];

  assert.deepEqual(
    planCollapsedGroupCrossings(tabs, [10], [1], 1),
    []
  );
});

function applyMoves(tabs, moves) {
  const ids = [...tabs]
    .sort((left, right) => left.index - right.index)
    .map((item) => item.id);
  for (const { tabId, index } of moves) {
    ids.splice(ids.indexOf(tabId), 1);
    ids.splice(index, 0, tabId);
  }
  return ids;
}
