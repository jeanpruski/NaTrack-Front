import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Database,
  Download,
  FileUp,
  Footprints,
  LockKeyhole,
  LogOut,
  Mountain,
  RefreshCw,
  Share2,
  UserRound,
} from "lucide-react";
import { apiGet, apiJson } from "../utils/api";
import { sports, duration, distanceLabel } from "../utils/appUtils";
import { importReport } from "./EditModal";
import { ProfileForm, ShoeForm, PasswordForm } from "./AccountForms";

const sections = [
  ["profile", "Profil", UserRound],
  ["shoes", "Chaussures", Footprints],
  ["password", "Sécurité", LockKeyhole],
  ["strava", "Strava", Mountain],
  ["sharing", "Partages", Share2],
  ["data", "Données", Database],
];

export function Account({
  user,
  onSaved,
  gpsCount,
  permissions,
  profile,
  logout,
  run,
  token,
  refresh,
  onVisibility,
  openImport,
  exportAll,
  reviews,
  onReview,
}) {
  const [status, setStatus] = useState(null);
  const [withdrawn, setWithdrawn] = useState(null);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [logs, setLogs] = useState([]);
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    apiGet("/strava/status", token, ctrl.signal)
      .then(setStatus)
      .catch(() => {
        if (!ctrl.signal.aborted) setStatus({ failed: true });
      });
    return () => ctrl.abort();
  }, [token]);
  useEffect(() => {
    if (!status?.connected) return;
    const ctrl = new AbortController();
    apiGet("/strava/logs?limit=5", token, ctrl.signal)
      .then(setLogs)
      .catch(() => {});
    return () => ctrl.abort();
  }, [status, token]);
  const recover = () =>
    run(async () => {
      setMessage("");
      const result = await apiJson("POST", "/strava/recover", { year: Number(year) }, token);
      const report = year + " · " + importReport(result);
      setMessage(report);
      if (result.uncertain) onReview?.(report);
      setStatus({ connected: true });
      refresh();
    });
  const sync = () =>
    run(async () => {
      setMessage("");
      const result = await apiJson("POST", "/strava/sync", null, token);
      setMessage(importReport(result));
      if (result.uncertain) onReview?.(importReport(result));
      setStatus({ connected: true });
      refresh();
    });

  const [active, setActive] = useState("profile");
  const [seenShoes, setSeenShoes] = useState(false);
  const props = { user, token, run, onSaved };
  return (
    <div className="settings">
      <div className="settings-nav" role="group" aria-label="Rubriques du compte">
        {sections.map(([key, label, Icon]) => (
          <button
            key={key}
            aria-pressed={active === key}
            onClick={() => {
              setActive(key);
              if (key === "shoes") setSeenShoes(true);
            }}
          >
            <Icon size={18} />
            {label}
            {key === "sharing" && !!gpsCount && <b aria-label={gpsCount + " demande(s) GPS"}>{gpsCount}</b>}
          </button>
        ))}
        <button className="settings-logout" onClick={logout}>
          <LogOut size={17} />
          Se déconnecter
        </button>
      </div>
      <div className="settings-body">
        {reviews}
        <div hidden={active !== "profile"}>
          <div className="settings-title">
            <h3>Mon profil</h3>
            <button type="button" className="text-btn" onClick={profile}>
              Voir mon bilan <ArrowUpRight size={16} />
            </button>
          </div>
          <ProfileForm {...props} />
        </div>
        {seenShoes && (
          <div hidden={active !== "shoes"}>
            <ShoeForm {...props} active={active === "shoes"} />
          </div>
        )}
        {active === "password" && <PasswordForm {...props} />}
        {active === "sharing" && (
          <div className="form">
            <h3>Mes partages</h3>
            {permissions}
            {user.tracker_active && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!user.publish_synced_stats}
                  onChange={(e) => {
                    const published = e.target.checked;
                    run(() => onVisibility(published));
                  }}
                />
                <span>
                  <strong>Rendre publiques mes séances synchronisées</strong>
                  <br />
                  Même sans connexion, chacun verra mon prénom, la date, le sport, la distance et la durée de
                  mes séances passées et à venir, y compris celles marquées « Moi uniquement » sur Strava. Les
                  titres et horaires restent privés. Seules les personnes que tu autorises séparément peuvent
                  voir tes tracés Strava.
                </span>
              </label>
            )}
            <details>
              <summary>Partage de mes fichiers avec l’équipe</summary>
              <p>
                Le partage par fichier est indépendant. Si tu désactives les résumés publics, les fichiers
                déjà partagés restent visibles par les membres connectés jusqu’à leur retrait.
              </p>
              <button
                className="text-btn danger"
                onClick={() => {
                  if (window.confirm("Retirer de l’équipe tous les relevés partagés par fichier ?"))
                    run(async () => {
                      const result = await apiJson("DELETE", "/me/team-imports", null, token);
                      setWithdrawn(result.withdrawn);
                      refresh();
                    });
                }}
              >
                Retirer mes partages de fichiers
              </button>
              {withdrawn != null && (
                <p role="status">{withdrawn ? "Partages retirés." : "Aucun fichier partagé."}</p>
              )}
            </details>
          </div>
        )}
        {active === "strava" && (
          <div className="form">
            <div className="strava">
              <h3>
                <img src="/strava/strava-icon.svg" alt="" />
                Strava {status?.connected && "· connecté"}
              </h3>
              <p>
                NaTrack enregistre automatiquement tes séances et les mises à jour signalées par Strava. Tu
                peux consulter ton historique même sans relancer la synchronisation. Le Pilates, la
                musculation et les séances « Entraînement » sont classés en renforcement.
              </p>
              {!status ? (
                <p>Vérification…</p>
              ) : status.failed ? (
                <p>Statut Strava indisponible.</p>
              ) : status.connected ? (
                <>
                  <button className="btn" onClick={sync}>
                    <RefreshCw size={16} />
                    Synchroniser les 30 derniers jours
                  </button>
                  <details className="recover-year">
                    <summary>Compléter une année depuis Strava</summary>
                    <p>
                      Ajoute les séances absentes et complète les durées inconnues. Les saisies manuelles du
                      même sport et du même jour sont rapprochées par distance. En cas de doute, tu choisis.
                    </p>
                    <div className="inline">
                      <input
                        type="number"
                        aria-label="Année à compléter"
                        step="1"
                        min="1000"
                        max={new Date().getFullYear()}
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                      />
                      <button
                        className="btn"
                        onClick={recover}
                        disabled={!/^[1-9]\d{3}$/.test(year) || Number(year) > new Date().getFullYear()}
                      >
                        Compléter l’année
                      </button>
                    </div>
                  </details>
                  {message && <p role="status">{message}</p>}
                  {!!logs.length && (
                    <details>
                      <summary>Derniers imports</summary>
                      {logs.map((s) => (
                        <div className="preview" key={s.id}>
                          {s.date} · {sports[s.type]?.label} ·{" "}
                          {s.type !== "strength" && <>{distanceLabel(+s.distance)} · </>}
                          {duration(s.duration_s)}
                        </div>
                      ))}
                    </details>
                  )}
                  <button
                    className="text-btn danger"
                    onClick={() => {
                      if (window.confirm("Déconnecter Strava et arrêter les prochains imports ?"))
                        run(async () => {
                          await apiJson("POST", "/strava/disconnect", null, token);
                          setStatus({ connected: false });
                          setMessage("");
                        });
                    }}
                  >
                    Déconnecter Strava
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="btn strava-btn"
                    onClick={() =>
                      run(async () => {
                        const result = await apiGet("/strava/connect", token);
                        window.location.assign(result.url);
                      })
                    }
                  >
                    Connecter Strava
                  </button>
                  <details>
                    <summary>La redirection a échoué ?</summary>
                    <input
                      aria-label="Adresse de retour de Strava"
                      type="url"
                      value={url}
                      placeholder="Colle l’adresse de retour ici"
                      onChange={(e) => setUrl(e.target.value)}
                    />
                    <button
                      className="btn"
                      disabled={!url}
                      onClick={() =>
                        run(async () => {
                          const params = new URL(url).searchParams;
                          await apiJson(
                            "POST",
                            "/strava/exchange",
                            { code: params.get("code"), state: params.get("state") },
                            token,
                          );
                          setStatus({ connected: true });
                        })
                      }
                    >
                      Finaliser la connexion
                    </button>
                  </details>
                </>
              )}
            </div>
          </div>
        )}
        {active === "data" && (
          <div className="form">
            <h3>Mes données</h3>
            <p>Ajoute des activités depuis un fichier ou télécharge tout ton historique au format CSV.</p>
            <div className="inline csv-actions">
              <button className="btn" onClick={openImport}>
                <FileUp size={16} />
                Importer
              </button>
              <button className="btn" onClick={() => run(exportAll)}>
                <Download size={16} />
                Tout exporter
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
