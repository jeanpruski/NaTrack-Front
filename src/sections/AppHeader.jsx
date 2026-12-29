import React, { useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  CircleUserRound,
  LayoutDashboard,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Trophy,
} from "lucide-react";
import { SportSwitch } from "../components/Sport";
import { isExplorerView, profilePath } from "../utils/routing";
import { filterModes, getPeriod } from "../utils/appUtils";

const nav = [
  ["/activites", "Activités", Activity],
  ["/classement", "Classement", Trophy],
];

export function AppHeader({
  notifications,
  route,
  navigate,
  user,
  onAccount,
  gpsCount,
  onPersonal,
  onAdd,
  isDark,
  toggleTheme,
  refresh,
  refreshing,
}) {
  const Theme = isDark ? Sun : Moon;
  const [unavailable, setUnavailable] = useState(null);
  const avatar = user?.avatar && user.avatar !== unavailable ? user.avatar : null;
  return (
    <header className="header">
      <div className="wrap header-inner">
        <button
          className="brand"
          aria-label="Accueil NaTrack"
          aria-current={route.path === "/" ? "page" : undefined}
          onClick={() => navigate({ path: "/" })}
        >
          <img src="/big-logo.png" alt="NaTrack" />
        </button>
        <nav aria-label="Navigation principale">
          {nav.map(([path, label, Icon]) => (
            <button
              key={path}
              aria-current={route.path === path ? "page" : undefined}
              onClick={() => navigate({ path })}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
          {user && (
            <button aria-current={route.path === profilePath(user) ? "page" : undefined} onClick={onPersonal}>
              <LayoutDashboard size={17} /> Mon bilan
            </button>
          )}
        </nav>
        <div className="header-actions">
          {notifications}
          <button
            className="icon-btn refresh"
            aria-label="Actualiser"
            title="Actualiser"
            onClick={refresh}
            disabled={refreshing}
          >
            <RefreshCw size={17} className={refreshing ? "spin" : ""} />
          </button>
          <button
            className="icon-btn"
            onClick={toggleTheme}
            title="Changer de thème"
            aria-label={isDark ? "Mode clair" : "Mode sombre"}
          >
            <Theme size={19} />
          </button>
          {user && (
            <button className="btn primary add" onClick={onAdd} aria-label="Ajouter une séance">
              <Plus size={19} />
              <span>Ajouter</span>
            </button>
          )}
          <button
            title={user ? "Mon compte" : "Connexion"}
            className={user ? "account" : "btn primary"}
            aria-haspopup="dialog"
            onClick={onAccount}
            aria-label={user ? "Mon compte" : "Connexion"}
            aria-describedby={gpsCount ? "gps-inbox" : undefined}
          >
            {user ? (
              <>
                {avatar ? (
                  <>
                    <span className="profile-photo">
                      <img src={avatar} alt="" onError={() => setUnavailable(avatar)} />
                    </span>
                    <Settings size={19} />
                  </>
                ) : (
                  <>
                    <span className="avatar">{Array.from(user.name)[0]}</span>
                    <ChevronDown size={15} />
                  </>
                )}
                {!!gpsCount && (
                  <span className="gps-count" id="gps-inbox" title="Demandes GPS en attente">
                    {gpsCount}
                    <span className="sr-only"> demande{gpsCount > 1 ? "s" : ""} GPS en attente</span>
                  </span>
                )}
              </>
            ) : (
              <>
                <CircleUserRound size={18} />
                Connexion
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

const explorerModes = filterModes.filter((id) => id !== "strength");

export function Filters({ route, navigate, years, period }) {
  return (
    <div className="filters">
      <SportSwitch
        mode={route.mode}
        modes={isExplorerView(route.view) ? explorerModes : filterModes}
        onChange={(mode) => navigate({ mode }, true)}
      />
      <label className="period">
        <CalendarDays size={17} />
        {period.label}
        <ChevronDown size={15} />
        <select
          aria-label="Période"
          value={route.range}
          onChange={(e) => navigate({ range: e.target.value }, true)}
        >
          {[
            /^\d{4}-\d{2}$/.test(route.range) && route.range,
            "month", "3m", "6m",
            ...years,
            "all",
          ]
            .filter(Boolean)
            .map((key) => (
              <option key={key} value={key}>
                {getPeriod(key).label}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}
