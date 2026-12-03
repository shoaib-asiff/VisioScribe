import { Link } from "react-router-dom";
import { useCallback, useState } from "react";
import { ArrowUpRight, Check, Copy, Trash2 } from "lucide-react";
import { axiosInstance } from "../../axios/axios.js";
import { Error } from "../Error.jsx";
import { TiltCard } from "../TiltCard.jsx";

export function HistoryCard({ imageURL, caption, id, onDelete }) {
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const onDeleteCard = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDeleting(true);
      try {
        const response = await axiosInstance.delete(
          `/api/v1/chat/delete-chat/${id}`
        );
        if (response?.status === 200) {
          onDelete(id);
        } else {
          setError(response?.message || "Failed to delete item");
        }
      } catch (err) {
        setError(err?.message || "Failed to delete item");
      } finally {
        setIsDeleting(false);
      }
    },
    [id, onDelete]
  );

  const handleCopy = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!caption) return;
      try {
        await navigator.clipboard.writeText(caption);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        setError("Could not copy caption");
      }
    },
    [caption]
  );

  return (
    <>
      {error && <Error error={error} />}
      <TiltCard maxTilt={5} spotlightColor="rgba(99, 102, 241, 0.16)">
        <Link
          to={`/chat/${id}`}
          className="group block h-full glass-panel glass-panel-hover rounded-3xl p-3 overflow-hidden"
        >
          {/* Image */}
          <div className="relative h-52 rounded-2xl overflow-hidden bg-[#05070e] mb-3.5">
            <img
              src={imageURL}
              alt="Captioned scene"
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity"
            />

            {/* Floating Quick Actions */}
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
              <button
                type="button"
                onClick={handleCopy}
                title="Copy caption"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-black/65 backdrop-blur-md border border-white/15 text-slate-200 hover:text-white hover:bg-indigo-500/80 transition-all cursor-pointer"
              >
                {copied ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={onDeleteCard}
                title="Delete caption"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-black/65 backdrop-blur-md border border-white/15 text-slate-200 hover:text-white hover:bg-rose-500/85 transition-all cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {/* Caption Body */}
          <div className="px-2 pb-1.5 flex flex-col justify-between gap-3">
            <p className="text-sm text-slate-200 leading-relaxed line-clamp-2 group-hover:text-white transition-colors min-h-[2.75rem]">
              {caption}
            </p>

            <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06] text-xs">
              <span className="font-mono text-[11px] text-slate-500">
                #{id?.slice(-6)}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-indigo-300 group-hover:text-sky-300 transition-colors">
                View details
                <ArrowUpRight
                  size={14}
                  className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </span>
            </div>
          </div>
        </Link>
      </TiltCard>
    </>
  );
}
