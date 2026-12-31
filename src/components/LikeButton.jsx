import React, { useEffect, useId, useRef, useState } from "react";
import { reducedMotion } from "../hooks/useMotion";
import { Heart } from "lucide-react";
import { apiGet } from "../utils/api";

const list = new Intl.ListFormat("fr");

function LikeTooltip({ id, sessionId, token, below, onDismiss }) {
  const [message, setMessage] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    const escape = (e) => {
      if (e.key === "Escape") onDismiss(null);
    };
    document.addEventListener("keydown", escape);
    // Éviter les requêtes quand le pointeur traverse simplement la liste.
    const timer = setTimeout(async () => {
      setMessage("Chargement…");
      try {
        const { names } = await apiGet(`/sessions/${encodeURIComponent(sessionId)}/likes`, token, ctrl.signal);
        if (!ctrl.signal.aborted)
          setMessage(names.length ? `Aimé par ${list.format(names)}` : "Aucun encouragement");
      } catch {
        if (!ctrl.signal.aborted) setMessage("Liste indisponible");
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
      document.removeEventListener("keydown", escape);
    };
  }, [sessionId, token, onDismiss]);

  return message ? (
    <span id={id} role="tooltip" className={below ? "like-tip below" : "like-tip"} aria-live="polite">
      {message}
    </span>
  ) : null;
}

export function LikeButton({ sessionId, count = 0, token, mine, liked, pending, onLike }) {
  const id = useId();
  const heart = useRef(null);
  const previous = useRef(liked);
  useEffect(() => {
    if (liked && !previous.current && !reducedMotion()) {
      heart.current?.animate?.(
        [{ transform: "scale(1)" }, { transform: "scale(1.38)" }, { transform: "scale(.92)" }, { transform: "scale(1)" }],
        { duration: 360, easing: "ease-out" },
      );
    }
    previous.current = liked;
  }, [liked]);
  const [placement, setPlacement] = useState(null);
  const show = (element) => setPlacement(element.getBoundingClientRect().top < 100 ? "below" : "above");
  const open = token && count > 0 && !pending && placement;
  const label = mine ? "Encouragements reçus" : liked ? "Retirer mon encouragement" : "Encourager";

  return (
    <span
      className="like-anchor"
      onPointerEnter={(e) => { if (e.pointerType !== "touch") show(e.currentTarget); }}
      onPointerLeave={() => setPlacement(null)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) show(e.currentTarget); }}
      onBlur={() => setPlacement(null)}
    >
      <button
        type="button"
        className="like"
        aria-pressed={liked}
        aria-disabled={mine || pending}
        aria-describedby={open ? id : undefined}
        title={count === 0 ? label : !token ? "Connecte-toi pour voir les encouragements" : undefined}
        onClick={mine || pending ? undefined : () => onLike(sessionId)}
        aria-label={label}
      >
        <Heart ref={heart} size={16} fill={liked ? "currentColor" : "none"} />
        {count}
      </button>
      {open && (
        <LikeTooltip key={count} id={id} sessionId={sessionId} token={token}
          below={placement === "below"} onDismiss={setPlacement} />
      )}
    </span>
  );
}
