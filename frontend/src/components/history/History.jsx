import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { motion } from "framer-motion";
import { History as HistoryIcon, Plus, Search, Sparkles } from "lucide-react";
import { axiosInstance } from "../../axios/axios.js";
import { HistoryCard } from "./HIstoryCard.jsx";
import { Error } from "../Error.jsx";
import { Button } from "../Button.jsx";
import { Scene3D } from "../Scene3D.jsx";

export function History() {
  const [error, setError] = useState("");
  const [userHistory, setUserHistory] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const isNextPage = useRef(false);
  const isLoggedIn = useSelector((state) => state?.auth?.loginStatus);
  const userData = useSelector((state) => state?.auth?.userData);
  const userName = userData?.userName;
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    const fetchHistory = async () => {
      if (!isLoggedIn) {
        navigate("/login");
        return;
      }
      if (!userName) return;

      setIsLoading(true);
      setError("");
      try {
        const historyResponse = await axiosInstance.get(
          "/api/v1/users/user-history",
          {
            params: { userName, page: currentPage },
            signal: controller.signal,
          }
        );
        if (historyResponse?.status === 200) {
          const newHistory = historyResponse?.data?.docs?.[0]?.history || [];
          setUserHistory((prev) => {
            const existingIds = new Set(prev.map((c) => c._id));
            const uniqueNew = newHistory.filter((c) => !existingIds.has(c._id));
            return [...prev, ...uniqueNew];
          });
          isNextPage.current = Boolean(historyResponse?.data?.hasNextPage);
        } else {
          setError(historyResponse?.message || "Could not load history");
        }
      } catch (err) {
        if (err?.name === "CanceledError") return;
        setError(err?.message || "Failed to load history");
      } finally {
        setIsLoading(false);
      }
    };

    fetchHistory();
    return () => controller.abort();
  }, [currentPage, isLoggedIn, userName, navigate]);

  useEffect(() => {
    const handleScroll = () => {
      if (isNextPage.current && !isLoading) {
        if (
          window.innerHeight + window.scrollY >=
          document.body.offsetHeight - 120
        ) {
          setCurrentPage((prev) => prev + 1);
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isLoading]);

  const handleDelete = useCallback((id) => {
    setUserHistory((prev) => prev.filter((chat) => chat._id !== id));
  }, []);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return userHistory;
    return userHistory.filter((chat) =>
      (chat?.caption || "").toLowerCase().includes(q)
    );
  }, [userHistory, searchQuery]);

  return (
    <div className="relative min-h-screen pt-32 pb-24 px-4 sm:px-6 lg:px-8 bg-[#06070c] overflow-hidden">
      <Scene3D
        variant="ambient"
        className="fixed inset-0 w-full h-full z-0 opacity-45"
      />
      {error && <Error error={error} />}

      <div className="relative z-10 max-w-7xl mx-auto">
        {/* Header + Controls */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12"
        >
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 border border-indigo-400/20 px-3.5 py-1 text-xs font-semibold text-indigo-300 mb-4">
              <HistoryIcon size={13} />
              Caption Archive
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              Your{" "}
              <span className="font-editorial italic font-normal text-gradient-brand text-[1.12em]">
                visual library
              </span>
            </h1>
            <p className="text-sm text-slate-400 mt-2">
              {userHistory.length}{" "}
              {userHistory.length === 1 ? "saved caption" : "saved captions"} in
              your account.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {userHistory.length > 0 && (
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search captions..."
                  className="w-full sm:w-64 rounded-xl bg-white/[0.04] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/10 transition-all"
                />
              </div>
            )}

            <Button
              variant="primary"
              onClick={() => navigate("/")}
              className="py-2.5 px-5"
            >
              <Plus size={16} />
              New Caption
            </Button>
          </div>
        </motion.div>

        {/* Cards Grid */}
        {filteredHistory.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredHistory.map((chat, idx) => (
                <motion.div
                  key={chat._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: Math.min(idx * 0.05, 0.35) }}
                >
                  <HistoryCard
                    imageURL={chat.image}
                    id={chat._id}
                    caption={chat.caption}
                    onDelete={handleDelete}
                  />
                </motion.div>
              ))}
            </div>

            {isLoading && (
              <div className="mt-12 flex justify-center">
                <div className="glass-panel rounded-full px-6 py-3 flex items-center gap-3 text-xs font-medium text-slate-300">
                  <div className="h-4 w-4 rounded-full border-2 border-white/15 border-t-indigo-400 animate-spin" />
                  Loading more captions…
                </div>
              </div>
            )}
          </>
        ) : isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="glass-panel rounded-3xl p-4 h-72 animate-pulse"
              >
                <div className="h-44 rounded-2xl bg-white/[0.05] mb-4" />
                <div className="h-3.5 w-3/4 rounded bg-white/[0.06] mb-2" />
                <div className="h-3.5 w-1/2 rounded bg-white/[0.04]" />
              </div>
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-panel rounded-3xl p-12 sm:p-16 text-center max-w-xl mx-auto mt-8"
          >
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/12 border border-indigo-400/25 text-indigo-300">
              <Sparkles size={26} />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">
              {searchQuery ? "No matching captions" : "Your library is empty"}
            </h2>
            <p className="text-sm text-slate-400 mb-8 max-w-sm mx-auto">
              {searchQuery
                ? `No captions matched "${searchQuery}". Try a different keyword.`
                : "Upload your first image in the Caption Studio and it will automatically appear here."}
            </p>
            {searchQuery ? (
              <Button variant="secondary" onClick={() => setSearchQuery("")}>
                Clear search
              </Button>
            ) : (
              <Button variant="primary" onClick={() => navigate("/")}>
                <Sparkles size={16} />
                Open Caption Studio
              </Button>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
