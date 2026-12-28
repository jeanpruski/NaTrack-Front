import dayjs from "dayjs";

export function summarizeHeart(rows, sport) {
  const measured = rows
    .filter((r) => r.type === sport && Number.isFinite(r.bpm) && r.bpm > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!measured.length) return null;
  const mean = (group) => group.reduce((sum, row) => sum + row.bpm, 0) / group.length;
  const pace = (r) => (r.duration_s * 1000) / r.distance;
  const timed = sport === "strength" ? [] : measured.filter((r) => r.distance > 0 && r.duration_s > 0);
  const paces = timed.map(pace).sort((a, b) => a - b);
  const middle = Math.floor(paces.length / 2);
  const median = paces.length ? (paces[middle] + paces[Math.floor((paces.length - 1) / 2)]) / 2 : null;
  const comparable =
    sport === "strength" ? measured : timed.filter((r) => Math.abs(pace(r) - median) <= median * 0.05);
  const stamp = (row) => Date.parse(row.date);
  const midpoint = (stamp(measured[0]) + stamp(measured.at(-1))) / 2;
  const first = comparable.filter((r) => stamp(r) <= midpoint);
  const last = comparable.filter((r) => stamp(r) > midpoint);
  const group = (list) => ({
    count: list.length,
    start: list[0].date,
    end: list.at(-1).date,
    bpm: mean(list),
  });
  return {
    measured,
    mean: mean(measured),
    peak: Math.max(...measured.map((r) => r.peak || 0)),
    median,
    comparison: first.length >= 3 && last.length >= 3 ? { first: group(first), last: group(last) } : null,
  };
}

export function heartSeries(measured) {
  if (!measured.length) return [];
  const first = dayjs(measured[0].date);
  const last = dayjs(measured.at(-1).date);
  const span = last.diff(first, "day");
  const unit = span < 14 ? "day" : span < 100 ? "week" : span < 730 ? "month" : "year";
  const start = first.startOf(unit);
  const end = last.startOf(unit);
  const bins = [];
  for (let date = start; !date.isAfter(end); date = date.add(1, unit)) {
    const title =
      unit === "week"
        ? "Semaine du " + date.format("D MMM YYYY")
        : date.format(unit === "month" ? "MMMM YYYY" : unit === "year" ? "YYYY" : "D MMM YYYY");
    bins.push({
      title,
      count: 0,
      sum: 0,
      bpm: null,
      label: date.format(
        unit === "month"
          ? start.year() === end.year()
            ? "MMM"
            : "MMM YY"
          : unit === "year"
            ? "YYYY"
            : "D MMM",
      ),
    });
  }
  for (const row of measured) {
    const bin = bins[dayjs(row.date).startOf(unit).diff(start, unit)];
    bin.sum += row.bpm;
    bin.count++;
    bin.bpm = bin.sum / bin.count;
  }
  return bins;
}
