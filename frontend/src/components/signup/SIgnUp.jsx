import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  AtSign,
  Check,
  Lock,
  Mail,
  Sparkles,
  User,
} from "lucide-react";
import { Button } from "../Button.jsx";
import { Input } from "../Input.jsx";
import { Error } from "../Error.jsx";
import { Scene3D } from "../Scene3D.jsx";
import { TiltCard } from "../TiltCard.jsx";
import { axiosInstance } from "../../axios/axios.js";
import { login } from "../../features/authentication/authSlice.js";

export function SignUp() {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { register, handleSubmit, watch, setValue } = useForm();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const passwordValue = watch("password", "");
  const hasMinLen = passwordValue.length >= 8;
  const hasLetter = /[A-Za-z]/.test(passwordValue);
  const hasNumber = /\d/.test(passwordValue);

  const slugTransformation = useCallback((value) => {
    if (value && typeof value === "string") {
      return value
        .trim()
        .toLowerCase()
        .replace(/[^a-zA-Z\d]+/g, "-")
        .replace(/^-+|-+$/g, "");
    }
    return "";
  }, []);

  useEffect(() => {
    const subscription = watch((value, { name }) => {
      if (name === "fullName") {
        setValue("userName", slugTransformation(value.fullName), {
          shouldValidate: true,
        });
      }
    });
    return () => subscription.unsubscribe();
  }, [slugTransformation, watch, setValue]);

  const submitForm = useCallback(
    async (data) => {
      setIsLoading(true);
      setError("");
      try {
        const response = await axiosInstance.post(
          "/api/v1/users/register-user",
          data
        );
        if (response.status === 200) {
          const logInResponse = await axiosInstance.post(
            "/api/v1/users/login",
            {
              email: data.email,
              password: data.password,
            }
          );
          if (logInResponse.status === 200) {
            dispatch(login({ userData: logInResponse.data.user }));
            navigate("/");
          } else {
            setError(logInResponse?.message || "Account created. Please sign in.");
            navigate("/login");
          }
        } else {
          setError(response?.message || "Unable to create account");
        }
      } catch (err) {
        setError(err?.message || "Unable to create account");
      } finally {
        setIsLoading(false);
      }
    },
    [dispatch, navigate]
  );

  return (
    <div className="relative min-h-screen flex items-center justify-center pt-28 pb-16 px-4 sm:px-6 lg:px-8 bg-[#06070c] overflow-hidden">
      <Scene3D
        variant="ambient"
        className="fixed inset-0 w-full h-full z-0 opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-violet-600/15 blur-[130px]"
      />

      {error && <Error error={error} />}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        <TiltCard maxTilt={4} spotlightColor="rgba(168, 85, 247, 0.16)">
          <div className="glass-panel rounded-3xl p-7 sm:p-10">
            <div className="text-center mb-8">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-400 shadow-[0_10px_28px_-6px_rgba(99,102,241,0.75)]">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Create your account
              </h1>
              <p className="text-sm text-slate-400 mt-1.5">
                Save caption history and access your personal vision workspace.
              </p>
            </div>

            <form onSubmit={handleSubmit(submitForm)} className="space-y-4">
              <Input
                type="text"
                label="Full name"
                icon={User}
                placeholder="Shoaib Asif"
                disabled={isLoading}
                {...register("fullName", { required: true })}
              />

              <Input
                type="text"
                label="Username"
                icon={AtSign}
                placeholder="shoaib-asif"
                hint="Auto-generated from your name (you can customize it)."
                disabled={isLoading}
                {...register("userName", { required: true })}
              />

              <Input
                type="email"
                label="Email address"
                icon={Mail}
                placeholder="you@example.com"
                disabled={isLoading}
                {...register("email", {
                  required: true,
                  validate: {
                    matchPattern: (value) =>
                      /^(?=.{1,254}$)(?=.{1,64}@)(?![.])(?!.*\.\.)[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+(?<![.])@(?:(?!-)[A-Za-z0-9-]{1,63}(?<!-)\.)+[A-Za-z]{2,63}$/.test(
                        value
                      ) || setError("Please enter a valid email address"),
                  },
                })}
              />

              <div className="space-y-2.5">
                <Input
                  type="password"
                  label="Password"
                  icon={Lock}
                  placeholder="Create a strong password"
                  disabled={isLoading}
                  {...register("password", {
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

                {/* Live Password Strength Hints */}
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {[
                    { ok: hasMinLen, label: "8+ characters" },
                    { ok: hasLetter, label: "1 letter" },
                    { ok: hasNumber, label: "1 number" },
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
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={isLoading}
                className="w-full py-3.5 text-sm mt-2"
              >
                {isLoading ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Creating account…
                  </>
                ) : (
                  <>
                    Create account
                    <ArrowRight size={16} />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-7 pt-6 border-t border-white/[0.08] text-center text-sm text-slate-400">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-indigo-300 hover:text-white transition-colors"
              >
                Sign in
              </Link>
            </div>
          </div>
        </TiltCard>
      </motion.div>
    </div>
  );
}
