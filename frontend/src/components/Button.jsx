export function Button({
  children,
  className = "",
  variant = "primary",
  onClick,
  type = "button",
  disabled = false,
  ...props
}) {
  const variants = {
    primary:
      "bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 text-white shadow-[0_10px_30px_-10px_rgba(99,102,241,0.75)] hover:shadow-[0_14px_38px_-8px_rgba(56,189,248,0.65)] hover:brightness-110 border border-white/15",
    secondary:
      "bg-white/[0.05] hover:bg-white/[0.1] text-slate-100 border border-white/10 hover:border-white/20 backdrop-blur-md",
    ghost:
      "bg-transparent hover:bg-white/[0.06] text-slate-300 hover:text-white border border-transparent",
    danger:
      "bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 hover:text-rose-200 border border-rose-500/30 hover:border-rose-400/50",
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group relative inline-flex items-center justify-center gap-2.5 rounded-xl px-6 py-3 text-sm font-semibold tracking-tight transition-all duration-300 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer overflow-hidden ${
        variants[variant] || variants.primary
      } ${className}`}
      {...props}
    >
      {variant === "primary" && !disabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-shimmer"
        />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}
