import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  History,
  ImageOff,
  Maximize2,
  Sparkles,
  X,
} from "lucide-react";
import { axiosInstance } from "../../axios/axios.js";
import { Error } from "../Error.jsx";
import { MainLoading } from "../MainLoading.jsx";
import { Button } from "../Button.jsx";
import { TiltCard } from "../TiltCard.jsx";
import { Scene3D } from "../Scene3D.jsx";

export function ChatCard() {
  const [error, setError] = useState("");
  const { chatId } = useParams();
  const [chat, setChat] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const isLogin = useSelector((state) => state?.auth?.loginStatus);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchChat = async () => {
      setError("");
      setIsLoading(true);
      try {
        const chatResponse = await axiosInstance.get(
          isLogin
            ? `/api/v1/chat/view-chat/${chatId}`
            : `/api/v1/chat/view-chat-guest/${chatId}`
        );
        if (chatResponse?.status === 200) {
          setChat(chatResponse?.data || {});
        } else {
          setError(chatResponse?.message || "Unable to load caption");
        }
      } catch (err) {
        setError(err?.message || "Failed to load caption");
      } finally {
        setIsLoading(false);
      }
    };

    fetchChat();
  }, [chatId, isLogin]);

  const handleCopyCaption = async () => {
    if (!chat?.caption) return;
    try {
      await navigator.clipboard.writeText(chat.caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setError("Could not copy caption to clipboard");
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const wordCount = chat?.caption
    ? chat.caption.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const charCount = chat?.caption ? chat.caption.trim().length : 0;

  if (isLoading) {
    return <MainLoading />;
  }

  return (
    <div className="relative min-h-screen pt-28 pb-20 px-4 sm:px-6 lg:px-8 bg-[#06070c] overflow-hidden">
      <Scene3D
        variant="ambient"
        className="fixed inset-0 w-full h-full z-0 opacity-45"
      />
      {error && <Error error={error} />}

      <div className="relative z-10 max-w-6xl mx-auto">
        {/* Top Breadcrumb Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-all cursor-pointer"
          >
            <ArrowLeft size={15} />
            Back
          </button>

          <div className="flex items-center gap-2.5">
            {isLogin && (
              <Link
                to="/history"
                className="inline-flex items-center gap-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-all"
              >
                <History size={14} />
                All History
              </Link>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:brightness-110 transition-all"
            >
              <Sparkles size={14} />
              New Caption
            </Link>
          </div>
        </div>

        {/* Main Result Grid */}
        {chat?.image || chat?.caption ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Image Stage */}
            <div className="lg:col-span-7">
              <TiltCard maxTilt={4} spotlightColor="rgba(56, 189, 248, 0.14)">
                <div className="glass-panel rounded-3xl p-3 sm:p-4 overflow-hidden">
                  <div className="relative rounded-2xl overflow-hidden bg-[#05070e] group">
                    {chat?.image && (
                      <img
                        src={chat.image}
                        alt={chat?.name || "Analyzed image"}
                        onClick={() => setLightboxOpen(true)}
                        className="w-full max-h-[540px] object-contain mx-auto cursor-zoom-in transition-transform duration-500 group-hover:scale-[1.015]"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 px-3 py-1.5 text-xs font-medium text-white opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Maximize2 size={13} />
                      Inspect
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-3.5 pb-1 text-xs text-slate-400">
                    <span className="truncate max-w-[260px] font-mono text-slate-300">
                      {chat?.name || "Uploaded image"}
                    </span>
                    {chat?.image && (
                      <a
                        href={chat.image}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-300 hover:text-indigo-200 transition-colors"
                      >
                        Open original
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              </TiltCard>
            </div>

            {/* Caption Panel */}
            <div className="lg:col-span-5 space-y-5">
              <div className="glass-panel rounded-3xl p-6 sm:p-8 relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full bg-indigo-500/20 blur-3xl"
                />

                <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 border border-indigo-400/25 px-3 py-1 text-xs font-semibold text-indigo-300 mb-5">
                  <Sparkles size={13} />
                  AI Generated Caption
                </div>

                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15, duration: 0.5 }}
                  className="text-xl sm:text-2xl font-medium text-white leading-relaxed tracking-tight mb-7"
                >
                  “{chat?.caption}”
                </motion.p>

                {/* Metrics Chips */}
                <div className="flex flex-wrap items-center gap-2 mb-7">
                  <span className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-1.5 text-xs font-mono text-slate-300">
                    {wordCount} words
                  </span>
                  <span className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-1.5 text-xs font-mono text-slate-300">
                    {charCount} chars
                  </span>
                  {chat?.createdAt && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] border border-white/10 px-3 py-1.5 text-xs text-slate-400">
                      <Clock size={12} />
                      {formatDate(chat.createdAt)}
                    </span>
                  )}
                </div>

                {/* Primary Actions */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    variant="primary"
                    onClick={handleCopyCaption}
                    className="flex-1"
                  >
                    {copied ? (
                      <>
                        <Check size={16} />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy size={16} />
                        Copy Caption
                      </>
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => navigate("/")}
                    className="flex-1"
                  >
                    Analyze Another
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="glass-panel rounded-3xl p-16 text-center max-w-xl mx-auto">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.05] border border-white/10 text-slate-400">
              <ImageOff size={24} />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">
              Caption not found
            </h2>
            <p className="text-sm text-slate-400 mb-6">
              This caption entry could not be located or may have been deleted.
            </p>
            <Button variant="primary" onClick={() => navigate("/")}>
              Return to Studio
            </Button>
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxOpen && chat?.image && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-8 cursor-zoom-out"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-6 right-6 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
            <motion.img
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              src={chat.image}
              alt={chat?.name || "Full preview"}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] max-w-[92vw] object-contain rounded-2xl shadow-2xl cursor-default"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
