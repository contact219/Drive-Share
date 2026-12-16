import { useEffect, useState } from "react";
import { Loader2, ImageOff } from "lucide-react";
import { tripPhotoUrl } from "../lib/api";

/** A private trip photo (loaded with the auth header). Click opens it full size. */
export default function TripPhoto({ tripId, file, label, className = "" }: { tripId: string; file: string; label?: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    let revoke: string | null = null;
    tripPhotoUrl(tripId, file).then((u) => { revoke = u; setUrl(u); }).catch(() => setFailed(true));
    return () => { if (revoke) URL.revokeObjectURL(revoke); };
  }, [tripId, file]);

  return (
    <>
      <button type="button" onClick={() => url && setZoom(true)} className={`group relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] ${className}`}>
        {url ? <img src={url} alt={label || "Trip photo"} className="h-full w-full object-cover transition group-hover:scale-105" />
          : failed ? <ImageOff className="m-auto h-5 w-5 text-slate-500" />
          : <Loader2 className="m-auto h-5 w-5 animate-spin text-slate-500" />}
        {label && <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 text-left text-[11px] text-white">{label}</span>}
      </button>
      {zoom && url && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(false)} role="dialog" aria-label={label || "Trip photo"}>
          <img src={url} alt={label || "Trip photo"} className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </>
  );
}
