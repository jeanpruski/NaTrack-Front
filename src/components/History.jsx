import { usePageState } from "../hooks/usePageState";
import React from "react";
import dayjs from "dayjs";
import {
  Activity,
  ArrowRight,
  LockKeyhole,
  ChevronDown,
  ChevronRight,
  Pencil,
  Route,
  Search,
} from "lucide-react";
import { canChangeSession, distanceLabel, duration, plural, speed, sports } from "../utils/appUtils";
import { ProfilePhoto } from "./ProfilePhoto";
import { LikeButton } from "./LikeButton";
import { SportIcon } from "./Sport";

export function PersonalHistory({ listKey, ...props }) {
  return (
    <details className="panel history personal-history">
      <summary>
        <h2>
          <Activity />
          Historique
        </h2>
        <span>{plural(props.rows.length, "séance")}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <HistoryList key={listKey} {...props} />
    </details>
  );
}

export function History(props) {
  const { onMore, profile } = props;
  const [query, setQuery] = usePageState("query", "");
  return (
    <section className={onMore ? "panel history feed" : profile ? "panel history" : "panel history journal"}>
      <div className="panel-head">
        <h2>
          <Activity />
          {onMore ? "Activités récentes" : profile ? "Historique" : "Fil des activités"}
        </h2>
        {onMore ? (
          <button className="text-btn" onClick={onMore}>
            Tout voir <ArrowRight size={15} />
          </button>
        ) : (
          !profile && (
            <label className="search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Rechercher un athlète"
                aria-label="Rechercher un athlète"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          )
        )}
      </div>
      <HistoryList {...props} query={query} />
    </section>
  );
}

function HistoryList({
  query,
  byTime,
  rows,
  users,
  onProfile,
  onMore,
  profile,
  onEdit,
  onRoute,
  onLike,
  token,
  likes,
  pending,
  user,
}) {
  const [pageSize, setPageSize] = usePageState("pageSize", 20);
  const names = new Map(users.map((u) => [u.id, u]));
  const filtered = query
    ? rows.filter((s) =>
        String(s.user_name || names.get(s.user_id)?.name)
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
      )
    : rows;
  const shown = filtered.slice(0, onMore ? 8 : pageSize);
  const timed = shown.some((s) => s.duration_s > 0);
  return (
    <>
      {!shown.length ? (
        <div className="empty">Aucune activité pour cette sélection.</div>
      ) : (
        <div className={byTime ? "log time-only" : timed ? "log" : "log distance-only"}>
          <div className="log-row labels">
            <span>Activité</span>
            <span>Date</span>
            {!byTime && <span>Distance</span>}
            <span className="elapsed">Durée</span>
            {!byTime && <span className="speed">Vitesse moy.</span>}
            <span />
          </div>
          {shown.map((s, index) => {
            const member = names.get(s.user_id);
            const mine = !!user && s.user_id === String(user.id);
            const liked = likes.includes(String(s.id));
            const privateSession = !!s.strava_activity_id && !Number(s.summary_public);
            const strength = s.type === "strength";
            return (
              <React.Fragment key={s.id}>
                {!profile && !onMore && shown[index - 1]?.date !== s.date && (
                  <h3 className="journal-date">
                    <time dateTime={s.date}>{dayjs(s.date).format("dddd D MMMM YYYY")}</time>
                  </h3>
                )}
                <div
                  data-self={mine && !profile ? "true" : undefined}
                  className={strength ? "log-row timed-row" : s.duration_s ? "log-row" : "log-row untimed"}
                >
                  <button
                    className="open-activity"
                    aria-haspopup="dialog"
                    onClick={() => onRoute(s)}
                    aria-label={`Détails · ${member?.name || s.user_name} · ${sports[s.type].label} · ${dayjs(s.date).format("D MMMM YYYY")}${privateSession ? " · Privé" : ""}`}
                  />
                  <div className="log-main">
                    <span className="sport-portrait">
                      {!profile && <ProfilePhoto member={member} viewer={user} />}
                      <span className={`sport-icon ${s.type}`}>
                        <SportIcon type={s.type} size={23} />
                      </span>
                    </span>
                    <div>
                      {profile ? (
                        <strong className="activity-name" title={s.strava_name || undefined}>
                          {s.strava_name || sports[s.type].label}
                        </strong>
                      ) : (
                        <div className="feed-member">
                          <button className="name" disabled={!member} onClick={() => onProfile(member)}>
                            {member?.name || s.user_name}
                          </button>
                          {privateSession && (
                            <span className="private-mark" title="Détails Strava privés">
                              <LockKeyhole size={13} aria-label="Séance privée" />
                            </span>
                          )}
                        </div>
                      )}
                      <small>
                        {!profile && (
                          <>
                            {sports[s.type].label}
                            {onMore && <span className="mobile"> · </span>}
                          </>
                        )}
                        {profile && s.strava_activity_id && (
                          <>
                            {s.strava_name && <span className="desktop">{sports[s.type].label} · </span>}
                            <a
                              className="strava-link"
                              href={`https://www.strava.com/activities/${s.strava_activity_id}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img src="/strava/strava-icon.svg" alt="" />
                              Strava
                            </a>
                          </>
                        )}
                        {profile && !s.strava_activity_id && (
                          <span className="desktop">
                            {s.from_archive
                              ? "Fichier partagé"
                              : s.synced
                                ? "Synchronisée"
                                : "Saisie manuelle"}
                          </span>
                        )}
                        {(profile || onMore) && (
                          <span className="mobile">{dayjs(s.date).format("D MMM YY")}</span>
                        )}
                      </small>
                    </div>
                  </div>
                  <time dateTime={s.date}>{dayjs(s.date).format("D MMM YYYY")}</time>
                  {!byTime && (
                    <strong className="distance">{strength ? "—" : distanceLabel(s.distance)}</strong>
                  )}
                  <span className="elapsed">{duration(s.duration_s)}</span>
                  {!byTime && <span className="speed">{speed(s.distance, s.duration_s)}</span>}
                  <div className="log-actions">
                    {(s.strava_activity_id || !!Number(s.has_route)) && !strength && (
                      <Route size={16} className="route-hint" aria-label="Parcours GPS" />
                    )}
                    {onEdit && canChangeSession(user, s) && (
                      <button
                        className="icon-btn"
                        title="Modifier la séance"
                        aria-label="Modifier la séance"
                        onClick={() => onEdit(s)}
                      >
                        <Pencil size={16} />
                      </button>
                    )}
                    {!privateSession && !s.from_archive && (
                      <LikeButton
                        sessionId={s.id}
                        count={s.likes_count}
                        token={token}
                        mine={mine}
                        liked={liked}
                        pending={pending.has(s.id)}
                        onLike={onLike}
                      />
                    )}
                    <ChevronRight className="chev" size={16} aria-hidden="true" />
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          {!onMore && shown.length < filtered.length && (
            <button className="more text-btn" onClick={() => setPageSize(pageSize + 20)}>
              Afficher la suite
            </button>
          )}
        </div>
      )}
    </>
  );
}
