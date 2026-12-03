import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export const Input = forwardRef(
  ({ type = "text", label, icon: Icon, hint, className = "", ...props }, ref) => {
    const id = useId();
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === "password";
    const resolvedType = isPassword && showPassword ? "text" : type;

    return (
      <div className="w-full space-y-2">
        {label && (
          <label
            htmlFor={id}
            className="block text-xs font-medium text-slate-300 tracking-wide"
          >
            {label}
          </label>
        )}

        <div className="relative group">
          {Icon && (
            <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-indigo-400 transition-colors">
              <Icon size={17} />
            </div>
          )}

          <input
            type={resolvedType}
            id={id}
            ref={ref}
            className={`w-full rounded-xl bg-white/[0.04] border border-white/10 py-3 text-sm text-white placeholder-slate-500 outline-none transition-all duration-200 focus:border-indigo-400/70 focus:bg-white/[0.06] focus:ring-4 focus:ring-indigo-500/15 disabled:opacity-55 disabled:cursor-not-allowed ${
              Icon ? "pl-11" : "pl-4"
            } ${isPassword ? "pr-11" : "pr-4"} ${className}`}
            {...props}
          />

          {isPassword && (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          )}
        </div>

        {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
      </div>
    );
  }
);
