import React, { useRef, useState } from "react";
import { MapPinned } from "lucide-react";
import { pointsFromGPX } from "../utils/gpx";

export function TeamRouteInput({ existing, points, setPoints, run }) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  const [expanded, setExpanded] = useState(false);
  return (
    <details className="gpx" open={expanded} onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <summary><MapPinned size={16} /> {existing ? "Parcours partagé" : "Ajouter un parcours GPX"}</summary>
      <p>Choisis un GPX de ta montre ou de ton GPS. Vérifie le départ et l’arrivée avant de partager.</p>
      <input type="file" ref={input} aria-label="Parcours GPX" accept=".gpx,application/gpx+xml"
        onChange={(e) => {
          const file = e.target.files[0];
          setPoints(undefined);
          setPreview(null);
          if (!file) return;
          run(async () => {
            if (file.size > 10 * 1024 * 1024) throw new Error("Fichier trop volumineux (10 Mo maximum).");
            const track = pointsFromGPX(await file.text());
            const Map = (await import("./RouteMap")).default;
            setPreview({ track, Map });
          });
        }}
      />
      {preview && (
        <>
          <preview.Map points={preview.track} />
          <label className="check">
            <input type="checkbox" checked={!!points} required
              onChange={(e) => setPoints(e.target.checked ? preview.track : undefined)}
              onInvalid={() => setExpanded(true)} />
            <span>J’ai l’autorisation de partager ce parcours avec les membres connectés de l’équipe.</span>
          </label>
          <button type="button" className="text-btn" onClick={() => {
            setPoints(undefined);
            setPreview(null);
            input.current.value = "";
          }}>Annuler le fichier</button>
        </>
      )}
      {!preview && existing && (
        <label className="check">
          <input type="checkbox" checked={points === null}
            onChange={(e) => setPoints(e.target.checked ? null : undefined)} />
          Retirer le tracé à l’enregistrement
        </label>
      )}
    </details>
  );
}
