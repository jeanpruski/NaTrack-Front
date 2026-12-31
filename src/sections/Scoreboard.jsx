import { RankingMotion } from "../components/RankingMotion";
import { KmTotal } from "../components/Motion";
import React from "react";
import { ProfilePhoto } from "../components/ProfilePhoto";
import { duration, number, plural, sports, km } from "../utils/appUtils";

// Les anneaux reprennent le mouvement du logo, sans utiliser de coordonnées GPS.
function Lanes() {
  return (
    <svg className="stadium" viewBox="0 0 760 220" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="track-ink" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop stopColor="#0d83fc" />
          <stop offset=".45" stopColor="#00e3dd" />
          <stop offset=".76" stopColor="#16f28d" />
          <stop offset="1" stopColor="#bafb42" />
        </linearGradient>
        <pattern id="stadium-ticks" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#6feee4" opacity=".34" />
        </pattern>
      </defs>
      <path d="M25 25H255L180 200H0Z M570 0H760V203H530Z" fill="url(#stadium-ticks)" />
      <g transform="translate(405 115) rotate(-19)" stroke="url(#track-ink)" strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse
            key={i}
            cx="0"
            cy="0"
            rx={209 + i * 18}
            ry={41 + i * 10}
            opacity={i === 5 || i === 8 ? 0.84 : 0.2 + i * 0.024}
            strokeWidth={i === 5 || i === 8 ? 2.3 : 1.2}
            strokeDasharray={i === 2 || i === 10 ? "3 7" : undefined}
          />
        ))}
      </g>
      <g transform="rotate(-19 405 115)" stroke="url(#track-ink)" strokeLinecap="round">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d="M 69 151 C 84 228, 342 265, 619 189 C 696 168, 746 130, 728 94"
            strokeWidth={[28, 11, 4][i]}
            opacity={[0.06, 0.22, 1][i]}
          />
        ))}
        <path d="M 93 86 Q 174 -12 494 2" strokeWidth="3" />
        <path d="M 258 174 Q 565 211 658 115" strokeWidth="2" />
        <path d="M 100 21 H 438 M 20 203 H 477 M 298 30 H 736" opacity=".32" />
        <g strokeWidth="1.5" opacity=".67">
          {Array.from({ length: 22 }, (_, i) => (
            <path key={i} d={`M${300 + i * 9} 199v${i % 5 === 0 ? 16 : 7}`} />
          ))}
        </g>
        {[
          [619, 189],
          [93, 86],
          [658, 115],
        ].map(([x, y], i) => (
          <g key={x} fill={i === 1 ? "#3ec9ff" : "#c7ff49"}>
            <circle cx={x} cy={y} r={13} opacity=".2" stroke="none" />
            <circle cx={x} cy={y} r={5} stroke="#032631" strokeWidth={2} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function Medal({ rank }) {
  return rank >= 1 && rank <= 3 ? (
    <img src={"/na-" + ["first", "second", "third"][rank - 1] + ".png"} alt={"Rang " + rank} />
  ) : (
    <img className="place-generic" src="/na-null.png" alt="" />
  );
}

export function Scoreboard({ path, period, range, stats, rows, mode, byTime, ranked, user, onProfile }) {
  const ranking = path === "/classement";
  const leaders = ranking ? ranked.filter((m) => m.rank && m.rank <= 3) : [];
  const sport = sports[mode]?.label || (mode === "land" ? "Terrestre" : "Tous les sports");
  const total = byTime ? (
    duration(stats.seconds, true)
  ) : (
    <>
      <KmTotal meters={stats.total} /> <em>km</em>
    </>
  );
  const units = byTime ? "Durée" : "Distance";
  return (
    <section
      className={"scoreboard " + (ranking ? "results-banner" : "activity-banner")}
      aria-label="Résumé de la sélection"
    >
      <Lanes />
      {ranking ? (
        <h1 className="sr-only">
          Classement · {sport} · {period.label}
        </h1>
      ) : (
        <div className="score-title">
          <div className="eyebrow">
            <i className="marks" />
            {sport} <span>/</span> {period.label}
          </div>
          <h1>Activités</h1>
        </div>
      )}
      {ranking ? (
        <RankingMotion className="podium" mode={mode} range={range}>
          {leaders.map((m) => (
            <div key={m.id} className={"podium-member place-" + m.rank}>
              <div className="podium-symbol">
                <ProfilePhoto member={m} viewer={user} />
                <Medal rank={m.rank} />
              </div>
              <button
                type="button"
                className="podium-profile"
                onClick={() => onProfile(m)}
                aria-label={`Rang ${m.rank} · ${m.name} · ${byTime ? duration(m.strength, true) : km(m.distance) + " km"}`}
              >
                <strong>{m.name}</strong>
                <b>{byTime ? duration(m.strength, true) : km(m.distance) + " km"}</b>
              </button>
            </div>
          ))}
          {!leaders.length && <span>Aucun résultat sur cette période</span>}
        </RankingMotion>
      ) : (
        <dl className="score-stats">
          <div>
            <dt>{rows.length === 1 ? "Séance" : "Séances"}</dt>
            <dd>{number(rows.length)}</dd>
          </div>
          <div>
            <dt>{units} cumulée</dt>
            <dd>{total}</dd>
          </div>
          {!byTime && (
            <div title={plural(stats.timedCount, "séance") + " avec durée"}>
              <dt>Durée cumulée</dt>
              <dd>{duration(stats.seconds, true)}</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}
