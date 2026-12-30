import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpDown, ArrowUpRight, ChevronRight, MapPinOff, RefreshCw } from "lucide-react";
import dayjs from "dayjs";
import { usePageState } from "../hooks/usePageState";
import { groupLocations, localSpots, countryName } from "./geography";
import { MapSettings, MapView } from "./MapView";
import { distanceLabel, plural, km } from "../utils/appUtils";

export function GeoMessage({ gps, explore }) {
  const loading = explore.loading;
  const error = gps.error || explore.error;
  return (
    <section className="geo-empty atlas-unavailable" role="status">
      {loading ? <RefreshCw className="spin" /> : <MapPinOff />}
      {loading
        ? "Chargement des tracés…"
        : error
          ? "Certaines données sont indisponibles."
          : gps.routes.length
            ? "Aucune localité identifiée à proximité des tracés."
            : "Aucun tracé GPS disponible pour cette sélection. Les séances restent dans le bilan."}
      {!loading && error && (
        <button className="action-lime" onClick={gps.error ? gps.retry : explore.retry}>
          Réessayer
        </button>
      )}
    </section>
  );
}

export function Places({ gps, explore, period, view, focus, visit, onOpen }) {
  const { locations, nearest } = explore;
  const [country, selectCountry] = usePageState("country", null);
  const [countries, toggle] = usePageState("countries", false);
  const [byKm, setKm] = usePageState("km", false);
  const cities = useMemo(
    () => groupLocations(gps.routes, locations, false, byKm),
    [gps.routes, locations, byKm],
  );
  const nations = useMemo(
    () => groupLocations(gps.routes, locations, true, byKm),
    [gps.routes, locations, byKm],
  );
  const city =
    view === "lieu" && (cities.find((c) => c.id === locations.get(String(focus))?.id) || cities[0]);
  const areas = useMemo(
    () => (countries ? nations : country ? cities.filter((c) => c.code === country) : cities),
    [countries, country, cities, nations],
  );
  const frame = useMemo(() => areas.map((c) => ({ points: [c.point] })), [areas]);
  if (explore.loading || !cities.length) return <GeoMessage {...{ gps, explore }} />;
  if (city) return (
    <MapSettings key={city.id}>
      <City {...{ city, nearest, visit, onOpen, period }} total={gps.routes.length} />
    </MapSettings>
  );
  const pick = (c) => {
    if (countries) {
      toggle(false);
      selectCountry(c.code);
    } else visit("lieu", c.rows[0].id);
  };
  const value = (c) => (byKm ? c.distance : c.rows.length);
  const amount = (c) => (byKm ? distanceLabel(c.distance) : plural(c.rows.length, "sortie"));
  const markers = areas.map((c, i) => ({
    point: c.point,
    title: c.name + " · " + amount(c),
    label: c.name,
    value: byKm ? Math.round(c.distance / 1000).toLocaleString("fr-FR") : c.rows.length,
    size: Math.round(31 + Math.sqrt(value(c) / (value(areas[0]) || 1)) * 27),
    active: i === 0,
    action: () => pick(c),
  }));
  const count = cities.reduce((n, c) => n + c.rows.length, 0);
  return (
    <>
      <section className="atlas-screen places-screen">
        <aside>
          <div className="eyebrow">
            <i className="marks" /> Atlas　/　{period.label}
          </div>
          <h2>{country ? countryName(country) : "Villes et pays"}</h2>
          <p>
            {plural(cities.length, "ville")} · {nations.length} pays · {plural(count, "sortie")}
          </p>
          <div className="map-filter">
            {["Villes", "Pays"].map((label, i) => (
              <button
                key={i}
                aria-pressed={countries === !!i}
                onClick={() => {
                  toggle(!!i);
                  selectCountry(null);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="atlas-index">
            <b>
              {country ? (
                <button onClick={() => selectCountry(null)}>Toutes les villes</button>
              ) : (
                "Lieux les plus fréquentés"
              )}
            </b>
            <button className="inline" onClick={() => setKm(!byKm)}>
              {byKm ? "Kilomètres" : "Sorties"}
              <ArrowUpDown size={14} />
            </button>
          </div>
          <div className="route-list atlas-towns">
            {areas.map((c, i) => (
              <button key={c.id} onClick={() => pick(c)}>
                <em>{String(i + 1).padStart(2, "0")}</em>
                <span>
                  <b>
                    {c.name} <small>{countries ? "" : c.code}</small>
                  </b>
                  <i>
                    <i style={{ width: (100 * value(c)) / (value(areas[0]) || 1) + "%" }} />
                  </i>
                </span>
                <div>
                  {amount(c)}
                  <small>{byKm ? plural(c.rows.length, "sortie") : distanceLabel(c.distance)}</small>
                </div>
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        </aside>
        <div className="atlas-globe">
          {areas.length ? (
            <>
              <MapView mode="places" rows={frame} markers={markers} label="Villes et pays visités" />
              <div className="atlas-scale">
                <i />
                <i />
                <i />
                {byKm ? "Distance en km" : "Nombre de sorties"}
              </div>
              <button className="action-lime" onClick={() => pick(areas[0])}>
                <span>Explorer {areas[0].name}</span>
                <ArrowUpRight size={17} />
              </button>
            </>
          ) : (
            <button className="action-lime" onClick={() => selectCountry(null)}>
              Toutes les villes
            </button>
          )}
        </div>
      </section>
      <div className="geo-credit">
        Localité estimée d’après les points du tracé · {count} sur {plural(gps.routes.length, "tracé")}{" "}
        localisés.{" "}
        <a href="/atlas/SOURCES.txt" target="_blank" rel="noreferrer">
          GeoNames · CC BY 4.0 et Natural Earth
        </a>
      </div>
    </>
  );
}

function City({ city, nearest, visit, onOpen, period, total }) {
  const [selected, pick] = useState(0);
  const areas = useMemo(() => localSpots(city, nearest), [city, nearest]);
  const spot = areas[selected] || areas[0];
  const pins = areas
    .map((area, i) => ({
      point: area.point,
      title: area.name,
      value: i + 1,
      active: area === spot,
      action: () => pick(i),
    }))
    .sort((a, b) => Number(b.active) - Number(a.active));
  const totals = new Map();
  for (const row of city.rows) {
    const key = row.date.slice(0, 7);
    totals.set(key, (totals.get(key) || 0) + 1);
  }
  const last = dayjs(period.to || city.rows[0].date).startOf("month");
  const max = Math.max(...totals.values());
  return (
    <>
      <section className="atlas-screen places-screen city-screen">
        <aside>
          <button className="town-back inline" onClick={() => visit("villes")}>
            <ArrowLeft size={16} />
            Toutes les villes
          </button>
          <h2>{city.name}</h2>
          <p>
            {countryName(city.code)} · {period.label}
          </p>
          <div className="town-metrics">
            <div>
              <b>{city.rows.length}</b>Sorties
            </div>
            <div>
              <b>{km(city.distance)}</b>Kilomètres
            </div>
            <div>
              <b>{Math.round((city.rows.length * 100) / total)} %</b>Des tracés
            </div>
          </div>
          <div className="atlas-index">
            <b>Secteurs les plus fréquentés</b>
          </div>
          <div className="route-list">
            {areas.map((a, i) => (
              <button key={a.id} onClick={() => pick(i)} aria-pressed={spot === a}>
                <b className="spot-num">{i + 1}</b>
                <span>
                  <b>{a.name}</b>
                  <small>{plural(a.rows.length, "passage")}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
          <div className="atlas-index">
            <b>Sorties par mois · 12 derniers mois de la sélection</b>
          </div>
          <div className="month-spots">
            {Array.from({ length: 12 }, (_, i) => {
              const month = last.subtract(11 - i, "month"),
                n = totals.get(month.format("YYYY-MM")) || 0;
              return (
                <span key={i} title={month.format("MMMM YYYY") + " · " + n}>
                  <i
                    style={{
                      height: Math.max(1, (54 * n) / max),
                      background: n === max ? "var(--lime)" : undefined,
                    }}
                  />
                  {month.format("MMM")[0].toUpperCase()}
                </span>
              );
            })}
          </div>
        </aside>
        <div className="atlas-globe">
          <MapView
            rows={city.rows}
            mode="city"
            markers={pins}
            accent={spot.point}
            label={"Parcours à " + city.name}
          />
          <button className="atlas-placeinfo" onClick={() => onOpen(spot.rows[0])}>
            <small>
              {plural(spot.rows.length, "passage")} · {dayjs(spot.rows[0].date).format("D MMM YYYY")}
            </small>
            <b>
              {spot.name} <ArrowUpRight size={18} />
            </b>
          </button>
          <button className="action-lime" onClick={() => visit("carte", spot.rows[0].id)}>
            Voir le parcours <ArrowUpRight size={17} />
          </button>
        </div>
      </section>
      <small className="geo-credit">
        Secteurs estimés · Un passage par séance et par secteur.{" "}
        <a href="/atlas/SOURCES.txt" target="_blank" rel="noreferrer">
          GeoNames · CC BY 4.0
        </a>
      </small>
    </>
  );
}
