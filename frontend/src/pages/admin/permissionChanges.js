// 比較儲存當時的角色、服務代碼。只有顯示名稱取自目前的清單。
export function permissionChanges(entry, roleNames, serviceNames) {
  const before = entry.before_state || {};
  const after = entry.after_state;
  const changes = [];
  function add(label, from, to) {
    if (from !== to) changes.push({ label, from: from || "無", to: to || "無" });
  }
  function compareSet(previous = [], current = [], label, names, enabled, disabled) {
    const oldSet = new Set(previous);
    const newSet = new Set(current);
    for (const key of new Set([...previous, ...current])) {
      const name = names.get(key) || key;
      add(label + " · " + name, oldSet.has(key) ? enabled : disabled, newSet.has(key) ? enabled : disabled);
    }
  }
  add("角色名稱", before.label, after.label);
  if (before.description || after.description) add("說明", before.description, after.description);
  compareSet(before.roles, after.roles, "角色", roleNames, "已指派", "未指派");
  compareSet(before.ranges, after.ranges, "服務", serviceNames, "已開放", "未開放");

  const overrides = (items = []) => new Map(items.map((item) =>
    [item.name, item.allowed ? "個人加開" : "個人停用"]));
  const from = overrides(before.overrides);
  const to = overrides(after.overrides);
  for (const key of new Set([...from.keys(), ...to.keys()])) {
    add(serviceNames.get(key) || key, from.get(key) || "跟隨角色", to.get(key) || "跟隨角色");
  }
  return changes;
}
