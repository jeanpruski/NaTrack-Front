import React, { useEffect, useState } from "react";
import { Check, Copy, RefreshCw, ShieldCheck } from "lucide-react";
import { apiGet, apiJson } from "../utils/api";
import { currentYear } from "../utils/appUtils";
import { profilePath } from "../utils/routing";
import { importReport, Login } from "./EditModal";
import "./member-account.css";

function Authorize({ token, run }) {
  return (
    <button
      className="btn strava-btn"
      onClick={() =>
        run(async () => {
          const result = await apiGet("/strava/connect?reauthorize=1", token);
          window.location.assign(result.url);
        })
      }
    >
      Autoriser sur Strava
    </button>
  );
}

// Le lien ne contient ni clé OAuth ni jeton de session. Seul le destinataire
// connecté à son propre profil peut démarrer la redirection vers Strava.
export function StravaInvite({ member, user, token, login, logout, run, loading }) {
  if (loading || (token && !user)) return <p role="status">Vérification du profil…</p>;
  if (!member) return <p role="alert">Ce profil est indisponible.</p>;
  if (!user)
    return (
      <div className="form">
        <p>Pour relier Strava au profil de {member.name}, connecte-toi à ton compte NaTrack.</p>
        <Login run={run} login={login} />
      </div>
    );
  if (String(member.id) !== String(user.id))
    return (
      <div className="form">
        <p>
          Ce lien concerne {member.name}. Tu utilises actuellement le compte de {user.name}.
        </p>
        <button className="btn" onClick={logout}>
          Changer de compte
        </button>
      </div>
    );
  return (
    <div className="form">
      <p>
        Tu vas relier ton compte Strava au profil NaTrack de <strong>{member.name}</strong>. Sur Strava,
        vérifie le compte sélectionné avant de valider.
      </p>
      <p>
        NaTrack pourra importer tes activités, y compris les séances privées. Tu gardes la main sur le partage
        des résumés et des tracés dans Mon compte.
      </p>
      <Authorize run={run} token={token} />
    </div>
  );
}

function InviteLink({ member }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const url = window.location.origin + profilePath(member) + "?connexion=strava";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setManual(true);
    }
  };
  return (
    <div className="member-invite">
      <p>
        Pour relier Strava, {member.name} doit confirmer depuis son propre compte NaTrack. Tu peux lui
        transmettre ce lien.
      </p>
      <button className="text-btn" type="button" onClick={copy}>
        {copied ? <Check size={16} /> : <Copy size={16} />}
        {copied ? "Lien copié" : "Copier le lien de connexion"}
      </button>
      {manual && (
        <input
          readOnly
          aria-label="Lien de connexion"
          value={url}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}

export function MemberAccount({ member, own, token, run, refresh, range, onSettings }) {
  const base = "/users/" + encodeURIComponent(member.id) + "/strava/";
  const [status, setStatus] = useState("loading");
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState("");
  const [report, setReport] = useState("");
  const [year, setYear] = useState(/^\d{4}$/.test(range) && range <= currentYear() ? range : currentYear());
  const validYear = /^[1-9]\d{3}$/.test(year) && year <= currentYear();
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    apiGet(base + "status", token, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setStatus(result.connected ? "linked" : "manual");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("failed");
      });
    return () => controller.abort();
  }, [base, token, reload]);

  const perform = (action) =>
    run(async () => {
      setPending(action);
      setReport("");
      try {
        const result = await apiJson(
          "POST",
          base + action,
          action === "recover" ? { year: Number(year) } : null,
          token,
        );
        setStatus("verified");
        if (action === "check") return;
        const text =
          action === "recover"
            ? year +
              " · " +
              importReport(result) +
              (result.uncertain ? " · " + result.uncertain + " à vérifier" : "")
            : "30 jours · " + importReport(result);
        setReport(text);
        refresh();
      } catch (error) {
        if (error.status === 409) {
          setStatus("expired");
          return;
        }
        if (error.status === 403) throw new Error("Cette opération est réservée aux administrateurs actifs.");
        if (error.status === 404) throw new Error("Ce profil n’est plus disponible.");
        throw error;
      } finally {
        setPending("");
      }
    });
  const linked = status === "linked" || status === "verified";
  const labels = {
    loading: "Vérification…",
    failed: "Statut indisponible",
    manual: "Non lié",
    expired: "Autorisation à renouveler",
    linked: "Compte lié",
    verified: "Accès vérifié",
  };
  return (
    <div className="form member-account">
      <div className="member-status">
        <h3>
          <img src="/strava/strava-icon.svg" alt="" /> Strava
        </h3>
        <span data-state={status} role="status">
          {status === "verified" && <ShieldCheck size={15} />} {labels[status]}
        </span>
      </div>
      {status === "failed" && (
        <button className="btn" onClick={() => setReload(reload + 1)}>
          Réessayer
        </button>
      )}
      {linked && (
        <>
          <button className="text-btn check-link" onClick={() => perform("check")}>
            <RefreshCw size={15} className={pending === "check" ? "spin" : ""} />
            {pending === "check" ? "Vérification…" : "Vérifier la liaison"}
          </button>
          <section>
            <h4>Les 30 derniers jours</h4>
            <p>
              Ajoute les séances manquantes et met à jour celles déjà liées à Strava, dans la limite de 200
              activités. Les saisies manuelles sont conservées.
            </p>
            <button className="btn primary" onClick={() => perform("sync")}>
              <RefreshCw size={16} className={pending === "sync" ? "spin" : ""} />
              {pending === "sync" ? "Synchronisation…" : "Synchroniser les 30 jours"}
            </button>
          </section>
          <section>
            <h4>Compléter une année</h4>
            <p>
              Ajoute les sorties absentes et complète les durées manquantes. Les distances existantes et les
              doublons possibles restent intacts.
            </p>
            <div className="year-action">
              <input
                type="number"
                aria-label="Année à compléter"
                min="1000"
                max={currentYear()}
                step="1"
                value={year}
                onChange={(event) => setYear(event.target.value)}
              />
              <button className="btn" disabled={!validYear} onClick={() => perform("recover")}>
                {pending === "recover" ? "Récupération…" : "Compléter l’année"}
              </button>
            </div>
          </section>
        </>
      )}
      {report && (
        <p className="sync-report" role="status">
          {report}
        </p>
      )}
      {(status === "manual" || status === "expired") &&
        (own ? <Authorize token={token} run={run} /> : <InviteLink member={member} />)}
      {linked && (
        <details>
          <summary>Renouveler l’autorisation Strava</summary>
          {own ? <Authorize token={token} run={run} /> : <InviteLink member={member} />}
        </details>
      )}
      {own && (
        <button className="text-btn" onClick={onSettings}>
          Tous les réglages de mon compte
        </button>
      )}
    </div>
  );
}
