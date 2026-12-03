export function Container({ children, className = "" }) {
  return (
    <div className={`relative w-full text-slate-100 ${className}`}>
      {children}
    </div>
  );
}
