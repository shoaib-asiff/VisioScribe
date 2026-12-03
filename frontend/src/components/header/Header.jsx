import { Link, NavLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { logout } from "../../features/authentication/authSlice.js";
import { axiosInstance } from "../../axios/axios.js";
import { Error } from "../Error.jsx";
import {
  Menu,
  X,
  LogOut,
  Sparkles,
  History,
  Aperture,
  ArrowRight,
} from "lucide-react";

export function Header() {
  const isLogin = useSelector((state) => state.auth.loginStatus);
  const userData = useSelector((state) => state.auth.userData);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [error, setError] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = async () => {
    setError("");
    try {
      const response = await axiosInstance.get("/api/v1/users/logout");
      if (response?.status === 200) {
        dispatch(logout());
        navigate("/");
      } else {
        setError(response?.message || "Could not sign out");
      }
    } catch (err) {
      setError(err?.message || "Could not sign out");
    } finally {
      setIsMobileMenuOpen(false);
    }
  };

  const navElements = useMemo(
    () => [
      { name: "Studio", path: "/", icon: Aperture, isVisible: true },
      { name: "History", path: "/history", icon: History, isVisible: isLogin },
    ],
    [isLogin]
  );

  const initials = useMemo(() => {
    const source = userData?.fullName || userData?.userName || "U";
    return source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join("");
  }, [userData]);

  return (
    <>
      {error && <Error error={error} />}

      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          scrolled ? "py-3" : "py-5"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`relative flex items-center justify-between rounded-2xl px-4 sm:px-5 h-16 transition-all duration-300 ${
              scrolled
                ? "bg-[#090c16]/85 backdrop-blur-2xl border border-white/10 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.85)]"
                : "bg-[#090c16]/45 backdrop-blur-xl border border-white/[0.07]"
            }`}
          >
            {/* Brand */}
            <Link
              to="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="group flex items-center gap-3 focus:outline-none"
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-400 shadow-[0_0_24px_-4px_rgba(99,102,241,0.75)] transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold tracking-tight text-white leading-none">
                  VisioScribe
                </span>
                <span className="text-[10px] font-medium text-slate-400 tracking-wider uppercase mt-0.5">
                  AI Vision Studio
                </span>
              </div>
            </Link>

            {/* Center Navigation */}
            <nav className="hidden md:flex items-center gap-1 rounded-full bg-white/[0.03] p-1 border border-white/[0.06]">
              {navElements.map(
                (item) =>
                  item.isVisible && (
                    <NavLink
                      key={item.name}
                      to={item.path}
                      end={item.path === "/"}
                      className={({ isActive }) =>
                        `relative px-4 py-1.5 text-sm font-medium rounded-full transition-colors duration-200 flex items-center gap-2 ${
                          isActive
                            ? "text-white"
                            : "text-slate-400 hover:text-slate-100"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="headerActivePill"
                              transition={{
                                type: "spring",
                                stiffness: 360,
                                damping: 30,
                              }}
                              className="absolute inset-0 rounded-full bg-white/[0.12] border border-white/15 shadow-inner"
                            />
                          )}
                          <item.icon size={15} className="relative z-10" />
                          <span className="relative z-10">{item.name}</span>
                        </>
                      )}
                    </NavLink>
                  )
              )}
            </nav>

            {/* Right Controls */}
            <div className="hidden md:flex items-center gap-2.5">
              {isLogin ? (
                <>
                  <div className="flex items-center gap-2.5 rounded-full bg-white/[0.04] border border-white/10 pl-1.5 pr-3.5 py-1">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-sky-400 text-[11px] font-bold text-white">
                      {initials}
                    </div>
                    <span className="text-xs font-medium text-slate-200 max-w-[120px] truncate">
                      {userData?.fullName || userData?.userName || "Account"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-rose-300 bg-white/[0.03] hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 transition-all cursor-pointer"
                  >
                    <LogOut size={14} />
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(99,102,241,0.75)] hover:brightness-110 transition-all"
                  >
                    Get started
                    <ArrowRight size={14} />
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation"
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05] border border-white/10 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-x-4 top-24 z-40 md:hidden glass-panel rounded-2xl p-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1.5">
              {navElements.map(
                (item) =>
                  item.isVisible && (
                    <NavLink
                      key={item.name}
                      to={item.path}
                      end={item.path === "/"}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-indigo-500/20 text-white border border-indigo-400/30"
                            : "text-slate-300 hover:bg-white/[0.05]"
                        }`
                      }
                    >
                      <item.icon size={16} />
                      {item.name}
                    </NavLink>
                  )
              )}

              <div className="my-2 h-px bg-white/10" />

              {isLogin ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <LogOut size={16} />
                  Sign out ({userData?.userName || "Account"})
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center justify-center rounded-xl py-2.5 text-sm font-medium text-slate-200 bg-white/[0.05] border border-white/10"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center justify-center rounded-xl py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-sky-500"
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
