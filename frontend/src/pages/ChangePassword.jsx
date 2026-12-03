import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Key, Lock } from "lucide-react";
import { Input } from "../components/Input.jsx";
import { Button } from "../components/Button.jsx";
import { Error } from "../components/Error.jsx";
import { Scene3D } from "../components/Scene3D.jsx";
import { TiltCard } from "../components/TiltCard.jsx";
import { axiosInstance } from "../axios/axios.js";
import { removeEmail } from "../features/forgetPassword/forgetSlice.js";

export function ChangePasswordPage() {
  const { register, handleSubmit, watch } = useForm();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const email = useSelector((state) => state?.forgetPassword?.email);

  const newPass = watch("newPassword", "");

  const onSubmit = async (data) => {
    setIsLoading(true);
    setError("");
    try {
      const response = await axiosInstance.patch(
        "/api/v1/users/forget-password",
        {
          email,
          newPassword: data?.newPassword,
        }
      );
      if (response.status === 200) {
        dispatch(removeEmail());
        navigate("/login");
      } else {
        setError(response.message || "Could not update password");
      }
    } catch (err) {
      setError(err?.message || "Could not update password");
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
              <span className="h-1.5 w-8 rounded-full bg-emerald-400" />
              <span className="h-1.5 w-8 rounded-full bg-indigo-400" />
            </div>

            <div className="text-center mb-8">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-300">
                <Key size={22} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Set new password
              </h1>
              <p className="text-sm text-slate-400 mt-1.5">
                Choose a strong password for your VisioScribe account.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <Input
                label="New password"
                type="password"
                icon={Lock}
                placeholder="Enter new password"
                disabled={isLoading}
                {...register("newPassword", {
                  required: true,
                  validate: {
                    matchPattern: (value) =>
                      /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(value) ||
                      setError(
                        "Password must be at least 8 characters with at least one letter and one number"
                      ),
                  },
                })}
              />

              <div className="flex flex-wrap gap-2">
                {[
                  { ok: newPass.length >= 8, label: "8+ characters" },
                  { ok: /[A-Za-z]/.test(newPass), label: "1 letter" },
                  { ok: /\d/.test(newPass), label: "1 number" },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors ${
                      rule.ok
                        ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-300"
                        : "bg-white/[0.03] border-white/10 text-slate-500"
                    }`}
                  >
                    <Check size={10} />
                    {rule.label}
                  </span>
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
                    Updating password…
                  </>
                ) : (
                  "Update password"
                )}
              </Button>
            </form>

            <div className="mt-7 pt-6 border-t border-white/[0.08] text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-white transition-colors"
              >
                <ArrowLeft size={14} />
                Back to sign in
              </Link>
            </div>
          </div>
        </TiltCard>
      </motion.div>
    </div>
  );
}
