import React from "react";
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
import { ProfilePhoto } from "../components/ProfilePhoto";
import { SportSwitch } from "../components/Sport";
import { profilePath } from "../utils/routing";
import { getPeriod } from "../utils/appUtils";

const nav = [
  ["/activites", "Activités", Activity],
  ["/classement", "Classement", Trophy],
];

export function AppHeader({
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
          {user?.avatar && <ProfilePhoto member={user} viewer={user} />}
          <button
            title={user ? "Mon compte" : "Connexion"}
            className={user ? "account" : "btn primary"}
            onClick={onAccount}
            aria-label={user ? "Mon compte" : "Connexion"}
            aria-describedby={gpsCount ? "gps-inbox" : undefined}
          >
            {user ? (
              <>
                {user.avatar ? (
                  <Settings size={19} />
                ) : (
                  <span className="avatar">{Array.from(user.name)[0]}</span>
                )}
                {!!gpsCount && (
                  <span
                    className="gps-count"
                    id="gps-inbox"
                    aria-label={gpsCount + " demande(s) GPS en attente"}
                    title="Demandes GPS en attente"
                  >
                    {gpsCount}
                  </span>
                )}
                {!user.avatar && <ChevronDown size={15} />}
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

export function Filters({ route, navigate, years, period }) {
  return (
    <div className="filters">
      <SportSwitch mode={route.mode} onChange={(mode) => navigate({ mode }, true)} />
      <label className="period">
        <CalendarDays size={17} />
        {period.label}
        <ChevronDown size={15} />
        <select
          aria-label="Période"
          value={route.range}
          onChange={(e) => navigate({ range: e.target.value }, true)}
        >
          {["month", "3m", "6m", ...years, "all"].map((key) => (
            <option key={key} value={key}>
              {getPeriod(key).label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
