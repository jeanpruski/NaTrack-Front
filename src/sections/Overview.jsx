import React, { useMemo, useState } from "react";
import { Trophy } from "lucide-react";
import dayjs from "dayjs";
import { dateKey, duration, number, sports, types, plural } from "../utils/appUtils";

function chartValue(row, byTime, count) {
  if (count) return 1;
  if (byTime) return row.duration_s || 0;
  return row.type === "strength" ? 0 : row.distance / 1000;
}

export function chartData(rows, period, unit, byTime = false, count = false) {
  const from = dayjs(period.from || rows[rows.length - 1]?.date).startOf(unit);
  const to = dayjs(period.to || rows[0]?.date).startOf(unit);
  if (!from.isValid() || !to.isValid() || from.isAfter(to)) return [];
  const bins = new Map();
  for (let cursor = from; !cursor.isAfter(to); cursor = cursor.add(1, unit)) {
    const key = cursor.format("YYYY-MM-DD");
    bins.set(key, {
      key,
      firstId: null,
      label: cursor.format(
        { day: "DD", week: "D MMM", month: from.year() === to.year() ? "MMM" : "MMM YY", year: "YYYY" }[unit],
      ),
      title:
        (unit === "week" ? "Semaine du " : "") +
        cursor.format(unit === "year" ? "YYYY" : unit === "month" ? "MMMM YYYY" : "D MMMM YYYY"),
      ...Object.fromEntries(types.map((type) => [type, 0])),
    });
  }
  for (const row of rows) {
    const bin = bins.get(dayjs(row.date).startOf(unit).format("YYYY-MM-DD"));
    if (!bin) continue;
    bin.firstId ??= row.id;
    bin[row.type] += chartValue(row, byTime, count);
  }
  return Array.from(bins.values());
}

const measures = { distance: "Distance", time: "Durée", count: "Séances" };
const units = { day: "Jour", week: "Semaine", month: "Mois", year: "Année" };
const titles = {
  day: "Jour après jour",
  week: "De semaine en semaine",
  month: "De mois en mois",
  year: "Année après année",
};

function bestPeriodLabel(key, unit, period) {
  if (unit === "month") return dayjs(key).format("MMMM YYYY");
  const start = dayjs(period.from && period.from > key ? period.from : key);
  const sunday = dayjs(key).add(6, "day");
  const end = period.to && sunday.isAfter(period.to, "day") ? dayjs(period.to) : sunday;
  if (start.isSame(end, "day")) return start.format("D MMM YYYY");
  return start.format(start.isSame(end, "month") ? "D" : "D MMM") + " – " + end.format("D MMM YYYY");
}

function Switch({ label, options, names, selected, change }) {
  return (
    <div className="volume-metric" role="group" aria-label={label}>
      {options.map((key) => (
        <button key={key} aria-pressed={key === selected} onClick={() => change(key)}>
          {names[key]}
        </button>
      ))}
    </div>
  );
}

export function VolumeChart({ rows, period, byTime, onMonth, mode }) {
  const [picked, setPicked] = useState("");
  const [measure, setMeasure] = useState(byTime ? "time" : "distance");
  const [focus, setFocus] = useState(null);
  const span = dayjs(period.to || rows[0]?.date).diff(dayjs(period.from || rows.at(-1)?.date), "day");
  const choices = [...(span < 95 ? ["day"] : []), "week", "month", ...(span > 365 ? ["year"] : [])];
  const unit = choices.includes(picked) ? picked : span < 40 ? "day" : span < 150 ? "week" : "month";
  const time = measure === "time" || (byTime && measure === "distance");
  const count = measure === "count";
  const data = useMemo(() => chartData(rows, period, unit, time, count), [rows, period, unit, time, count]);
  const sum = (bin) => types.reduce((n, type) => n + bin[type], 0);
  const totals = types
    .map((type) => [type, data.reduce((n, bin) => n + bin[type], 0)])
    .filter(([, n]) => n > 0);
  const max = Math.max(0, ...data.map(sum));
  // Garder tout l’axe, mais ne compter que les périodes commencées, même vides.
  const today = dateKey(dayjs());
  const average = useMemo(() => {
    if (period.from > today) return 0;
    const started = data.filter(bin => bin.key <= today).length;
    if (!started) return 0;
    const total = rows.reduce((value, row) => {
      if (row.date > today || (period.from && row.date < period.from) || (period.to && row.date > period.to)) return value;
      return value + chartValue(row, time, count);
    }, 0);
    return total / started;
  }, [data, rows, period, today, time, count]);
  const averageUnit = { day: "jour", week: "semaine", month: "mois", year: "année" }[unit];
  const bestTitle = unit === "week" ? "Meilleure semaine" : "Meilleur mois";
  const peaks =
    types.includes(mode) && max > 0 && ["week", "month"].includes(unit)
      ? data.filter((bin) => Math.abs(sum(bin) - max) < 1e-9)
      : [];
  const best = peaks.at(-1);
  const barLabel = (n) =>
    time && n >= 3600
      ? Math.floor(n / 3600) + "h" + String(Math.floor(n / 60) % 60).padStart(2, "0")
      : compact(n);
  const compact = (n) => (count ? n : time ? duration(n, true) : number(n, 2));
  const format = (n) => (count ? plural(n, "séance") : time ? duration(n) : number(n, 2) + " km");
  const stride = data.length > 12 ? Math.ceil(data.length / 6) : 1;
  const dense = data.length > 12;
  const active = data[focus];
  const color = (type) => ({ backgroundColor: sports[type].color });
  return (
    <article className="report-chart">
      <div className="report-title">
        <h3>{titles[unit]}</h3>
        <Switch label="Regroupement" options={choices} names={units} selected={unit} change={value => { setFocus(null); setPicked(value); }} />
        <Switch
          label="Mesure du graphique"
          options={byTime ? ["time", "count"] : Object.keys(measures)}
          names={measures}
          selected={time ? "time" : measure}
          change={value => { setFocus(null); setMeasure(value); }}
        />
      </div>
      <div className="legend">
        {totals.map(([type, n]) => (
          <span key={type}>
            <i style={color(type)} />
            {sports[type].label}
            <b>{time ? compact(n) : format(n)}</b>
          </span>
        ))}
        {average > 0 && (
          <span className="chart-average" title="Périodes commencées, y compris celle en cours et celles sans séance">
            Moyenne par {averageUnit}
            <b>{time ? duration(Math.round(average)) : count ? number(average) + (average > 1 ? " séances" : " séance") : format(average)}</b>
          </span>
        )}
        {best && (
          <span className="chart-best" role="status">
            <Trophy size={15} aria-hidden />
            {bestTitle}
            <b>{bestPeriodLabel(best.key, unit, period)}</b>
            <strong>{format(max)}</strong>
            {peaks.length > 1 && <span>+ {peaks.length - 1} ex æquo</span>}
          </span>
        )}
      </div>
      {!max ? (
        <div className="empty">
          {!rows.length ? "Aucune séance sur cette période." : "Aucune durée renseignée."}
        </div>
      ) : (
        <div className="report-plot"
          onMouseMove={event => {
            const plot = event.currentTarget;
            plot.style.setProperty("--pointer-x", event.clientX - plot.getBoundingClientRect().left + "px");
          }}
          onMouseLeave={event => {
            event.currentTarget.style.removeProperty("--pointer-x");
            setFocus(null);
          }}
          onKeyDown={event => event.currentTarget.style.removeProperty("--pointer-x")}
        >
          {average > 0 && <div aria-hidden="true" className="average-line" style={{ bottom: 100 * average / max + "%" }} />}
          <div key={unit} className={"report-bars" + (dense ? " dense" : "")}>
            {data.map((bin, i) => {
              const total = sum(bin);
              const tick =
                unit === "week" && dense
                  ? dayjs(i === 0 && period.from ? period.from : bin.key).format("DD/MM")
                  : bin.label;
              const parts = types.filter((type) => bin[type] > 0);
              const detail = parts.map((type) => sports[type].label + " " + format(bin[type])).join(", ");
              return (
                <button
                  key={bin.key}
                  className={peaks.includes(bin) ? "peak chart-winner" : total === max ? "peak" : ""}
                  aria-label={[bin.title, total && format(total), detail, peaks.includes(bin) && bestTitle]
                    .filter(Boolean)
                    .join(" · ")}
                  disabled={!total}
                  data-highlight={active && sum(active) > 0 ? i === focus : undefined}
                  onMouseEnter={() => setFocus(i)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setFocus(null);
                  }}
                  onClick={() => (unit === "month" && onMonth ? onMonth(bin.firstId) : setFocus(i))}
                >
                  {!dense && total > 0 && <small>{barLabel(total)}</small>}
                  <i style={{ "--bin": i / data.length, height: (100 * total) / max + "%" }}>
                    {parts.map((type) => (
                      <em key={type} style={{ ...color(type), height: (100 * bin[type]) / total + "%" }} />
                    ))}
                  </i>
                  {i % stride === 0 && <span>{tick}</span>}
                </button>
              );
            })}
          </div>
          {active && sum(active) > 0 && (
            <div
              className="chart-tip"
              style={{ "--bar-x": ((focus + 0.5) * 100) / data.length + "%" }}
            >
              <strong>{active.title}</strong>
              {types
                .filter((type) => active[type] > 0)
                .map((type) => (
                  <div key={type}>
                    <i style={color(type)} />
                    {sports[type].label}
                    <b>{format(active[type])}</b>
                  </div>
                ))}
              {totals.length > 1 && (
                <div>
                  Total<b>{format(sum(active))}</b>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
