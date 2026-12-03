import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

export function Error({ error, type }) {
  const [isVisible, setIsVisible] = useState(Boolean(error));

  const message =
    typeof error === "string"
      ? error
      : error?.message || "An unexpected error occurred";

  const isSuccess =
    type === "success" ||
    /success|sent|created|logged in|verified|copied/i.test(message);

  useEffect(() => {
    if (error) {
      setIsVisible(true);
      const timer = setTimeout(() => setIsVisible(false), 5000);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [error]);

  return (
    <AnimatePresence>
      {error && isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-24 right-4 left-4 sm:left-auto z-50 sm:min-w-[340px] max-w-md"
        >
          <div
            className={`relative overflow-hidden rounded-2xl backdrop-blur-xl border shadow-2xl ${
              isSuccess
                ? "bg-emerald-950/85 border-emerald-500/35 shadow-emerald-950/50"
                : "bg-rose-950/85 border-rose-500/35 shadow-rose-950/50"
            }`}
          >
            <div className="p-4 flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  isSuccess
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-rose-500/15 text-rose-400"
                }`}
              >
                {isSuccess ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              </div>

              <div className="flex-1 min-w-0">
                <p
                  className={`text-xs font-semibold uppercase tracking-wider mb-0.5 ${
                    isSuccess ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {isSuccess ? "Success" : "Notice"}
                </p>
                <p className="text-sm text-slate-100 leading-snug break-words">
                  {message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsVisible(false)}
                className="shrink-0 rounded-lg p-1 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X size={16} />
              </button>
            </div>

            <div className="h-[2px] w-full bg-white/10">
              <div
                className={`h-full origin-left animate-progress-bar ${
                  isSuccess ? "bg-emerald-400" : "bg-rose-400"
                }`}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
