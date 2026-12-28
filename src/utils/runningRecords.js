import { distanceLabel, duration } from "./appUtils";

const targets = [5000, 10000, 21097.5, 42195];
const label = (m) => (m === 21097.5 ? "Semi-marathon" : m === 42195 ? "Marathon" : distanceLabel(m));

function measuredTime(row, meters) {
  const seconds = row.run_efforts?.[meters];
  return row.type === "run" &&
    row.distance >= Math.floor(meters) &&
    Number.isSafeInteger(seconds) &&
    seconds > 0
    ? seconds
    : null;
}

export function sessionEfforts(row) {
  return targets.flatMap((meters) => {
    const seconds = measuredTime(row, meters);
    return seconds ? [{ title: label(meters), value: duration(seconds) }] : [];
  });
}

export function runningRecords(rows) {
  return targets.flatMap((meters) => {
    let best;
    let nearby;
    for (const row of rows) {
      if (row.type !== "run") continue;
      const measured = measuredTime(row, meters);
      // Un semi peut être enregistré en mètres entiers. Ne jamais extrapoler à partir de l'allure.
      const exact = Math.abs(row.distance - meters) <= 0.5;
      const seconds = measured ?? (exact ? row.duration_s : null);
      if (seconds > 0 && (!best || seconds < best.seconds)) best = { row, seconds };
      // Conserver un repère de séance à sa distance réelle si aucun chrono précis n'existe.
      if (
        !best &&
        row.distance >= meters &&
        row.distance <= meters * 1.015 &&
        row.duration_s > 0 &&
        (!nearby || row.duration_s < nearby.duration_s)
      ) {
        nearby = row;
      }
    }
    if (best) return [{ row: best.row, title: label(meters), value: duration(best.seconds) }];
    return nearby
      ? [{ row: nearby, title: distanceLabel(nearby.distance), value: duration(nearby.duration_s) }]
      : [];
  });
}
