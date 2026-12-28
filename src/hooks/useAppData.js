import { useEffect, useState } from "react";
import { apiGet } from "../utils/api";
import { byRecent, normalizeSession } from "../utils/appUtils";
import { profilePath } from "../utils/routing";

// Les données privées restent dans une requête et un état distincts du tableau public.
export function useAppData({ user, token, route, revision }) {
  const [roster, setRoster] = useState({ users: [], ready: false });
  const [load, setLoad] = useState({});
  const [personal, setPersonal] = useState({});
  const [likes, setLikes] = useState([]);
  const [news, setNews] = useState({});

  useEffect(() => {
    const ctrl = new AbortController();
    apiGet("/users/public", null, ctrl.signal)
      .then((users) => {
        if (!ctrl.signal.aborted)
          setRoster({
            users: users.filter((u) => !Number(u.is_bot)).map((u) => ({ ...u, id: String(u.id) })),
            ready: true,
          });
      })
      .catch(() => {
        if (!ctrl.signal.aborted)
          setRoster((last) => ({ ...last, error: "Impossible de charger l’équipe." }));
      });
    return () => ctrl.abort();
  }, [revision]);

  const { path } = route;
  const archive = path === "/events";
  const isProfile = path.startsWith("/user/");
  // Un ancien membre peut toujours consulter ses propres données et les exporter.
  const profile = isProfile
    ? roster.users.find((u) => profilePath(u) === path) ||
      (user && profilePath(user) === path ? { ...user, id: String(user.id) } : null)
    : null;
  const owner = profile && profile.id === String(user?.id);
  const restoringUser = !archive && !!token && !user;
  const wait = archive || (isProfile && !profile) || restoringUser;
  // Les années disponibles dépendent de tout l’historique visible, avant le filtre de période.
  const url = owner ? "/me/sessions" : profile ? `/users/${profile.id}/sessions/public` : "/sessions";
  const privateToken = owner ? token : "";
  const teamToken = !owner && user && user.tracker_active !== false ? token : "";
  const key = `${profile?.id || "public"}${url}/${teamToken ? user.id : ""}`;
  const profileId = profile?.id;
  const personalId = user && !isProfile && !archive ? String(user.id) : "";
  useEffect(() => {
    if (!personalId || !token) {
      setPersonal({});
      return;
    }
    const ctrl = new AbortController();
    apiGet("/me/sessions", token, ctrl.signal)
      .then((rows) => {
        if (ctrl.signal.aborted) return;
        const sessions = rows.map(normalizeSession)
          .filter((s) => s.user_id === personalId && s.type)
          .sort(byRecent);
        setPersonal({ id: personalId, sessions });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setPersonal({ id: personalId, error: true });
      });
    return () => ctrl.abort();
  }, [personalId, token, revision]);
  useEffect(() => {
    if (wait) return;
    const ctrl = new AbortController();
    Promise.all([
      apiGet(url, privateToken, ctrl.signal),
      teamToken ? apiGet("/team/imports", teamToken, ctrl.signal) : [],
    ])
      .then(([publicOrOwn, shared]) => {
        // Une préférence peut changer entre ces deux requêtes. Le résumé à jour prime sur le fichier.
        const listed = new Set(publicOrOwn.map((s) => s.id));
        const rows = publicOrOwn.concat(shared.filter((s) =>
          !listed.has(s.id) && (!profileId || String(s.user_id) === profileId)
        ));
        if (ctrl.signal.aborted) return;
        const sessions = rows
          .map(normalizeSession)
          .filter((s) => s.type && !Number(s.is_bot) && (privateToken || !s.strava_activity_id))
          .sort(byRecent);
        setLoad({ key, revision, sessions });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLoad({ key, revision, error: "Impossible de charger les séances." });
      });
    return () => ctrl.abort();
  }, [key, url, privateToken, teamToken, profileId, revision, wait]);

  useEffect(() => {
    setLikes([]);
    if (!token) return;
    const ctrl = new AbortController();
    apiGet("/me/session-likes", token, ctrl.signal)
      .then((ids) => {
        if (!ctrl.signal.aborted) setLikes(ids.map(String));
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [token, revision]);

  useEffect(() => {
    if (!archive) return;
    const ctrl = new AbortController();
    apiGet("/news", null, ctrl.signal)
      .then((rows) => setNews({ rows }))
      .catch(() => {
        if (!ctrl.signal.aborted) setNews({ error: "Archive indisponible." });
      });
    return () => ctrl.abort();
  }, [archive, revision]);

  return {
    ...roster,
    news,
    likes,
    setLikes,
    profile,
    own: owner,
    ownRows: personal.id === personalId ? personal.sessions || [] : [],
    personalLoading: !!personalId && personal.id !== personalId,
    personalError: personal.id === personalId && personal.error,
    sessions: !wait && load.key === key ? load.sessions || [] : [],
    changeLikes: (id, count) =>
      setLoad((last) => ({
        ...last,
        sessions: last.sessions?.map((s) => (s.id === id ? { ...s, likes_count: count } : s)),
      })),
    loading: !roster.ready || restoringUser || (!wait && load.key !== key),
    refreshing: !wait && load.revision !== revision,
    error: roster.error || (load.key === key && load.error),
  };
}
