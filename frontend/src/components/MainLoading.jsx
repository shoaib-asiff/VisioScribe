import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

export function MainLoading() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#06070c] text-slate-200 px-6">
      <div className="relative flex flex-col items-center">
        <div className="relative h-16 w-16 mb-5 flex items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full border-2 border-white/10 border-t-indigo-400 border-r-sky-400"
          />
          <Sparkles className="h-6 w-6 text-indigo-300" />
        </div>
        <span className="text-sm font-semibold tracking-wide text-slate-300">
          VisioScribe
        </span>
        <span className="text-xs text-slate-500 mt-1">
          Preparing your workspace…
        </span>
      </div>
    </div>
  );
}
