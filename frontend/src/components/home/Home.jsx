import { useCallback, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import Webcam from "react-webcam";
import { useNavigate } from "react-router";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import {
  Sparkles,
  UploadCloud,
  Camera,
  X,
  ArrowDown,
  Wand2,
  Layers,
  Activity,
  Cpu,
  ShieldCheck,
  FlipHorizontal2,
  Image as ImageIcon,
  CheckCircle2,
} from "lucide-react";
import { Button } from "../Button.jsx";
import { Loading } from "../Loading.jsx";
import { Error } from "../Error.jsx";
import { Scene3D } from "../Scene3D.jsx";
import { TiltCard } from "../TiltCard.jsx";
import { axiosInstance } from "../../axios/axios.js";

const SAMPLE_IMAGES = [
  {
    label: "Golden Retriever",
    url: "https://images.unsplash.com/photo-1546527868-ccb7ee7dfa6a?w=900&q=80",
  },
  {
    label: "Alpine Lake",
    url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=900&q=80",
  },
  {
    label: "Tropical Coast",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900&q=80",
  },
];

const PIPELINE_FEATURES = [
  {
    step: "01",
    title: "BLIP Vision-Language Core",
    description:
      "Salesforce BLIP-Large encodes dense spatial semantics, objects, lighting, and scene relationships directly from raw pixels.",
    icon: Cpu,
    accent: "from-indigo-500/20 to-indigo-500/5 text-indigo-300 border-indigo-400/25",
    spotlight: "rgba(99, 102, 241, 0.22)",
  },
  {
    step: "02",
    title: "Contextual LLM Refinement",
    description:
      "OpenRouter language models polish raw vision outputs into vivid, natural, publication-ready descriptions in seconds.",
    icon: Wand2,
    accent: "from-sky-500/20 to-sky-500/5 text-sky-300 border-sky-400/25",
    spotlight: "rgba(56, 189, 248, 0.22)",
  },
  {
    step: "03",
    title: "Live MLOps & Drift Guard",
    description:
      "Every prediction feeds structured image & text telemetry into Evidently AI, Prometheus, Grafana, and DVC for zero silent decay.",
    icon: Activity,
    accent: "from-violet-500/20 to-violet-500/5 text-violet-300 border-violet-400/25",
    spotlight: "rgba(168, 85, 247, 0.22)",
  },
];

const STACK_BADGES = [
  "Salesforce BLIP-Large",
  "PyTorch",
  "OpenRouter LLM",
  "React + Three.js",
  "Node.js & Express",
  "MongoDB Atlas",
  "Redis",
  "Cloudinary",
  "DVC & DagsHub",
  "MLflow Registry",
  "Evidently AI",
  "Prometheus & Grafana",
];

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function Home() {
  const [preview, setPreview] = useState(null);
  const [imageMeta, setImageMeta] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [image, setImage] = useState(null);
  const [isCaptured, setIsCaptured] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingSample, setLoadingSample] = useState(null);

  const webCamRef = useRef(null);
  const navigate = useNavigate();
  const loginStatus = useSelector((state) => state?.auth?.loginStatus);

  const scrollToSection = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    if (window.__visioscribeLenis) {
      window.__visioscribeLenis.scrollTo(target, { offset: -96 });
    } else {
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  const inspectImageDimensions = (url, name, size) => {
    const img = new window.Image();
    img.onload = () => {
      setImageMeta({
        name: name || "Selected image",
        width: img.naturalWidth,
        height: img.naturalHeight,
        size: size || 0,
      });
    };
    img.src = url;
  };

  const onDrop = useCallback((acceptedFiles) => {
    const file = acceptedFiles?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setImage(file);
    setPreview(objectUrl);
    setIsCaptured(false);
    setIsCapturing(false);
    setError("");
    inspectImageDimensions(objectUrl, file.name, file.size);
  }, []);

  const loadSampleImage = async (sample) => {
    setLoadingSample(sample.label);
    setError("");
    try {
      const resp = await fetch(sample.url);
      if (!resp.ok) throw new Error("Failed to fetch sample image");
      const blob = await resp.blob();
      const file = new File([blob], `${sample.label.toLowerCase().replace(/\s+/g, "-")}.jpg`, {
        type: blob.type || "image/jpeg",
      });
      const objectUrl = URL.createObjectURL(file);
      setImage(file);
      setPreview(objectUrl);
      setIsCaptured(false);
      setIsCapturing(false);
      inspectImageDimensions(objectUrl, file.name, file.size);
    } catch {
      setError("Could not load sample image. Please upload an image directly.");
    } finally {
      setLoadingSample(null);
    }
  };

  const dataURLtoBlob = useCallback((dataURL) => {
    const [header, data] = dataURL.split(",");
    const mime = header.match(/:(.*?);/)?.[1] || "image/jpeg";
    const binary = atob(data);
    const array = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      array[i] = binary.charCodeAt(i);
    }
    return new Blob([array], { type: mime });
  }, []);

  const handleCapture = useCallback(() => {
    const screenshot = webCamRef?.current?.getScreenshot();
    if (!screenshot) {
      setError("Camera feed is still initializing. Please try again.");
      return;
    }
    setIsCaptured(true);
    setPreview(screenshot);
    setImage(screenshot);
    setIsCapturing(false);
    inspectImageDimensions(screenshot, "camera-capture.jpg", 0);
  }, []);

  const resetPreview = () => {
    setPreview(null);
    setImage(null);
    setImageMeta(null);
    setIsCaptured(false);
    setError("");
  };

  const submitImage = async () => {
    if (!image) return;
    setIsLoading(true);
    setError("");

    let imageBlob = image;
    if (isCaptured) {
      imageBlob = dataURLtoBlob(image);
      setIsCaptured(false);
    }

    const formData = new FormData();
    formData.append(
      "image",
      imageBlob,
      imageMeta?.name || "visioscribe-upload.jpeg"
    );

    try {
      const response = await axiosInstance.post(
        loginStatus ? "/api/v1/chat/add-chat" : "/api/v1/chat/add-chat-guest",
        formData
      );
      if (response.status === 200 && response?.data?._id) {
        navigate(`/chat/${response.data._id}`);
      } else {
        setError(response?.message || "Unable to generate caption");
      }
    } catch (err) {
      setError(err?.message || "Failed to generate caption");
    } finally {
      setIsLoading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [] },
    multiple: false,
    maxSize: 10 * 1024 * 1024,
  });

  return (
    <div className="relative min-h-screen bg-[#06070c] overflow-hidden">
      {error && <Error error={error} />}

      {/* Ambient background glow + subtle dot matrix */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 noise-overlay opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-180px] left-1/2 -translate-x-1/2 w-[920px] h-[540px] rounded-full bg-indigo-600/18 blur-[130px] z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[260px] right-[-140px] w-[500px] h-[500px] rounded-full bg-sky-500/12 blur-[120px] z-0"
      />

      {/* ==================== HERO SECTION WITH 3D WEBGL SCENE ==================== */}
      <section className="relative pt-32 pb-16 sm:pt-40 sm:pb-24 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Live 3D Three.js Neural Vision Canvas */}
        <Scene3D
          variant="hero"
          className="absolute inset-0 w-full h-full z-0 opacity-90"
        />

        <div className="relative z-10 max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex items-center gap-2.5 rounded-full bg-white/[0.05] border border-white/10 backdrop-blur-xl px-4 py-1.5 mb-8 shadow-lg"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <span className="text-xs font-medium text-slate-300 tracking-wide">
              BLIP-Large Vision Transformer · OpenRouter LLM · Live Telemetry
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.06] mb-6"
          >
            Turn any image into{" "}
            <span className="font-editorial italic font-normal text-gradient-brand text-[1.12em] pr-1">
              expressive language
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="text-base sm:text-lg lg:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-10"
          >
            Drop a photograph or capture live from your camera. VisioScribe pairs
            deep multimodal vision encoding with natural language refinement to
            craft accurate, human-grade captions in moments.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-wrap items-center justify-center gap-3.5"
          >
            <Button
              variant="primary"
              onClick={() => scrollToSection("studio")}
              className="px-7 py-3.5 text-sm sm:text-base rounded-2xl"
            >
              <Sparkles size={17} />
              Open Caption Studio
            </Button>

            <Button
              variant="secondary"
              onClick={() => scrollToSection("pipeline")}
              className="px-6 py-3.5 text-sm sm:text-base rounded-2xl"
            >
              How it works
              <ArrowDown size={16} />
            </Button>
          </motion.div>
        </div>
      </section>

      {/* ==================== INTERACTIVE 3D CAPTION STUDIO ==================== */}
      <section
        id="studio"
        className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-24"
      >
        {isLoading ? (
          <Loading />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <TiltCard maxTilt={2.5} spotlightColor="rgba(99, 102, 241, 0.14)">
              <div className="glass-panel rounded-3xl p-4 sm:p-8 relative overflow-hidden">
                {/* Top Studio Toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-white/[0.08]">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-300">
                      <ImageIcon size={18} />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-white">
                        Interactive Caption Studio
                      </h2>
                      <p className="text-xs text-slate-400">
                        {loginStatus
                          ? "Signed in — captions automatically archive to your history"
                          : "Guest mode active — sign in anytime to save caption history"}
                      </p>
                    </div>
                  </div>

                  {/* Mode Switcher */}
                  {!preview && (
                    <div className="inline-flex rounded-xl bg-white/[0.04] p-1 border border-white/[0.08] self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setIsCapturing(false)}
                        className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                          !isCapturing
                            ? "bg-white/[0.12] text-white shadow-sm"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <UploadCloud size={14} />
                        Upload Image
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCapturing(true)}
                        className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                          isCapturing
                            ? "bg-white/[0.12] text-white shadow-sm"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <Camera size={14} />
                        Live Camera
                      </button>
                    </div>
                  )}
                </div>

                {/* VIEW 1: IMAGE PREVIEW */}
                {preview ? (
                  <div className="space-y-6">
                    <div className="relative overflow-hidden rounded-2xl bg-[#05070e] border border-white/10 group">
                      {/* Subtle scanning highlight */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400/80 to-transparent shadow-[0_0_16px_rgba(56,189,248,0.8)] z-20 animate-scan-beam"
                      />

                      <img
                        src={preview}
                        alt="Uploaded preview"
                        className="w-full max-h-[460px] object-contain mx-auto block"
                      />

                      <button
                        type="button"
                        onClick={resetPreview}
                        aria-label="Remove image"
                        className="absolute top-3.5 right-3.5 z-30 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-slate-200 hover:text-white hover:bg-rose-500/80 hover:border-rose-400 transition-all cursor-pointer"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    {/* Metadata & Actions */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/25 px-3 py-1.5 text-xs font-medium text-emerald-300">
                          <CheckCircle2 size={13} />
                          Ready for analysis
                        </span>
                        {imageMeta?.width > 0 && (
                          <span className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-1.5 text-xs font-mono text-slate-300">
                            {imageMeta.width} × {imageMeta.height}px
                          </span>
                        )}
                        {imageMeta?.size > 0 && (
                          <span className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-1.5 text-xs font-mono text-slate-400">
                            {formatBytes(imageMeta.size)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <Button variant="secondary" onClick={resetPreview}>
                          Change image
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          onClick={submitImage}
                          className="px-7"
                        >
                          <Sparkles size={16} />
                          Generate Caption
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : isCapturing ? (
                  /* VIEW 2: LIVE WEBCAM CAPTURE */
                  <div className="space-y-6">
                    <div className="relative mx-auto max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-black aspect-video shadow-2xl">
                      <Webcam
                        audio={false}
                        ref={webCamRef}
                        mirrored={mirrored}
                        screenshotFormat="image/jpeg"
                        videoConstraints={{ facingMode: "environment" }}
                        className="w-full h-full object-cover"
                      />

                      {/* Clean Camera Viewfinder Guides */}
                      <div className="pointer-events-none absolute inset-4">
                        <div className="absolute top-0 left-0 h-7 w-7 border-t-2 border-l-2 border-white/60 rounded-tl-lg" />
                        <div className="absolute top-0 right-0 h-7 w-7 border-t-2 border-r-2 border-white/60 rounded-tr-lg" />
                        <div className="absolute bottom-0 left-0 h-7 w-7 border-b-2 border-l-2 border-white/60 rounded-bl-lg" />
                        <div className="absolute bottom-0 right-0 h-7 w-7 border-b-2 border-r-2 border-white/60 rounded-br-lg" />
                      </div>

                      <div className="absolute top-3.5 left-4 inline-flex items-center gap-2 rounded-full bg-black/60 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-white border border-white/10">
                        <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                        Live Camera
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <Button
                        variant="secondary"
                        onClick={() => setIsCapturing(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => setMirrored((m) => !m)}
                      >
                        <FlipHorizontal2 size={16} />
                        Mirror
                      </Button>
                      <Button variant="primary" onClick={handleCapture}>
                        <Camera size={16} />
                        Capture Frame
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* VIEW 3: DRAG & DROP UPLOAD + QUICK TRY SAMPLES */
                  <div className="space-y-6">
                    <div
                      {...getRootProps()}
                      className={`group relative rounded-2xl border-2 border-dashed p-10 sm:p-16 text-center transition-all duration-300 cursor-pointer overflow-hidden ${
                        isDragActive
                          ? "border-sky-400 bg-sky-500/10 scale-[1.005]"
                          : "border-white/15 hover:border-indigo-400/60 bg-white/[0.02] hover:bg-indigo-500/[0.04]"
                      }`}
                    >
                      <input {...getInputProps()} />

                      <div className="relative z-10 flex flex-col items-center">
                        <div
                          className={`mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border transition-all duration-300 ${
                            isDragActive
                              ? "bg-sky-500/20 border-sky-400 text-sky-300 scale-110"
                              : "bg-indigo-500/12 border-indigo-400/25 text-indigo-300 group-hover:scale-105 group-hover:bg-indigo-500/20"
                          }`}
                        >
                          <UploadCloud size={28} />
                        </div>

                        <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
                          {isDragActive
                            ? "Drop your image to analyze"
                            : "Drag & drop an image here"}
                        </h3>
                        <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
                          Or click anywhere in this box to browse from your device.
                          Supports JPG, PNG, and WEBP up to 10 MB.
                        </p>

                        <div className="flex flex-wrap items-center justify-center gap-3">
                          <span className="inline-flex items-center gap-2 rounded-xl bg-white/[0.08] border border-white/15 px-4 py-2 text-xs font-semibold text-white group-hover:bg-white/[0.14] transition-colors">
                            Browse files
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsCapturing(true);
                            }}
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-500/15 border border-indigo-400/30 px-4 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors cursor-pointer"
                          >
                            <Camera size={14} />
                            Use camera
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Quick-Try Interactive Sample Strip */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <span className="text-xs font-medium text-slate-400">
                        No image handy? Try a sample photo:
                      </span>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {SAMPLE_IMAGES.map((sample) => (
                          <button
                            key={sample.label}
                            type="button"
                            disabled={Boolean(loadingSample)}
                            onClick={() => loadSampleImage(sample)}
                            className="group inline-flex items-center gap-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-indigo-400/40 pl-1.5 pr-3 py-1.5 text-xs font-medium text-slate-200 transition-all cursor-pointer disabled:opacity-50"
                          >
                            <img
                              src={sample.url}
                              alt={sample.label}
                              className="h-6 w-6 rounded-lg object-cover"
                            />
                            <span>
                              {loadingSample === sample.label
                                ? "Loading…"
                                : sample.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </TiltCard>
          </motion.div>
        )}
      </section>

      {/* ==================== 3D INTERACTIVE PIPELINE SHOWCASE ==================== */}
      <section
        id="pipeline"
        className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/[0.06]"
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.65 }}
          className="text-center max-w-2xl mx-auto mb-14"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 border border-indigo-400/20 px-3.5 py-1 text-xs font-semibold text-indigo-300 mb-4">
            <Layers size={13} />
            End-to-End Architecture
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-4">
            Engineered for{" "}
            <span className="font-editorial italic font-normal text-gradient-brand text-[1.1em]">
              production ML precision
            </span>
          </h2>
          <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
            Every uploaded frame flows through a fully observable, reproducible
            multimodal stack backed by DVC, MLflow, Evidently, and Grafana.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PIPELINE_FEATURES.map((item, idx) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.6, delay: idx * 0.1 }}
            >
              <TiltCard maxTilt={7} spotlightColor={item.spotlight}>
                <div className="glass-panel glass-panel-hover rounded-3xl p-7 h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br border ${item.accent}`}
                      >
                        <item.icon size={22} />
                      </div>
                      <span className="text-xs font-mono text-slate-500">
                        STEP {item.step}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white mb-2.5">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center gap-2 text-xs text-slate-400">
                    <ShieldCheck size={14} className="text-emerald-400" />
                    <span>Monitored in real time</span>
                  </div>
                </div>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ==================== TECH STACK & FOOTER ==================== */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="glass-panel rounded-3xl p-8 text-center"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 mb-5">
            Powered by the VisioScribe MLOps Stack
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {STACK_BADGES.map((tech) => (
              <span
                key={tech}
                className="rounded-full bg-white/[0.04] hover:bg-indigo-500/15 border border-white/[0.08] hover:border-indigo-400/35 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-all duration-200"
              >
                {tech}
              </span>
            ))}
          </div>
        </motion.div>
      </section>

      <footer className="relative z-10 border-t border-white/[0.06] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-indigo-400" />
            <span className="font-semibold text-slate-300">VisioScribe</span>
            <span>· Multimodal Vision-Language Studio</span>
          </div>
          <p>Built with BLIP-Large, OpenRouter, DVC, MLflow, Evidently & Grafana</p>
        </div>
      </footer>
    </div>
  );
}
