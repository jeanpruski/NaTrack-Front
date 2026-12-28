import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Clock3,
  Gauge,
  Route,
  UsersRound,
  ChartColumn,
  ChevronDown,
  CalendarDays,
  Dumbbell,
} from "lucide-react";
import dayjs from "dayjs";
import { duration, number, speed, sports, types, landTypes, distanceTypes, km } from "../utils/appUtils";

export function Summary({ rows, stats, profile, byTime }) {
  const average = rows.length ? Math.round(stats.seconds / rows.length) : 0;
  const coverage =
    stats.timedCount < rows.length
      ? `Durée renseignée pour ${stats.timedCount} sur ${rows.length}`
      : "Toutes les séances sont chronométrées";
  return (
    <section className="summary" aria-label="Bilan de la période">
      <div className="summary-data">
        <div className="summary-title">
          {byTime ? (
            <>
              <Dumbbell size={19} />
              Temps de renforcement
            </>
          ) : (
            <>
              <Route size={19} />
              Distance totale
            </>
          )}
        </div>
        <div className="total">
          {byTime ? (
            stats.seconds ? (
              duration(stats.seconds, true)
            ) : (
              "0 min"
            )
          ) : (
            <>
              {number(stats.total / 1000, stats.total < 1000 ? 3 : 2)} <span>km</span>
            </>
          )}
        </div>
        <div className="summary-stats">
          <div>
            <Activity />
            <strong>{rows.length}</strong>
            <span>Séance{rows.length !== 1 ? "s" : ""}</span>
          </div>
          <div title={coverage}>
            <Clock3 />
            <strong>{duration(byTime ? average : stats.seconds, true)}</strong>
            <span>{byTime ? "Durée moyenne" : "Durée cumulée"}</span>
          </div>
          {profile && byTime ? (
            <div>
              <CalendarDays />
              <strong>{stats.days.size}</strong>
              <span>Jours actifs</span>
            </div>
          ) : profile ? (
            <div title="Vitesse des courses, marches et nages chronométrées">
              <Gauge />
              <strong>{speed(stats.timedMeters, stats.distanceSeconds)}</strong>
              <span>Vitesse moy.</span>
            </div>
          ) : (
            <div>
              <UsersRound />
              <strong>{stats.athletes.size}</strong>
              <span>{stats.athletes.size === 1 ? "Athlète actif" : "Athlètes actifs"}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const units = { day: "Par jour", week: "Par semaine", month: "Par mois", year: "Par an" };

export function chartData(rows, period, unit, byTime = false) {
  const from = dayjs(period.from || rows[rows.length - 1]?.date).startOf(unit);
  const to = dayjs(period.to || rows[0]?.date).startOf(unit);
  if (!from.isValid() || !to.isValid() || from.isAfter(to)) return [];
  const bins = new Map();
  for (let cursor = from; !cursor.isAfter(to); cursor = cursor.add(1, unit)) {
    const key = cursor.format("YYYY-MM-DD");
    bins.set(key, {
      key,
      label: cursor.format(
        { day: "DD", week: "D MMM", month: from.year() === to.year() ? "MMM" : "MMM YY", year: "YYYY" }[unit]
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
    if (byTime) bin[row.type] += row.duration_s || 0;
    else if (row.type !== "strength") bin[row.type] += row.distance / 1000;
  }
  return Array.from(bins.values());
}

function VolumeBars({ data, shown, unit, byTime }) {
  const format = (value) => (byTime ? (value ? duration(value) : "0 min") : `${number(value, 3)} km`);
  const [focus, setFocus] = useState(null);
  const [width, setWidth] = useState(300);
  const plot = useRef(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, []);
  const max = Math.max(0.001, ...data.map((d) => shown.reduce((total, key) => total + d[key], 0)));
  const scale = 10 ** Math.floor(Math.log10(max / 4));
  const step = byTime
    ? [1, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1200, 1800, 3600, 7200, 18000, 36000].find(
        (s) => s * 4 >= max
      ) || Math.ceil(max / 14400) * 3600
    : Math.ceil(max / (4 * scale)) * scale;
  const tick = (n) => {
    if (!byTime) return max < 1 ? `${number(n * step * 1000, 2)} m` : `${number(n * step)} km`;
    if (step < 60) return `${n * step} s`;
    return step < 3600 ? `${(n * step) / 60} min` : `${(n * step) / 3600} h`;
  };
  const stride = Math.max(1, Math.ceil((data.length * (unit === "day" ? 33 : 68)) / width));
  const selected = data[focus];
  const visibleSports = (bin) => shown.filter((key) => bin?.[key] > 0);
  const active = visibleSports(selected);
  const left = ((focus + 0.5) * 100) / data.length;
  return (
    <div className={byTime ? "chart time-chart" : "chart"} onMouseLeave={() => setFocus(null)}>
      <div className="plot" ref={plot}>
        {[0, 1, 2, 3, 4].map((n) => (
          <div key={n} className="gridline" style={{ bottom: `${n * 25}%` }}>
            <span>{tick(n)}</span>
          </div>
        ))}
        {data.map((d, index) => {
          const label = visibleSports(d).map((key) => `${sports[key].label} ${format(d[key])}`).join(", ")
            || (byTime ? "Aucune durée renseignée" : "Aucune distance");
          return (
            <button
              key={d.key}
              className="bar"
              aria-label={`${d.title}, ${label}`}
              onMouseEnter={() => setFocus(index)}
              onFocus={() => setFocus(index)}
              onClick={() => setFocus(index)}
              onBlur={() => setFocus(null)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setFocus(null);
              }}
            >
              {shown.map(
                (key) =>
                  d[key] > 0 && (
                    <span
                      key={key}
                      style={{
                        height: `${(d[key] * 25) / step}%`,
                        backgroundColor: sports[key].color,
                      }}
                    />
                  )
              )}
              {index % stride === 0 && <small>{d.label}</small>}
            </button>
          );
        })}
        {active.length > 0 && (
          <div className="chart-tip" style={{ left: `clamp(84px, ${left}%, 100% - 84px)` }}>
            <strong>{selected.title}</strong>
            {active.map((key) => (
              <div key={key}>
                <i style={{ background: sports[key].color }} />
                {sports[key].label}
                <b>{format(selected[key])}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function VolumeChart({ rows, stats, period, mode, byTime }) {
  const [timeSelected, setTimeSelected] = useState(false);
  const mixed = mode === "all" && stats.strength > 0 && stats.distanceCount > 0;
  const showTime = byTime || (mixed && timeSelected);
  const span = dayjs(period.to || rows[0]?.date).diff(
    dayjs(period.from || rows[rows.length - 1]?.date),
    "day"
  );
  const options = Object.keys(units).filter(
    (u) => ({ day: span < 95, week: span < 450, month: span > 31 && span < 3650, year: span > 365 })[u]
  );
  const [picked, setPicked] = useState("");
  const unit = options.includes(picked)
    ? picked
    : span < 40
      ? "day"
      : span < 150
        ? "week"
        : options[0] === "year"
          ? "year"
          : "month";
  const data = useMemo(() => chartData(rows, period, unit, showTime), [rows, period, unit, showTime]);
  const shown = byTime ? ["strength"] : mode === "land" ? landTypes
    : mode === "all" ? (showTime ? types : distanceTypes) : [mode];
  return (
    <section className="panel volume">
      <div className="panel-head">
        {mixed ? (
          <div className="volume-metric" role="group" aria-label="Mesure du graphique">
            <button aria-pressed={!showTime} onClick={() => setTimeSelected(false)}>
              Distance
            </button>
            <button aria-pressed={showTime} onClick={() => setTimeSelected(true)}>
              Durée
            </button>
          </div>
        ) : (
          <h2>
            <ChartColumn />
            {showTime ? "Durée cumulée" : "Distance parcourue"}
          </h2>
        )}
        <label className="period small">
          {units[unit]}
          <ChevronDown size={14} />
          <select
            aria-label={showTime ? "Regrouper les durées" : "Regrouper les distances"}
            value={unit}
            onChange={(e) => setPicked(e.target.value)}
          >
            {options.map((key) => (
              <option key={key} value={key}>
                {units[key]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={showTime && mixed ? "legend all-durations" : "legend"}>
        {shown.map((key) => (
          <span key={key}>
            <i style={{ background: sports[key].color }} />
            {sports[key].label}
            <b>{showTime ? duration(stats.secondsByType[key], true) : `${km(stats[key])} km`}</b>
          </span>
        ))}
      </div>
      {!rows.length ? (
        <div className="empty">Aucune séance sur cette période.</div>
      ) : (
        <VolumeBars data={data} shown={shown} unit={unit} byTime={showTime} />
      )}
    </section>
  );
}
