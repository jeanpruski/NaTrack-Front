import React, { useEffect, useRef, useState } from "react";
import { Camera, Check, Footprints } from "lucide-react";
import { apiGet, apiJson } from "../utils/api";
import { dateKey, km, sports } from "../utils/appUtils";
import { ProfilePhoto } from "../components/ProfilePhoto";
import { profilePhoto } from "../utils/profilePhoto";

function useSave({ token, onSaved, run }, section) {
  const [feedback, setFeedback] = useState(null);
  const clear = () => setFeedback(null);
  const save = (body, message, done) =>
    run(async () => {
      clear();
      try {
        const result = await apiJson("PUT", "/me/" + section, body, token);
        onSaved(result);
        done?.(result);
        setFeedback({ message });
      } catch (e) {
        let message = e.message;
        if (section === "profile" && e.status === 409)
          message = "Ce nom est déjà utilisé. Choisis-en un autre.";
        if (section === "password" && e.status === 403) message = "Le mot de passe actuel est incorrect.";
        setFeedback({ error: true, message });
      }
    });
  const problem = (message) => setFeedback({ error: true, message });
  const notice = feedback && (
    <p className="settings-notice" role={feedback.error ? "alert" : "status"}>
      {!feedback.error && <Check size={16} />}
      {feedback.message}
    </p>
  );
  return { save, clear, problem, notice };
}

export function ProfileForm(props) {
  const { user } = props;
  const [name, setName] = useState(user.name);
  const [sport, setSport] = useState(sports[user.preferred_sport] ? user.preferred_sport : "run");
  const [photo, setPhoto] = useState(user.avatar || null);
  const [shared, setShared] = useState(!!user.avatar_public);
  const [processing, setProcessing] = useState(false);
  const chooser = useRef(null);
  const { save, notice, problem, clear } = useSave(props, "profile");
  const choose = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    clear();
    setProcessing(true);
    try {
      setPhoto(await profilePhoto(file));
      setShared(false);
    } catch (e) {
      problem(e.message);
    } finally {
      setProcessing(false);
    }
  };
  return (
    <form
      className="form"
      onChange={clear}
      onSubmit={(e) => {
        e.preventDefault();
        if (processing) return;
        if (!name.trim()) return problem("Saisis ton nom.");
        save(
          {
            name: name.trim(),
            preferred_sport: sport,
            avatar_public: shared,
            ...(photo !== (user.avatar || null) ? { photo } : {}),
          },
          "Profil enregistré.",
          ({ user }) => {
            setName(user.name);
            setPhoto(user.avatar);
            setShared(user.avatar_public);
          },
        );
      }}
    >
      <div className="settings-identity">
        <div className="settings-portrait">
          {photo ? (
            <ProfilePhoto member={user} viewer={user} preview={photo} />
          ) : (
            <span aria-hidden="true">{Array.from(name.trim() || user.name)[0]}</span>
          )}
        </div>
        <div>
          <strong>{user.email}</strong>
          <div className="inline">
            <input
              ref={chooser}
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
              aria-label="Photo de profil"
              onChange={choose}
            />
            <button
              type="button"
              className="text-btn"
              disabled={processing}
              onClick={() => chooser.current.click()}
            >
              <Camera size={16} />
              {processing ? "Préparation…" : photo ? "Changer la photo" : "Ajouter une photo"}
            </button>
            {photo && (
              <button
                type="button"
                className="text-btn danger"
                disabled={processing}
                onClick={() => {
                  clear();
                  setPhoto(null);
                  setShared(false);
                }}
              >
                Retirer
              </button>
            )}
          </div>
        </div>
      </div>
      {photo && user.tracker_active && (
        <label className="check">
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
          Afficher ma photo sur mon bilan, mes activités et le classement, même sans connexion
        </label>
      )}
      <div className="settings-fields">
        <label>
          Nom affiché
          <input
            required
            maxLength={32}
            autoComplete="nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Sport par défaut
          <select value={sport} onChange={(e) => setSport(e.target.value)}>
            {Object.entries(sports).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        Ton sport par défaut est sélectionné sur toutes les pages quand tu es connecté. Tu peux changer
        le filtre à tout moment sans modifier ton profil.
      </p>
      <div className="settings-save">
        {notice}
        <button className="btn primary" disabled={processing}>
          Enregistrer le profil
        </button>
      </div>
    </form>
  );
}

export function shoeDistance(runs, date, initial) {
  return runs.reduce(
    (m, row) => (row.type === "run" && row.date >= date ? m + Number(row.distance) : m),
    Math.round(Number(initial) * 1000),
  );
}

export function ShoeForm(props) {
  const { user, token, active = true } = props;
  const [name, setName] = useState(user.shoe_name || "");
  const [date, setDate] = useState(user.shoe_start_date || (user.shoe_name ? "" : dateKey(new Date())));
  const [target, setTarget] = useState(user.shoe_target_km || "");
  const [initial, setInitial] = useState((user.shoe_initial_m || 0) / 1000);
  const [runs, setRuns] = useState(null);
  const [failed, setFailed] = useState(false);
  const { save, notice, clear } = useSave(props, "shoes");
  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    apiGet("/me/sessions?type=run", token, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) {
          setRuns(data);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => ctrl.abort();
  }, [active, token]);
  const used = date && runs && !failed ? shoeDistance(runs, date, initial) : null;
  const goal = Number(target) * 1000;
  const reset = () => {
    setName("");
    setTarget("");
    setDate(dateKey(new Date()));
    setInitial(0);
  };
  return (
    <>
      <div className="settings-title">
        <h3>Ma paire active</h3>
        {user.shoe_name && (
          <button
            className="text-btn"
            type="button"
            onClick={() => {
              clear();
              reset();
            }}
          >
            Nouvelle paire
          </button>
        )}
      </div>
      <form
        className="form"
        onChange={clear}
        onSubmit={(e) => {
          e.preventDefault();
          save(
            {
              shoe_name: name.trim(),
              shoe_start_date: date,
              shoe_target_km: Number(target),
              shoe_initial_m: Math.round(Number(initial) * 1000),
            },
            "Paire enregistrée.",
            ({ user }) => setName(user.shoe_name),
          );
        }}
      >
        <div className="shoe-meter">
          <div>
            <Footprints size={22} />
            <strong>{used === null ? "—" : km(used)} km</strong>
            <span>
              {failed
                ? "Historique indisponible"
                : !date
                  ? "Choisis une date"
                  : used === null
                    ? "Calcul…"
                    : goal > 0
                      ? used >= goal
                        ? "Objectif atteint"
                        : km(goal - used) + " km restants"
                      : "En course"}
            </span>
          </div>
          <progress
            aria-label="Kilométrage de la paire"
            value={goal > 0 && used ? used : 0}
            max={goal > 0 ? goal : 1}
          />
        </div>
        <label>
          Modèle
          <input
            placeholder="Marque et modèle"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="settings-fields">
          <label>
            Date de début
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Objectif (km)
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="100000"
              required
              placeholder="800"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </label>
        </div>
        <label>
          Kilomètres déjà parcourus avant cette date
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="100000"
            step="0.001"
            placeholder="0"
            value={initial}
            onChange={(e) => setInitial(e.target.value)}
          />
        </label>
        <p>
          NaTrack ajoute tes courses à partir de cette date incluse. Ton bilan public affiche la paire,
          les kilomètres de départ et les courses visibles.
        </p>
        <div className="settings-save">
          {notice}
          {user.shoe_name && (
            <button
              type="button"
              className="text-btn danger"
              onClick={() => {
                if (
                  window.confirm("Retirer la paire active et son objectif ? Tes séances seront conservées.")
                )
                  save({ clear: true }, "Paire retirée.", reset);
              }}
            >
              Retirer la paire
            </button>
          )}
          <button className="btn primary">Enregistrer la paire</button>
        </div>
      </form>
    </>
  );
}

export function PasswordForm(props) {
  const { save, notice, clear, problem } = useSave(props, "password");
  return (
    <form
      className="form"
      onChange={clear}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const { currentPassword, newPassword, confirmation } = Object.fromEntries(new FormData(form));
        if (newPassword !== confirmation) return problem("Les deux mots de passe ne correspondent pas.");
        if (currentPassword === newPassword) return problem("Choisis un mot de passe différent de l’actuel.");
        if (Array.from(newPassword).length < 12 || !newPassword.trim())
          return problem("Utilise au moins 12 caractères.");
        if (new Blob([newPassword]).size > 72)
          return problem("Ce mot de passe dépasse 72 octets. Raccourcis-le un peu.");
        save(
          { currentPassword, newPassword },
          "Mot de passe modifié. Les autres appareils ont été déconnectés.",
          () => form.reset(),
        );
      }}
    >
      <h3>Mot de passe</h3>
      <input
        type="text"
        name="username"
        autoComplete="username"
        readOnly
        value={props.user.email || ""}
        hidden
      />
      <label>
        Mot de passe actuel
        <input name="currentPassword" type="password" autoComplete="current-password" required />
      </label>
      <label>
        Nouveau mot de passe
        <input name="newPassword" type="password" autoComplete="new-password" minLength={12} required />
      </label>
      <label>
        Confirmer le mot de passe
        <input name="confirmation" type="password" autoComplete="new-password" required />
      </label>
      <p>
        Choisis au moins 12 caractères. Après le changement, tu resteras connecté ici et tes autres appareils
        seront déconnectés.
      </p>
      <div className="settings-save">
        {notice}
        <button className="btn primary">Modifier le mot de passe</button>
      </div>
    </form>
  );
}
