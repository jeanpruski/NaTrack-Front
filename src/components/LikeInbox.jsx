import React, { useEffect, useRef, useState } from "react";
import { Bell, Heart, X } from "lucide-react";
import dayjs from "dayjs";
import { apiGet } from "../utils/api";
import { sports } from "../utils/appUtils";

function ago(s) {
  if (s < 60) return "À l’instant";
  if (s < 3600) return Math.floor(s / 60) + " min";
  if (s < 86400) return Math.floor(s / 3600) + " h";
  return Math.floor(s / 86400) + " j";
}
export function LikeInbox({ user, token, revision, onOpen }) {
  const key = "natrack:likes-read:" + user.id;
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [open, toggle] = useState(false);
  const root = useRef(null);
  const [seen, mark] = useState(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(key));
      return new Set(Array.isArray(ids) ? ids : []);
    } catch {
      return new Set();
    }
  });
  useEffect(() => {
    const ctrl = new AbortController();
    let timer;
    const load = async () => {
      try {
        if (document.visibilityState === "hidden") return;
        const rows = await apiGet("/me/like-notifications", token, ctrl.signal);
        if (!ctrl.signal.aborted) {
          setItems(rows);
          setFailed(false);
        }
      } catch {
        if (!ctrl.signal.aborted) setFailed(true);
      } finally {
        if (!ctrl.signal.aborted) timer = setTimeout(load, 60000);
      }
    };
    load();
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [token, revision]);
  useEffect(() => {
    if (!open || !items) return;
    const ids = items.map((x) => x.id);
    mark(new Set(ids));
    try {
      localStorage.setItem(key, JSON.stringify(ids));
    } catch {}
  }, [key, items, open]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!root.current?.contains(e.target)) toggle(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        toggle(false);
        root.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const count = items?.filter((x) => !seen.has(x.id)).length || 0;
  return (
    <div ref={root} className="like-inbox">
      <button
        className="icon-btn"
        aria-expanded={open}
        aria-label={"Notifications" + (count ? " · " + count + " non lues" : "")}
        onClick={() => toggle(!open)}
      >
        <Bell size={18} />
        {count > 0 && <b>{count}</b>}
      </button>
      {open && (
        <section aria-label="Notifications" className="like-pop">
          <div>
            <h2>Notifications</h2>
            <button aria-label="Fermer les notifications" className="icon-btn" onClick={() => toggle(false)}>
              <X size={18} />
            </button>
          </div>
          {failed ? (
            <small>Notifications indisponibles pour le moment.</small>
          ) : !items ? (
            <small>Chargement…</small>
          ) : !items.length ? (
            <small>Aucun encouragement pour le moment.</small>
          ) : null}
          {items?.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                toggle(false);
                onOpen(x);
              }}
            >
              <Heart size={17} fill="currentColor" />
              <span>
                <b>{x.name}</b> a aimé ta séance
                <small>
                  {sports[x.type]?.label} · {dayjs(x.date).format("D MMM YYYY")}
                </small>
              </span>
              <small>{ago(x.age_s)}</small>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
