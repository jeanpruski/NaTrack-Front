import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { API_BASE } from "../utils/api";

export function photoSource(member, viewer) {
  if (!member?.id) return null;
  if (String(member.id) === String(viewer?.id)) return viewer.avatar || null;
  if (!member.avatar_version || member.avatar_public === false) return null;
  return (
    API_BASE +
    "/users/" +
    encodeURIComponent(member.id) +
    "/avatar/" +
    encodeURIComponent(member.avatar_version)
  );
}

function PhotoViewer({ src, name, close }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      className="photo-viewer"
      aria-label={"Photo de " + name}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) close();
      }}
    >
      <div>
        <strong>{name}</strong>
        <button type="button" className="icon-btn" onClick={close} aria-label="Fermer la photo">
          <X size={21} />
        </button>
      </div>
      <img alt={"Photo de " + name} src={src} onError={close} />
    </dialog>,
    document.body,
  );
}

export function ProfilePhoto({ member, viewer, preview }) {
  const src = preview || photoSource(member, viewer);
  const [unavailable, setUnavailable] = useState(null);
  const [opened, setOpened] = useState(null);
  if (!src || unavailable === src) return null;
  const label = "Agrandir la photo de " + member.name;
  return (
    <>
      <button
        className="profile-photo"
        data-member={member.id}
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onClick={(event) => {
          event.stopPropagation();
          setOpened(src);
        }}
      >
        <img src={src} alt="" onError={() => setUnavailable(src)} />
      </button>
      {opened === src && <PhotoViewer src={src} name={member.name} close={() => setOpened(null)} />}
    </>
  );
}
