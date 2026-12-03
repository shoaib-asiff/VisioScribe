import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { motion } from "framer-motion";
import { KeyRound, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "../components/Button.jsx";
import { Error } from "../components/Error.jsx";
import { Scene3D } from "../components/Scene3D.jsx";
import { TiltCard } from "../components/TiltCard.jsx";
import { axiosInstance } from "../axios/axios.js";
import { setEmail } from "../features/forgetPassword/forgetSlice.js";

export function OTPPage() {
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRefs = useRef([]);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const email = useSelector((state) => state?.forgetPassword?.email);

  const handleDigitChange = (idx, raw) => {
    const val = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[idx] = val;
    setDigits(next);
    if (val && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 4)
      .split("");
    if (pasted.length === 0) return;
    const next = ["", "", "", ""];
    pasted.forEach((d, i) => {
      next[i] = d;
    });
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, 3)]?.focus();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const otp = digits.join("");
    if (otp.length < 4) {
      setError("Please enter the complete 4-digit OTP code");
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const response = await axiosInstance.post("/api/v1/users/otp-verify", {
        email,
        otp,
      });
      if (response.status === 200) {
        navigate("/change-password");
      } else {
        setError(response.message || "Invalid OTP code");
      }
    } catch (err) {
      setError(err?.message || "Invalid OTP code");
    } finally {
      setIsLoading(false);
    }
  };

  const onResendClick = async () => {
    if (!email) {
      navigate("/forget-password");
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const response = await axiosInstance.post("/api/v1/users/otp-get", {
        email,
      });
      if (response.status === 200) {
        dispatch(setEmail({ email }));
        setError("New OTP sent successfully");
      } else {
        setError(response.message || "Unable to resend OTP");
      }
    } catch (err) {
      setError(err?.message || "Unable to resend OTP");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center pt-28 pb-16 px-4 sm:px-6 lg:px-8 bg-[#06070c] overflow-hidden">
      <Scene3D
        variant="ambient"
        className="fixed inset-0 w-full h-full z-0 opacity-60"
      />
      {error && <Error error={error} />}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="w-full max-w-md relative z-10"
      >
        <TiltCard maxTilt={4}>
          <div className="glass-panel rounded-3xl p-7 sm:p-10">
            {/* Stepper */}
            <div className="flex items-center justify-center gap-2 mb-7">
              <span className="h-1.5 w-8 rounded-full bg-emerald-400" />
              <span className="h-1.5 w-8 rounded-full bg-indigo-400" />
              <span className="h-1.5 w-8 rounded-full bg-white/10" />
            </div>

            <div className="text-center mb-8">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-300">
                <KeyRound size={22} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Verify your code
              </h1>
              <p className="text-sm text-slate-400 mt-1.5">
                Enter the 4-digit security code sent to{" "}
                <span className="text-slate-200 font-medium">
                  {email || "your email"}
                </span>
                .
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-6">
              <div
                onPaste={handlePaste}
                className="grid grid-cols-4 gap-3 max-w-[280px] mx-auto"
              >
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    disabled={isLoading}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    aria-label={`OTP digit ${idx + 1}`}
                    className="h-16 rounded-2xl bg-white/[0.04] border border-white/15 text-center text-2xl font-bold font-mono text-white outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/20 transition-all"
                  />
                ))}
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={isLoading}
                className="w-full py-3.5"
              >
                {isLoading ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Verifying…
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    Verify code
                  </>
                )}
              </Button>
            </form>

            <div className="mt-7 pt-6 border-t border-white/[0.08] text-center text-sm text-slate-400">
              Didn’t receive it?{" "}
              <button
                type="button"
                disabled={isLoading}
                onClick={onResendClick}
                className="inline-flex items-center gap-1.5 font-semibold text-indigo-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} />
                Resend code
              </button>
            </div>
          </div>
        </TiltCard>
      </motion.div>
    </div>
  );
}
