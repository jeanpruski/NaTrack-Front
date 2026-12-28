// Conserver ensemble les activités qui peuvent viser la même saisie manuelle.
export function* importBatches(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.date + ":" + row.type;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  let batch = [];
  for (const group of groups.values()) {
    if (batch.length && batch.length + group.length > 200) {
      yield { batch };
      batch = [];
    }
    if (group.length > 200) {
      for (let i = 0; i < group.length; i += 200) {
        yield { batch: group.slice(i, i + 200), requireReview: true };
      }
    } else batch.push(...group);
  }
  if (batch.length) yield { batch };
}
