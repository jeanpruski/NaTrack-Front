import React, { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { HeartPulse, LockKeyhole, Settings2 } from "lucide-react";
import { apiGet, apiJson } from "../utils/api";
import { currentYear, filterYears, number, plural, sports, types } from "../utils/appUtils";
import { paceLabel } from "../atlas/geometry";
import { heartSeries, summarizeHeart } from "../utils/heartRate";
import "./heart-rate.css";

const format = (value) => number(value, 1);

function HeartChart({ measured }) {
  const bins = useMemo(() => heartSeries(measured), [measured]);
  const [focus, setFocus] = useState(null);
  const selected = bins[focus] || bins.at(-1);
  const values = bins.filter((b) => b.count).map((b) => b.bpm);
  const min = Math.floor((Math.min(...values) - 2) / 5) * 5;
  const max = Math.ceil((Math.max(...values) + 2) / 5) * 5;
  const y = (bpm) => (100 * (max - bpm)) / (max - min);
  const x = (index) => (100 * (index + 0.5)) / bins.length;
  const line = bins
    .map((b, i) => (b.count ? (bins[i - 1]?.count ? "L" : "M") + x(i) + " " + y(b.bpm) : ""))
    .join(" ");
  const describe = (bin) =>
    bin.count ? format(bin.bpm) + " bpm · " + plural(bin.count, "séance") : "Sans mesure";
  const step = Math.ceil(bins.length / 4);
  return (
    <figure className="heart-chart">
      <figcaption>
        <span>{selected.title}</span>
        <b>{describe(selected)}</b>
      </figcaption>
      <div className="heart-plot" onMouseLeave={() => setFocus(null)}>
        {[max, (max + min) / 2, min].map((v) => (
          <span key={v} style={{ top: y(v) + "%" }}>
            <i>{format(v)}</i>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="heart-line" gradientUnits="userSpaceOnUse" x2="100">
              <stop stopColor="#009bff" />
              <stop offset="1" stopColor="#00b383" />
            </linearGradient>
          </defs>
          <path
            d={line}
            fill="none"
            stroke="url(#heart-line)"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {bins.map((bin, i) => (
          <button
            key={bin.title}
            type="button"
            aria-label={bin.title + ", " + describe(bin)}
            aria-pressed={selected === bin}
            onFocus={() => setFocus(i)}
            onMouseEnter={() => setFocus(i)}
            onClick={() => setFocus(i)}
          >
            {bin.count > 0 && <i style={{ top: y(bin.bpm) + "%" }} />}
            {(i === bins.length - 1 || (i % step === 0 && bins.length - i > step)) && (
              <small>{bin.label}</small>
            )}
          </button>
        ))}
      </div>
    </figure>
  );
}

function Comparison({ summary, type }) {
  const { comparison, median } = summary;
  const unit = type === "swim" ? 100 : 1000;
  const dates =
    comparison && comparison.first.start.slice(0, 4) === comparison.last.end.slice(0, 4)
      ? "D MMM"
      : "D MMM YY";
  const delta = comparison && Math.round((comparison.last.bpm - comparison.first.bpm) * 10) / 10;
  return (
    <div className="heart-compare">
      <h3>{type === "strength" ? "Évolution sur la période" : "À allure proche"}</h3>
      {median && (
        <small>
          Autour de {paceLabel((median * unit) / 1000)} / {unit === 100 ? "100 m" : "km"} (± 5 %)
        </small>
      )}
      {comparison ? (
        <>
          <strong>
            {delta > 0 ? "+" : delta < 0 ? "−" : ""}
            {format(Math.abs(delta))} <em>bpm</em>
          </strong>
          {[comparison.first, comparison.last].map((group) => (
            <div key={group.start}>
              <span>
                {dayjs(group.start).format(dates)} – {dayjs(group.end).format(dates)}
                <small>{plural(group.count, "séance")}</small>
              </span>
              <b>{format(group.bpm)} bpm</b>
            </div>
          ))}
        </>
      ) : (
        <p>Il faut au moins trois séances comparables dans chaque moitié de la période mesurée.</p>
      )}
    </div>
  );
}

function validReadings(readings = []) {
  return new Map(
    readings.filter((item) => Number.isFinite(item.bpm) && item.bpm > 0).map((item) => [String(item.id), item]),
  );
}

function HeartMetrics({ rows, index }) {
  const [choice, setChoice] = useState("");
  const enriched = useMemo(() => {
    return rows.map((row) => {
      const reading = index.get(String(row.id));
      return { ...row, bpm: reading?.bpm, peak: reading?.peak };
    });
  }, [rows, index]);
  const available = types.filter((t) => enriched.some((r) => r.type === t && r.bpm > 0));
  const type = available.includes(choice) ? choice : available[0];
  const summary = useMemo(() => summarizeHeart(enriched, type), [enriched, type]);
  if (!summary) return null;
  const count = enriched.filter((r) => r.type === type).length;
  return (
    <div className="heart-body">
      <div className="heart-metrics">
        {available.length > 1 ? (
          <select
            aria-label="Sport du suivi cardiaque"
            value={type}
            onChange={(e) => setChoice(e.target.value)}
          >
            {available.map((t) => (
              <option key={t} value={t}>
                {sports[t].label}
              </option>
            ))}
          </select>
        ) : (
          <b>{sports[type].label}</b>
        )}
        <strong>
          {format(summary.mean)} <em>bpm</em>
        </strong>
        <span>Moyenne des séances</span>
        <small>
          {summary.measured.length} sur {count} avec mesure
        </small>
        {!!summary.peak && (
          <span>
            Pic enregistré <b>{summary.peak} bpm</b>
          </span>
        )}
      </div>
      <HeartChart
        key={type + summary.measured[0].date + summary.measured.at(-1).date}
        measured={summary.measured}
      />
      <Comparison summary={summary} type={type} />
    </div>
  );
}

export function HeartRate({ rows, sessions, period, revision, token }) {
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [year, setYear] = useState("");
  const [pendingLoad, setPendingLoad] = useState(false);
  const years = filterYears(
    sessions.filter((s) => s.strava_activity_id),
    [],
  );
  const chosen = years.includes(year) ? year : years.includes(period.label) ? period.label : currentYear();
  useEffect(() => {
    const ctrl = new AbortController();
    setPendingLoad(true);
    apiGet("/me/cardio", token, ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted) {
          setData(result);
          setError("");
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setError("Suivi cardiaque indisponible. Actualise la page pour réessayer.");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setPendingLoad(false);
      });
    return () => ctrl.abort();
  }, [token, revision]);
  const update = async (remove) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (remove) {
        await apiJson("DELETE", "/me/cardio", null, token);
        setData({ connected: true, enabled: false, readings: [] });
        setNotice("Suivi désactivé et mesures supprimées de NaTrack.");
      } else {
        const result = await apiJson(
          "POST",
          "/me/cardio/sync",
          { year: Number(chosen), enable: !data.enabled },
          token,
        );
        setData(result);
        setNotice(chosen + " · " + plural(result.saved, "séance") + " avec mesure, tous sports confondus.");
      }
      setSettings(false);
      setConfirm(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const index = useMemo(() => validReadings(data?.readings), [data?.readings]);
  const measured = rows.some((row) => index.has(String(row.id)));
  if (!data?.connected && !error) return null;
  if (data?.enabled && !measured && !error && !busy) {
    // Si aucune période ne permet d’ouvrir les réglages, conserver un accès à la synchronisation.
    if (sessions.some((row) => index.has(String(row.id)))) return null;
    if (!settings) {
      return (
        <div>
          <button className="text-btn" onClick={() => setSettings(true)}>Gérer le suivi cardiaque</button>
          {notice && <small role="status">{notice}</small>}
        </div>
      );
    }
  }
  return (
    <section className="panel heart" aria-label="Fréquence cardiaque">
      <div className="panel-head">
        <h2>
          <HeartPulse />
          Fréquence cardiaque
        </h2>
        <span>
          <LockKeyhole size={13} /> Privé
        </span>
        {data?.enabled && (
          <button
            className="text-btn"
            aria-expanded={settings}
            onClick={() => {
              setSettings(!settings);
              setConfirm(false);
              setNotice("");
            }}
          >
            <Settings2 size={16} /> Gérer
          </button>
        )}
      </div>
      {data?.enabled && measured && <HeartMetrics rows={rows} index={index} />}
      {data?.connected && (!data.enabled || settings) && (
        <div className="heart-settings">
          {data.enabled && (
            <p>
              Chaque séance mesurée compte autant dans la moyenne. La comparaison sépare en deux la période
              entre la première et la dernière mesure du sport choisi. Hors renforcement, elle garde les
              allures à 5 % près de ton allure médiane.
            </p>
          )}
          <p>
            NaTrack conserve ta fréquence moyenne et ton pic par séance Strava pour l’année choisie et les
            prochaines synchronisations. Seul ton compte y a accès.
          </p>
          <div>
            <select
              aria-label="Année des mesures cardiaques"
              value={chosen}
              disabled={busy || pendingLoad}
              onChange={(e) => setYear(e.target.value)}
            >
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn primary"
              disabled={busy || pendingLoad}
              onClick={() => update(false)}
            >
              {busy ? "En cours…" : data.enabled ? "Actualiser depuis Strava" : "Activer et importer"}
            </button>
            {data.enabled && !confirm && (
              <button className="text-btn" disabled={busy || pendingLoad} onClick={() => setConfirm(true)}>
                Désactiver le suivi
              </button>
            )}
          </div>
          {confirm && (
            <div>
              <p>Supprimer toutes tes mesures cardiaques de NaTrack ? Tes activités seront conservées.</p>
              <button className="text-btn" disabled={busy || pendingLoad} onClick={() => setConfirm(false)}>
                Annuler
              </button>
              <button className="text-btn danger" disabled={busy || pendingLoad} onClick={() => update(true)}>
                Désactiver et supprimer
              </button>
            </div>
          )}
        </div>
      )}
      {notice && <small role="status">{notice}</small>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
