import React, { useMemo } from "react";
import dayjs from "dayjs";
import { CalendarRange } from "lucide-react";
import { dateKey, distanceLabel, duration, number, plural } from "../utils/appUtils";

const weekdays = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function weeklyRhythm(rows, period, today = dateKey(new Date())) {
  const end = period.to && period.to < today ? period.to : today;
  const sessions = rows.filter((s) => (!period.from || s.date >= period.from) && s.date <= end);
  if (!sessions.length) return null;

  const start = period.from || sessions.reduce((first, s) => s.date < first ? s.date : first, end);
  // Les semaines civiles, même partielles ou sans activité, comptent dans la moyenne.
  const monday = dayjs(start).startOf("week");
  const weeks = dayjs(end).startOf("week").diff(monday, "week") + 1;
  const active = new Set();
  const days = Array(7).fill(0);
  let distance = 0;
  let seconds = 0;
  for (const session of sessions) {
    const date = dayjs(session.date);
    days[(date.day() + 6) % 7]++;
    active.add(date.startOf("week").diff(monday, "week"));
    distance += session.distance || 0;
    seconds += session.duration_s || 0;
  }
  let longest = 0;
  for (const week of active) {
    if (active.has(week - 1)) continue;
    let consecutive = 1;
    while (active.has(week + consecutive)) consecutive++;
    longest = Math.max(longest, consecutive);
  }
  return {
    start, end, days, weeks, longest, activeWeeks: active.size,
    frequency: sessions.length / weeks,
    weeklyMeters: Math.round(distance / weeks),
    weeklySeconds: Math.round(seconds / weeks),
  };
}

export function WeeklyRhythm({ rows, period, byTime }) {
  const rhythm = useMemo(() => weeklyRhythm(rows, period), [rows, period]);
  if (!rhythm) return null;
  const { start, end, days, weeks, longest, activeWeeks, frequency, weeklyMeters, weeklySeconds } = rhythm;
  const peak = Math.max(...days);
  const startFormat = start.slice(0, 4) === end.slice(0, 4) ? "D MMM" : "D MMM YYYY";
  return (
    <section className="panel rhythm" aria-label="Rythme hebdomadaire">
      <div className="panel-head">
        <h2><CalendarRange />Rythme hebdomadaire</h2>
        <small>{dayjs(start).format(startFormat)} – {dayjs(end).format("D MMM YYYY")}</small>
      </div>
      <div className="rhythm-content">
        <dl>
          <div>
            <dt>Séances par semaine</dt>
            <dd>{frequency < 0.1 ? "< 0,1" : number(frequency, 1)}</dd>
          </div>
          <div>
            <dt>{byTime ? "Durée par semaine" : "Distance par semaine"}</dt>
            <dd>{byTime ? duration(weeklySeconds, true) : distanceLabel(weeklyMeters)}</dd>
          </div>
          <div>
            <dt>Semaines actives</dt>
            <dd>{activeWeeks} <span>/ {weeks}</span></dd>
          </div>
          <div>
            <dt>Meilleure série</dt>
            <dd>{plural(longest, "semaine")}</dd>
          </div>
        </dl>
        <figure>
          <figcaption>Séances par jour de la semaine</figcaption>
          <ul className="weekday-bars">
            {days.map((count, index) => (
              <li key={weekdays[index]} className={count === peak ? "peak" : undefined}>
                <span className="sr-only">{weekdays[index]}, {plural(count, "séance")}</span>
                <strong aria-hidden="true">{count}</strong>
                <div aria-hidden="true"><i style={{ height: `${100 * count / peak}%` }} /></div>
                <small aria-hidden="true">{weekdays[index].slice(0, 3)}</small>
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}
