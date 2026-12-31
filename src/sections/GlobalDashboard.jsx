import { RankingMotion } from "../components/RankingMotion";
import { KmTotal } from "../components/Motion";
import { usePageState } from "../hooks/usePageState";
import React, { useMemo } from "react";
import { ArrowRight, ChevronRight, LockKeyhole, Trophy, Search } from "lucide-react";
import { duration, km, landTypes, plural, sports, statsFor, types } from "../utils/appUtils";
import { ProfilePhoto } from "../components/ProfilePhoto";
import { Medal } from "./Scoreboard";

export function rankingFor(
  users,
  rows,
  byTime = rows.length > 0 && rows.every((r) => r.type === "strength"),
) {
  const members = new Map(
    users.map((u) => [u.id, { ...u, count: 0, distance: 0, run: 0, walk: 0, swim: 0, bike: 0, strength: 0 }]),
  );
  for (const session of rows) {
    const member = members.get(session.user_id);
    if (!member) continue;
    member.count++;
    if (session.type === "strength") {
      member.strength += session.duration_s;
      continue;
    }
    member.distance += session.distance;
    member[session.type] += session.distance;
  }
  const metric = byTime ? "strength" : "distance";
  return [...members.values()]
    .sort((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name, "fr"))
    .map((member, i) => ({ ...member, rank: member[metric] ? i + 1 : null }));
}

export function Ranking({
  rows,
  users,
  ranked: ranking,
  onProfile,
  onMore,
  user,
  mode,
  range,
  byTime,
  myRows = [],
}) {
  const personal = myRows.some((s) => s.strava_activity_id && !Number(s.summary_public))
    ? statsFor(myRows)
    : null;
  const breakdown = mode === "land" ? landTypes : types;
  const [query, setQuery] = usePageState("query", "");
  const ranked = useMemo(() => ranking ?? rankingFor(users, rows, byTime), [ranking, users, rows, byTime]);
  const metric = byTime ? "strength" : "distance";
  const first = ranked[0]?.[metric] || 1;
  const shown = onMore
    ? ranked
    : ranked.filter((m) => m.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className={`panel ranking ${onMore ? "short" : "full"}`}>
      <div className="panel-head">
        <h2>
          <Trophy />
          {onMore ? "Classement" : byTime ? "Durée cumulée" : "Distance cumulée"}
        </h2>
        {onMore ? (
          <button className="text-btn" onClick={onMore}>
            Détails <ArrowRight size={15} />
          </button>
        ) : (
          <label className="search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Rechercher un athlète"
              placeholder="Rechercher un athlète"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        )}
      </div>
      {personal && (
        <button className="personal-total" onClick={() => onProfile(user)}>
          <LockKeyhole size={15} />
          <span>
            <strong>Mon bilan</strong>
            <small>{plural(myRows.length, "séance")} · privé</small>
          </span>
          <strong>
            {mode === "strength" || !personal.distanceCount
              ? duration(personal.seconds, true)
              : `${km(personal.total)} km`}
          </strong>
          <ChevronRight className="chev" size={16} />
        </button>
      )}
      {personal && <small className="rank-label">Classement des séances partagées</small>}
      {!shown.length && <div className="empty">Aucun athlète trouvé.</div>}
      <RankingMotion className="ranking-list" mode={mode} range={range}>
        {shown.map((member) => (
          <div
            key={member.id}
            className="rank"
            data-self={user && member.id === String(user.id) ? "true" : undefined}
          >
            <button type="button" className="open-ranked-profile" aria-label={"Bilan de " + member.name}
              onClick={() => onProfile(member)} />
            <span className="place">
              <ProfilePhoto member={member} viewer={user} />
              <Medal rank={member.rank} />
            </span>
            <span className="member">
              <strong>{member.name}</strong>
              <small>{plural(member.count, "séance")}</small>
              <span className="rank-track" aria-hidden="true">
                <i style={{ width: (member[metric] / first) * 100 + "%" }} />
              </span>
            </span>
            {!onMore && !byTime && (mode === "all" || mode === "land") && (
              <span className={mode === "land" ? "rank-split land" : "rank-split"}>
                {breakdown.map((s) => (
                  <span key={s}>
                    <i style={{ background: sports[s].color }} />
                    {sports[s].label}{" "}
                    <b>{s === "strength" ? duration(member[s], true) : member[s] === 0 ? "—" : `${km(member[s])} km`}</b>
                  </span>
                ))}
              </span>
            )}
            <strong className="rank-km">
              {byTime ? (
                duration(member.strength, true)
              ) : !onMore && member.distance === 0 ? "—" : (
                <>
                  <KmTotal meters={member.distance} /> <small>km</small>
                </>
              )}
            </strong>
            <ChevronRight className="chev" size={16} />
          </div>
        ))}
      </RankingMotion>
    </section>
  );
}
