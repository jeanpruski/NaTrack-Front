import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Map as MapIcon,
  Download,
  FileUp,
  UserRoundCog,
  RefreshCw,
  X,
} from "lucide-react";
import { useImportReviews } from "./hooks/useImportReviews";
import { ImportReviews, ReviewButton } from "./components/ImportReviews";
import { importBatches } from "./utils/importBatches";
import { useRouteAccess } from "./hooks/useRouteAccess";
import { RoutePermissions, RouteRequest } from "./components/RouteAccess";
import { useAppData } from "./hooks/useAppData";
import { useEditAuth } from "./hooks/useEditAuth";
import { useTheme } from "./hooks/useTheme";
import { apiGet, apiJson } from "./utils/api";
import { canChangeSession, currentYear, filterYears, getPeriod, matchesSport, personalFeed, statsFor } from "./utils/appUtils";
import { defaultRecap, explorerModes, isExplorerView, profileModes, profilePath, readRoute, routeForUser, slug, urlFor } from "./utils/routing";
import { downloadCSV } from "./utils/downloadCSV";
import { AppHeader, Filters } from "./sections/AppHeader";
import { VolumeChart } from "./sections/Overview";
import { Ranking, rankingFor } from "./sections/GlobalDashboard";
import { Scoreboard } from "./sections/Scoreboard";
import { DayActivities } from "./components/ActivityRoute";
import { History } from "./components/History";
import { WeeklyRhythm } from "./sections/WeeklyRhythm";
import { HeartRate } from "./sections/HeartRate";
import { ProfilePhoto } from "./components/ProfilePhoto";
import { Account } from "./sections/Account";
import { DeleteSession, ImportForm, importReport, Login, Modal, SessionForm } from "./sections/EditModal";
import { MemberAccount, StravaInvite } from "./sections/MemberAccount";
import { Bilan } from "./atlas/Bilan";
import { TravelCalendar } from "./atlas/Explorer";
import { ActivityRoute } from "./atlas/Analysis";
import { LoadingBlocks, MotionReady } from "./components/Motion";
import { pageTransition } from "./utils/pageTransition";
import { useMobileNavigation, useSyncNotice } from "./hooks/useMobileNavigation";
import { useMotion } from "./hooks/useMotion";
import { MapSettings } from "./atlas/MapView";
import { useTracks } from "./atlas/useTracks";
import { LikeInbox } from "./components/LikeInbox";
import { Exploration } from "./atlas/Exploration";
import { NewsArchive } from "./sections/NewsArchive";

const MIN_LOADER_MS = 1500;

const modalTitles = {
  login: "Connexion",
  account: "Mon compte",
  reviews: "Imports à vérifier",
  stravaInvite: "Connexion à Strava",
  add: "Ajouter une séance",
  edit: "Modifier la séance",
  delete: "Supprimer la séance",
  import: "Importer un CSV",
  route: "Détails de la séance",
};

export default function App() {
  const { user, token, login, logout, setSyncVisibility, updateAccount } = useEditAuth();
  const theme = useTheme();
  const [selection, setSelection] = useState(readRoute);
  const requested = routeForUser(selection, user);
  const restore = useRef(null);
  const [modal, setModal] = useState(() =>
    requested.path.startsWith("/user/") &&
    new URLSearchParams(window.location.search).get("connexion") === "strava"
      ? { kind: "stravaInvite" }
      : null,
  );
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(new Set());
  const [newsFilter, setNewsFilter] = useState("all");
  const { path, range } = requested;
  const focusRoute = window.history.state?.page?.focus;
  const notification = useRef(null);
  const isProfile = path.startsWith("/user/");
  const archive = path === "/events";
  const home = path === "/";
  const refresh = () => setRevision((n) => n + 1);
  const data = useAppData({ user, token, route: requested, revision });
  const { users, sessions, loading, error, refreshing, profile, own } = data;
  const access = useRouteAccess(user, token, revision);
  const reviews = useImportReviews(user, token, revision);
  const sharedProfile = !own && profile && access.allowed(profile.id) ? profile.id : null;
  const viewingRoute = modal?.kind === "route";
  const routeSession =
    viewingRoute &&
    (modal.session.strava_activity_id && !own ? data.ownRows : sessions).find(
      (row) => row.id === modal.session.id && !!row.from_archive === !!modal.session.from_archive,
    );
  const routeOwner = !!routeSession?.strava_activity_id && String(routeSession.user_id) === String(user?.id);
  const filterPeriod = useMemo(() => getPeriod(range), [range]);
  const profileRows = useMemo(
    () => profile ? sessions.filter((row) => row.user_id === profile.id) : sessions,
    [sessions, profile],
  );
  const historyRows = useMemo(() => {
    if (profile) return profileRows.filter((row) => row.type !== "strength");
    if (!routeOwner) return [];
    return data.ownRows.filter((row) => matchesSport(row.type, requested.mode) &&
      (!filterPeriod.from || (row.date >= filterPeriod.from && row.date <= filterPeriod.to)));
  }, [profile, profileRows, data.ownRows, routeOwner, requested.mode, filterPeriod]);
  const tracks = useTracks(
    historyRows,
    (profile && (own || user?.tracker_active !== false)) || routeOwner ? token : "",
    own || routeOwner,
    sharedProfile ? access.revision : revision,
    sharedProfile,
    filterPeriod.from?.slice(0, 4),
  );
  const mapAvailable = !!profile && tracks.allRoutes.length > 0;
  const wantsExplorer = isExplorerView(requested.view);
  const explorer = mapAvailable && wantsExplorer;
  const baseRoute = wantsExplorer && !explorer ? routeForUser({ ...selection, view: undefined }, user) : requested;
  const view = baseRoute.view ?? (isProfile ? defaultRecap(range) : undefined);
  const reports = view === "mensuel" || view === "annuel";
  const period = useMemo(() => {
    if (!reports) return filterPeriod;
    const size = view === "annuel" ? 4 : 7;
    const available = profileRows.filter(row => !filterPeriod.from ||
      (row.date >= filterPeriod.from && row.date <= filterPeriod.to));
    const selected = available.find(row => row.id === focusRoute) || available[0];
    return selected ? getPeriod(selected.date.slice(0, size)) : filterPeriod;
  }, [reports, filterPeriod, profileRows, view, focusRoute]);
  const modes = useMemo(() => {
    if (!profile) return undefined;
    return explorer ? explorerModes(tracks.allRoutes, period) : profileModes(profileRows, period);
  }, [profile, explorer, tracks.allRoutes, profileRows, period]);
  const route = modes && !modes.includes(baseRoute.mode)
    ? { ...baseRoute, mode: modes[0] || "all" }
    : baseRoute;
  const { mode } = route;
  const isAdmin = user?.role === "admin" && !!user.tracker_active;
  const canEdit = profile && (own || isAdmin);
  const includeSport = useCallback(
    (row) => (!explorer || row.type !== "strength") && matchesSport(row.type, mode),
    [explorer, mode],
  );
  const matching = useMemo(() => profileRows.filter(includeSport), [profileRows, includeSport]);
  const ownMatching = useMemo(
    () => data.ownRows.filter(includeSport),
    [data.ownRows, includeSport],
  );
  const years = useMemo(
    () => profile ? filterYears(profileRows, []) : filterYears(matching, ownMatching),
    [profile, profileRows, matching, ownMatching],
  );
  const { from, to } = period;
  const rows = useMemo(
    () => (from ? matching.filter((s) => s.date >= from && s.date <= to) : matching),
    [matching, from, to],
  );
  // Conserver les tracés antérieurs du sport sélectionné pour les nouveaux chemins.
  const allRoutes = useMemo(() => tracks.allRoutes.filter(includeSport), [tracks.allRoutes, includeSport]);
  const routes = useMemo(
    () => from ? allRoutes.filter((r) => r.date >= from && r.date <= to) : allRoutes,
    [allRoutes, from, to],
  );
  const gps = { ...tracks, routes, allRoutes };
  const myRows = useMemo(
    () => (from ? ownMatching.filter((s) => s.date >= from && s.date <= to) : ownMatching),
    [ownMatching, from, to],
  );
  const feed = useMemo(
    () => (user && !isProfile ? personalFeed(rows, myRows, user.id) : rows),
    [rows, myRows, user, isProfile],
  );
  const exportRows = canEdit ? rows.filter((s) => !s.from_archive && (own || !s.synced)) : [];
  const stats = useMemo(() => statsFor(rows), [rows]);
  const byTime = mode === "strength" || (rows.length > 0 && !stats.distanceCount);
  const journal = path === "/activites";
  const journalStats = useMemo(() => (journal ? statsFor(feed) : null), [journal, feed]);
  const ranked = useMemo(
    () => (home || path === "/classement" ? rankingFor(users, rows, byTime) : []),
    [home, path, users, rows, byTime],
  );
  const go = useCallback(
    (next, replace = false, page = undefined, source = null) => {
      const target = { ...selection, ...next };
      // Le mois par défaut de l’accueil ne doit pas ouvrir les bilans en mode mensuel.
      if (next.path && !next.range) {
        if (next.path === "/") target.range = "month";
        else if (selection.path === "/" && selection.range === "month") target.range = currentYear();
      }
      if (next.path && next.view === undefined) delete target.view;
      if (target.view === "lieu" && page?.focus == null) target.view="villes";
      notification.current = null;
      if (next.range && !next.view && ["annuel", "mensuel"].includes(target.view)) {
        target.view = next.range.match(/^\d{4}$/) && target.view === "mensuel" ? "mensuel" : undefined;
      }
      if (target.view === "annuel" && !/^\d{4}$/.test(target.range)) {
        target.range = /^\d{4}-/.test(target.range) ? target.range.slice(0,4) : currentYear();
      }
      const { history } = window;
      const href = urlFor(target);
      if (href === urlFor(selection)) {
        setModal(null);
        return;
      }
      restore.current = null;
      if (replace) {
        history.replaceState({ internal: history.state?.internal }, "", href);
      } else {
        history.replaceState(
          {
            ...history.state,
            scroll: window.scrollY,
            activity: modal?.kind === "route" ? modal.session.id : null,
          },
          "",
        );
        history.pushState({ internal: true, page }, "", href);
      }
      const display = () => {
        setSelection(target);
        setModal(null);
        if (!replace) window.scrollTo(0, 0);
      };
      if (!replace && (target.path !== selection.path || target.view !== selection.view)) {
        pageTransition(display, source, ".profile-bar h1 .profile-photo");
      } else display();
    },
    [selection, modal],
  );
  const goBack = () => {
    if (window.history.state?.internal) window.history.back();
    else {
      go({ path: "/" }, true);
      window.scrollTo(0, 0);
    }
  };
  const openProfile = (member) => {
    const source = Array.from(document.querySelectorAll(".rank .profile-photo, .podium-member .profile-photo"))
      .find(node => {
        const rect = node.getBoundingClientRect();
        return node.dataset.member === String(member.id) && rect.top < window.innerHeight && rect.bottom > 0;
      });
    go({ path: profilePath(member) }, false, undefined, source);
  };

  // Le spinner peut être visible avant React. Le délai et les requêtes avancent en parallèle.
  const starting = archive
    ? !data.news.rows && !data.news.error
    : !error && (loading || data.personalLoading);
  const [presented, setPresented] = useState(false);
  const mainRef = useMotion(presented, urlFor(route), user?.id);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  useEffect(() => {
    let timer;
    const frame = requestAnimationFrame(() => {
      const paint = performance.getEntriesByName?.("first-contentful-paint", "paint")[0];
      const elapsed = paint ? performance.now() - paint.startTime : 0;
      timer = setTimeout(() => setMinimumElapsed(true), Math.max(0, Math.ceil(MIN_LOADER_MS - elapsed)));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (!minimumElapsed || starting) return;
    const loader = document.getElementById("page-loader");
    if (!loader) { setPresented(true); return; }
    if (loader.classList.contains("is-leaving")) return;
    setPresented(true);
    const finish = () => loader.remove();
    const logo = loader.querySelector(".loader-logo img");
    if (!logo || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }

    loader.setAttribute("aria-hidden", "true");
    loader.classList.add("is-leaving");
    // Retirer aussi le voile si le navigateur interrompt l’animation.
    const fallback = setTimeout(finish, 850);
    logo.addEventListener("animationend", () => {
      clearTimeout(fallback);
      finish();
    }, { once: true });
  }, [minimumElapsed, starting]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("strava"))
      setNotice(params.get("strava") === "connected" ? "Strava connecté" : "Connexion Strava impossible");
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    window.history.replaceState(window.history.state, "", urlFor(readRoute()));
    const onPop = (event) => {
      const route = readRoute();
      pageTransition(() => {
        restore.current = event.state || {};
        notification.current = null;
        setSelection(route);
        setModal(null);
      }, null, null, true);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.history.scrollRestoration = previous;
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  useEffect(() => {
    if (!user || archive) return;
    const onResume = () => {
      if (document.visibilityState === "visible") setRevision((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onResume);
    return () => document.removeEventListener("visibilitychange", onResume);
  }, [user, archive]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (archive || loading || data.personalLoading || refreshing || error || (isProfile && !profile)) return;
    if (/^\d{4}$/.test(range) && !years.includes(range)) go({ range: currentYear() }, true);
  }, [archive, loading, data.personalLoading, refreshing, error, isProfile, profile, range, years, go]);

  const open = (kind, target = user, session = null) => setModal({ kind, target, session });
  const toggleLike = async (id) => {
    if (!user) return open("login");
    if (pending.has(id)) return;
    setPending((prev) => new Set(prev).add(id));
    try {
      const result = await apiJson("POST", `/sessions/${id}/like`, null, token);
      data.setLikes((ids) => (result.liked ? [...ids, String(id)] : ids.filter((i) => i !== String(id))));
      data.changeLikes(id, result.likes_count);
    } catch (e) {
      setNotice(e.message);
    } finally {
      setPending((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const showActivity = (session) => {
    const member = session.strava_activity_id ? user : profile || users.find((u) => u.id === session.user_id);
    if (member) open("route", member, session);
  };
  const openNotification = ({ session_id, date, type }) => {
    const row = own && sessions.find(r=>r.id===session_id);
    if(row) return showActivity(row);
    go({path:profilePath(user),mode:type,range:date.slice(0,4)});
    notification.current={id:session_id,owner:String(user.id)};
    refresh();
  };
  useLayoutEffect(()=>{
    if(!notification.current || starting || refreshing || !own) return;
    const {id,owner} = notification.current;
    notification.current=null;
    const row=sessions.find(r=>r.id===id && r.user_id===owner);
    if(row)setModal({kind:"route",target:user,session:row});
    else setNotice("Cette séance n’est plus disponible.");
  },[starting,refreshing,own,sessions,user]);
  useLayoutEffect(() => {
    if (!restore.current || starting) return;
    const { scroll, activity } = restore.current;
    restore.current = null;
    window.scrollTo(0, scroll || 0);
    // Reconstruire la fiche uniquement si la séance est encore visible pour ce compte.
    const session = activity && feed.find((row) => row.id === activity);
    if (session) showActivity(session);
  });
  const showDay = (events) => {
    if (events.length === 1) showActivity(events[0]);
    else if (events.length) setModal({ kind: "day", date: events[0].date });
  };
  useEffect(() => {
    if (viewingRoute && !routeSession && !loading && !refreshing && !error) {
      setModal(null);
      setNotice("Cette séance ne figure plus dans la sélection.");
    }
  }, [viewingRoute, routeSession, loading, refreshing, error]);

  const overview = profile && view !== "calendrier" && !explorer;
  const visit = (view,focus,rangeOverride=range) => go({view,range:rangeOverride},false,{focus});
  const mobileTabs = mapAvailable ? ["annuel", "calendrier", "carte"] : ["annuel", "calendrier"];
  const { pull, updating } = useMobileNavigation(mainRef, {
    enabled: presented && !modal && !starting && !archive,
    refreshing, refresh,
    tabs: profile ? mobileTabs.length : 0,
    active: explorer ? 2 : view === "calendrier" ? 1 : 0,
    select: index => visit(mobileTabs[index]),
  });
  const syncedRows = own && !loading && !error ? sessions :
    !isProfile && !data.personalLoading && !data.personalError ? data.ownRows : null;
  useSyncNotice(user?.id, syncedRows, setNotice);
  const modalOwner = user && String(modal?.target?.id) === String(user.id);
  const base = modalOwner ? "/me/sessions" : `/users/${modal?.target?.id}/sessions`;
  const editableRoute = viewingRoute && canChangeSession(user, routeSession) &&
    String(routeSession.user_id) === String(modal.target.id);
  const remove = async () => {
    await apiJson("DELETE", `${base}/${encodeURIComponent(modal.session.id)}`, null, token);
    setModal(null);
    setNotice("Séance supprimée");
    refresh();
  };
  const save = async (values) => {
    const edit = modal.kind === "edit";
    await apiJson(edit ? "PUT" : "POST", edit ? `${base}/${encodeURIComponent(modal.session.id)}` : base, values, token);
    const outside = period.from && (values.date < period.from || values.date > period.to);
    go(
      {
        path: profilePath(modal.target),
        mode: matchesSport(values.type, mode) ? selection.mode : values.type,
        range: outside ? values.date.slice(0, 4) : range,
      },
      isProfile && path === profilePath(modal.target),
    );
    refresh();
    setNotice(edit ? "Séance modifiée" : "Séance enregistrée");
  };

  const review = (target, report) => setModal({ kind: "reviews", target, report });
  const reviewButton = (target) => (
    <ReviewButton
      count={reviews.items.filter(r => !target || String(r.user_id) === String(target.id)).length}
      onClick={() => review(target)}
    />
  );
  const importRows = async (items, linkManual, shareArchive, progress) => {
    const report = { created: 0, updated: 0, skipped: 0, uncertain: 0 };
    let done = 0;
    try {
      for (const { batch, requireReview } of importBatches(items)) {
        progress(`Import · ${done} / ${items.length}`);
        const result = await apiJson(
          "POST",
          base + "/import",
          { rows: batch, linkManual: linkManual && !requireReview, shareArchive },
          token,
        );
        for (const key of Object.keys(report)) report[key] += result[key] || 0;
        done += batch.length;
      }
    } catch (e) {
      throw new Error(
        `${done} ligne(s) traitée(s) avant interruption. ${e.message} Tu peux relancer l’import.`,
      );
    } finally {
      refresh();
    }
    go({ path: profilePath(modal.target), range: "all", mode: "all" });
    if (report.uncertain) review(modal.target, importReport(report));
    else setNotice(importReport(report));
  };

  const historyProps = {
    byTime: mode === "strength" || (feed.length > 0 && feed.every((s) => s.type === "strength")),
    users,
    user,
    rows: feed,
    pending,
    onProfile: openProfile,
    onLike: toggleLike,
    token: user?.tracker_active === false ? "" : token,
    likes: data.likes,
    profile,
    onRoute: showActivity,
    onEdit: canEdit ? (s) => open("edit", profile, s) : null,
  };
  const rankingProps = { byTime, rows, users, ranked, onProfile: openProfile, user, mode, range, myRows };
  const missing = isProfile && !profile && data.ready;
  return (
    <MapSettings key={user?.id || "visitor"}>
      <div className="brand-backdrop" aria-hidden="true">
        <img src="/apple-touch-icon.png" alt="" />
      </div>
      <AppHeader
        {...theme}
        route={route}
        navigate={go}
        user={user}
        gpsCount={access.count}
        notifications={user?.tracker_active && token ? <LikeInbox key={user.id} {...{user,token,revision}} onOpen={openNotification}/> : null}
        onAccount={() => open(user ? "account" : "login")}
        onPersonal={() => openProfile(user)}
        onAdd={() => open("add", canEdit ? profile : user)}
        refresh={refresh}
        refreshing={refreshing}
      />
      {(pull > 0 || updating) && (
        <div className="pull-status" role="status">
          <RefreshCw size={17} className={updating ? "spin" : ""} style={{ rotate: pull * 270 + "deg" }} />
          {updating ? "Actualisation…" : pull >= 1 ? "Relâcher pour actualiser" : "Tirer pour actualiser"}
        </div>
      )}
      <MotionReady.Provider value={presented}>
      <main ref={mainRef} className="wrap">
        {home && <h1 className="sr-only">NaTrack · Activités récentes et classement</h1>}
        {reviewButton()}
        {isProfile && (
          <div className="profile-bar">
            <button className="text-btn" onClick={goBack}>
              <ArrowLeft size={16} /> Retour
            </button>
            {profile && (
              <>
                <h1>
                  <ProfilePhoto member={profile} viewer={user} />
                  {profile.name}
                </h1>
                <div className="profile-tabs">
                  <button aria-pressed={!!overview} onClick={() => visit("annuel")}>
                    <BookOpen size={16} /> Récaps
                  </button>
                  <button aria-pressed={view === "calendrier"} onClick={() => go({ view: "calendrier" })}>
                    <CalendarDays size={16} />
                    Calendrier
                  </button>
                  {mapAvailable && (
                    <button aria-pressed={explorer} onClick={() => go({ view: "carte" })}>
                      <MapIcon size={16} />
                      Explorer
                    </button>
                  )}
                </div>
                {!own && <RouteRequest access={access} member={profile} />}
                {canEdit && (
                  <div className={isAdmin ? "file-actions with-account" : "file-actions"}>
                    <button className="text-btn" onClick={() => open("import", profile)}>
                      <FileUp size={15} />
                      Importer
                    </button>
                    <button
                      className="text-btn"
                      disabled={!exportRows.length}
                      onClick={() => downloadCSV(`natrack-${slug(profile)}-${range}.csv`, exportRows)}
                    >
                      <Download size={15} />
                      Exporter
                    </button>
                    {isAdmin && (
                      <button className="text-btn" onClick={() => open("memberAccount", profile)}>
                        <UserRoundCog size={16} />
                        Compte
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
        <div className="toolbar">
          {(archive || (isProfile && !profile)) && (
            <h1>{archive ? "Événements" : missing ? "Profil introuvable" : "Profil"}</h1>
          )}
          {archive ? (
            <select
              aria-label="Événements"
              value={newsFilter}
              onChange={(e) => setNewsFilter(e.target.value)}
            >
              <option value="all">Tous</option>
              <option value="future">À venir</option>
              <option value="past">Passés</option>
            </select>
          ) : (
            <Filters route={route} modes={modes} navigate={go} years={years} period={filterPeriod} />
          )}
        </div>
        {archive ? (
          <NewsArchive
            newsItems={data.news.rows}
            error={data.news.error}
            loading={!data.news.rows && !data.news.error}
            filter={newsFilter}
          />
        ) : error ? (
          <section className="panel empty" role="alert">
            {error}
            <button className="btn" onClick={refresh}>
              <RefreshCw size={16} />
              Réessayer
            </button>
          </section>
        ) : loading ? (
          <LoadingBlocks />
        ) : missing ? (
          <div className="panel empty">Ce profil n’est pas disponible.</div>
        ) : (
          <div className="dashboard">
            {data.personalError && (
              <p role="status">
                Ton historique personnel est indisponible.
                <button className="text-btn" onClick={refresh}>
                  Réessayer
                </button>
              </p>
            )}
            {(journal || path === "/classement") && (
              <Scoreboard
                range={range}
                path={path}
                period={period}
                mode={mode}
                stats={journal ? journalStats : stats}
                rows={journal ? feed : rows}
                byTime={journal ? historyProps.byTime : byTime}
                ranked={ranked}
                user={user}
                onProfile={openProfile}
              />
            )}
            {home && (
              <div className="columns team-columns">
                <History listKey={urlFor(route)} {...historyProps} onMore={() => go({ path: "/activites" })} />
                <Ranking {...rankingProps} onMore={() => go({ path: "/classement" })} />
              </div>
            )}
            {profile && gps.error && !gps.loading && (
              <div role="status" className="gps-message">
                Certains tracés sont indisponibles. {gps.error}{" "}
                <button className="text-btn" onClick={gps.retry}>
                  Réessayer
                </button>
              </div>
            )}
            {explorer && !modes.length && (
              <div className="panel empty">
                Aucun tracé GPS sur cette période.{" "}
                <button className="text-btn" onClick={() => visit("carte", undefined, "all")}>
                  Voir tout l’historique
                </button>
              </div>
            )}
            {profile && ((explorer && modes.length > 0) || reports) && (
              <Exploration key={urlFor(route)} {...{gps,period,view,rows,matching,profileRows,mode,visit,users,revision,own}}
                token={user?.tracker_active ? token : ""}
                focus={focusRoute} onOpen={showActivity} onDay={showDay} onProfile={openProfile}
                chooseMonth={range => go({view:"mensuel", range},true)}/>
            )}
            {overview && (
              <>
                {(!reports || !rows.length) && <Bilan
                  {...{ rows, stats, byTime, mode, period, gps, profile }}
                  onMap={gps.routes.length > 0 && !byTime ? () => go({ view: "carte" }) : null}
                />}
                {!reports && <VolumeChart {...{ rows, period, byTime, mode }} />}
                {own && <WeeklyRhythm rows={rows} period={period} byTime={byTime} />}
                {own && token && <HeartRate key={user.id} {...{ rows, sessions, period, revision, token }} />}
              </>
            )}
            {profile && view === "calendrier" && (
              <TravelCalendar
                key={urlFor(route)}
                {...{ rows, period, gps }}
                onOpen={showActivity}
                onDay={showDay}
              />
            )}
            {path === "/classement" && <Ranking {...rankingProps} />}
            {overview && rows.length > 0 && stats.timedCount === 0 && (
              <small className="coverage">Aucune durée renseignée pour cette sélection.</small>
            )}
            {(overview || journal) && <History listKey={urlFor(route)} {...historyProps} />}
          </div>
        )}
      </main>
      </MotionReady.Provider>
      {notice && (
        <button className="toast" role="status" onClick={() => setNotice("")}>
          {notice}
          <X size={16} />
        </button>
      )}
      {modal && minimumElapsed && (user || ["login", "day", "route", "stravaInvite"].includes(modal.kind)) && (
        <Modal
          className={
            viewingRoute ? "route-dialog" :
            modal.kind === "account" ? "account-dialog" :
            modal.kind === "memberAccount" ? "member-dialog" : ""
          }
          key={modal.kind}
          title={
            modal.kind === "day"
              ? dayjs(modal.date).format("D MMMM YYYY")
              : modal.kind === "memberAccount"
                ? "Compte · " + modal.target.name
                : modalTitles[modal.kind]
          }
          onEdit={editableRoute ? () => open("edit", modal.target, routeSession) : null}
          onDelete={editableRoute ? () => open("delete", modal.target, routeSession) : null}
          onClose={() => setModal(null)}
        >
          {(run) => {
            if (modal.kind === "reviews")
              return (
                <ImportReviews
                  {...{ reviews, token, run, refresh }}
                  member={modal.target}
                  report={modal.report}
                />
              );
            if (modal.kind === "day")
              return (
                <DayActivities rows={rows.filter((row) => row.date === modal.date)} onSelect={showActivity} />
              );
            if (modal.kind === "route") {
              if (!routeSession || (routeSession.strava_activity_id && !modalOwner)) return null;
              return (
                <ActivityRoute
                  key={routeSession.id}
                  gps={gps}
                  access={access}
                  onMap={
                    profile && view !== "carte" && mapAvailable && gps.results.has(String(routeSession.id))
                      ? () => {
                          visit("carte",routeSession.id);
                        }
                      : null
                  }
                  session={routeSession}
                  member={modal.target}
                  token={user?.tracker_active === false && !routeSession.strava_activity_id ? "" : token}
                  run={run}
                  onProfile={profile ? null : () => openProfile(modal.target)}
                  viewer={user}
                  onSynced={(result) => {
                    setModal(null);
                    refresh();
                    setNotice(
                      result.removed
                        ? "Séance retirée, ce sport n’est pas suivi."
                        : "Séance actualisée depuis Strava",
                    );
                  }}
                />
              );
            }
            if (modal.kind === "login")
              return (
                <Login
                  run={run}
                  login={async (credentials) => {
                    const signedIn = await login(credentials);
                    if (modal.personal) openProfile(signedIn);
                    else setModal(null);
                    setNotice("Connexion réussie");
                  }}
                />
              );
            if (modal.kind === "stravaInvite")
              return (
                <StravaInvite
                  member={profile}
                  {...{ user, token, login, logout, run }}
                  loading={!data.ready && !error}
                />
              );
            if (modal.kind === "memberAccount")
              return (
                isAdmin && (
                  <MemberAccount
                    member={modal.target}
                    own={modalOwner}
                    {...{ token, run, refresh, range }}
                    onSettings={() => open("account")}
                    reviews={reviewButton(modal.target)}
                    onReview={(report) => review(modal.target, report)}
                  />
                )
              );
            if (modal.kind === "account")
              return (
                <Account
                  gpsCount={access.count}
                  onSaved={(result) => {
                    updateAccount(result);
                    if (result.user && result.user.preferred_sport !== user.preferred_sport && selection.mode) {
                      const next = { ...selection, mode: null };
                      window.history.replaceState(window.history.state, "", urlFor(next));
                      setSelection(next);
                    }
                    if (result.user) refresh();
                  }}
                  run={run}
                  token={token}
                  user={user}
                  reviews={reviewButton()}
                  onReview={(report) => review(user, report)}
                  permissions={user.tracker_active && <RoutePermissions access={access} users={users} />}
                  profile={() => openProfile(user)}
                  logout={() => {
                    logout();
                    setModal(null);
                    setNotice("Déconnexion réussie");
                  }}
                  onVisibility={async (published) => {
                    const result = await apiJson("PUT", "/me/sync-visibility", { published }, token);
                    setSyncVisibility(result.published);
                    refresh();
                  }}
                  openImport={() => open("import")}
                  refresh={refresh}
                  exportAll={async () =>
                    downloadCSV(`natrack-${slug(user)}.csv`, await apiGet("/me/sessions", token))
                  }
                />
              );
            if (modal.kind === "import")
              return (
                <ImportForm
                  run={run}
                  target={modal.target}
                  onImport={importRows}
                  owner={modalOwner}
                  published={modalOwner && user.publish_synced_stats}
                  canShare={modalOwner && user.tracker_active !== false && !user.publish_synced_stats}
                />
              );
            if (["delete", "edit"].includes(modal.kind) && !canChangeSession(user, modal.session))
              return <p role="alert">Cette séance ne peut plus être modifiée.</p>;
            if (modal.kind === "delete")
              return (
                <DeleteSession
                  {...modal}
                  run={run}
                  remove={remove}
                  cancel={() => open("route", modal.target, modal.session)}
                />
              );
            return (
              <SessionForm
                {...modal}
                mode={mode}
                owner={modalOwner}
                run={run}
                save={save}
                remove={remove}
              />
            );
          }}
        </Modal>
      )}
    </MapSettings>
  );
}
