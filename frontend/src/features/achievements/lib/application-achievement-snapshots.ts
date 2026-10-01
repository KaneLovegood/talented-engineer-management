export function preferApplicationAchievementSnapshots<T extends { id: string }>(input: {
  fromSnapshot: (id: string, item: Record<string, unknown>) => T;
  items: Array<Record<string, unknown>>;
  rawAchievements: T[];
}): T[] {
  const snapshots = new Map<string, T>();
  for (const item of input.items) {
    const id = item.sourceAchievementId;
    if (typeof id === 'string' && id) {
      snapshots.set(id, input.fromSnapshot(id, item));
    }
  }

  const result = input.rawAchievements.map((achievement) => {
    const snapshot = snapshots.get(achievement.id);
    if (snapshot) {
      snapshots.delete(achievement.id);
      return snapshot;
    }
    return achievement;
  });
  result.push(...snapshots.values());
  return result;
}
