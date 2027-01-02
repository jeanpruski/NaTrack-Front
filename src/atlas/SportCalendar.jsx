import React, { useEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { ArrowUpRight } from "lucide-react";
import { dateKey, plural, sports, types } from "../utils/appUtils";

function SportDay({ date, rows = [], onDay, annual, column, current }) {
  const disciplines = types.filter((type) => rows.some((row) => row.type === type));
  const names = disciplines.map((type) => sports[type].label).join(", ");
  const description = [current && "Aujourd’hui", date.format("dddd D MMMM YYYY"), plural(rows.length, "séance"), names]
    .filter(Boolean)
    .join(" · ");
  const colors = disciplines.map((type, i) => {
    const step = 100 / disciplines.length;
    return sports[type].color + " " + i * step + "% " + (i + 1) * step + "%";
  });
  const background =
    colors.length > 1
      ? "linear-gradient(90deg, " + colors.join(", ") + ")"
      : disciplines.length
        ? sports[disciplines[0]].color
        : undefined;
  return (
    <button
      type="button"
      className="sport-day"
      disabled={!rows.length}
      title={description}
      aria-label={description}
      aria-current={current ? "date" : undefined}
      style={{ background, "--week": column }}
      onClick={() => onDay(rows)}
    >
      {current && <img className="today-oval" src="/na-null.png" alt="" />}
      {!annual && date.date()}
    </button>
  );
}

export function SportCalendar({ items, label, onDay, visit, annual }) {
  const scroller = useRef(null);
  const [today, setToday] = useState(() => dateKey());
  useEffect(() => {
    if (!annual) return;
    let timer;
    function update() {
      clearTimeout(timer);
      const now = dayjs();
      setToday(dateKey(now));
      timer = setTimeout(update, now.add(1, "day").startOf("day").diff(now) + 100);
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [annual]);
  const days = useMemo(() => {
    const grouped = new Map();
    for (const item of items) {
      if (!grouped.has(item.date)) grouped.set(item.date, []);
      grouped.get(item.date).push(item);
    }
    return grouped;
  }, [items]);
  const start = dayjs(label + (annual ? "-01-01" : "-01"));
  const offset = (start.day() + 6) % 7;
  const length = annual ? start.endOf("year").diff(start, "day") + 1 : start.daysInMonth();
  const weeks = Math.ceil((length + offset) / 7);
  const currentYear = annual && start.year() === dayjs(today).year();
  const anchor = currentYear ? today : items[0]?.date;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !anchor) return;
    const week = Math.floor((dayjs(anchor).diff(dayjs(label + "-01-01"), "day") + offset) / 7);
    el.scrollLeft = ((week + 0.5) / weeks) * el.scrollWidth - el.clientWidth * (currentYear ? 0.65 : 0.9);
  }, [label, anchor, currentYear, offset, weeks]);
  const cells = Array.from({ length: length + offset }, (_, i) => {
    if (i < offset) return <span key={i} />;
    const date = start.add(i - offset, "day");
    const key = dateKey(date);
    return <SportDay key={key} date={date} rows={days.get(key)} onDay={onDay} annual={annual}
      current={annual && key === today} column={Math.floor(i / 7)} />;
  });
  const legend = (
    <div className="legend calendar-key">
      {types
        .filter((type) => items.some((r) => r.type === type))
        .map((type) => (
          <span key={type}>
            <i style={{ background: sports[type].color }} />
            {sports[type].label}
          </span>
        ))}
    </div>
  );
  if (!annual)
    return (
      <article>
        <div className="report-title">
          <h3>{start.format("MMMM")}</h3>
          <button className="text-btn" onClick={() => visit("annuel", items[0].id)}>
            Année {start.year()} <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="report-grid">
          {[..."LMMJVSD"].map((c, i) => (
            <b key={i}>{c}</b>
          ))}
          {cells}
        </div>
        {legend}
      </article>
    );
  return (
    <section className="panel sport-year" aria-label={"Calendrier sportif " + label}>
      <div className="panel-head">
        <h2>
          {days.size} {days.size > 1 ? "jours actifs" : "jour actif"}
        </h2>
        {legend}
      </div>
      <div className="year-layout">
        <div className="year-weekdays" aria-hidden="true">
          {["Lun", "", "Mer", "", "Ven", "", "Dim"].map((name, i) => (
            <span key={i}>{name}</span>
          ))}
        </div>
        <div ref={scroller} className="year-scroll">
          <div className="year-track" style={{ "--weeks": weeks }}>
            <div className="year-months" aria-hidden="true">
              {Array.from({ length: 12 }, (_, i) => {
                const month = start.month(i);
                const column = 1 + Math.floor((month.diff(start, "day") + offset) / 7);
                return (
                  <span key={i} style={{ gridColumn: column }}>
                    {month.format("MMM")}
                  </span>
                );
              })}
            </div>
            <div className="year-days">{cells}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
