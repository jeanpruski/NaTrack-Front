export function toCSV(rows) {
  return [
    ["Date", "Métrage (m)", "Type", "Durée (s)", "Vitesse (km/h)", "ID Strava"],
    ...rows.map((r) => [
      r.date,
      r.type === "strength" ? "" : r.distance,
      r.type,
      r.duration_s,
      r.type !== "strength" && r.duration_s ? ((r.distance * 3.6) / r.duration_s).toFixed(2) : "",
      r.strava_activity_id,
    ]),
  ]
    .map((row) => row.map((field) => `"${String(field ?? "").replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
}

export function downloadCSV(filename, rows) {
  const blob = new Blob(["\uFEFF" + toCSV(rows)], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
