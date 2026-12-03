import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";

const PIPELINE_STEPS = [
  "Encoding image pixels & color tensors",
  "Running Salesforce BLIP vision transformer",
  "Refining natural language expression",
  "Saving session & syncing telemetry",
];

export function Loading() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStep((prev) =>
        prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-xl mx-auto my-12"
    >
      <div className="glass-panel rounded-3xl p-8 sm:p-10 text-center relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none"
        />

        {/* 3D-inspired concentric orbital spinner */}
        <div className="relative mx-auto mb-8 h-24 w-24 flex items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-400 border-r-sky-400"
          />
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
            className="absolute inset-2.5 rounded-full border-2 border-transparent border-b-violet-400 border-l-sky-300/70"
          />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/30 to-sky-500/20 border border-white/15">
            <Sparkles className="h-5 w-5 text-sky-300 animate-pulse" />
          </div>
        </div>

        <h3 className="text-xl font-bold text-white mb-2">
          Generating your caption
        </h3>
        <p className="text-sm text-slate-400 mb-8">
          Our multimodal BLIP pipeline is analyzing visual composition and context.
        </p>

        {/* Live pipeline step progress */}
        <div className="space-y-3 text-left">
          {PIPELINE_STEPS.map((label, idx) => {
            const done = idx < activeStep;
            const current = idx === activeStep;
            return (
              <div
                key={label}
                className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-xs sm:text-sm transition-all duration-300 border ${
                  current
                    ? "bg-indigo-500/12 border-indigo-400/30 text-white"
                    : done
                    ? "bg-emerald-500/8 border-emerald-500/20 text-emerald-300"
                    : "bg-white/[0.02] border-white/5 text-slate-500"
                }`}
              >
                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    done
                      ? "bg-emerald-500 text-slate-950"
                      : current
                      ? "bg-indigo-500/30 border border-indigo-400"
                      : "bg-white/5 border border-white/10"
                  }`}
                >
                  {done ? (
                    <Check size={12} strokeWidth={3} />
                  ) : current ? (
                    <span className="h-2 w-2 rounded-full bg-sky-300 animate-ping" />
                  ) : null}
                </div>
                <span className="font-medium">{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
