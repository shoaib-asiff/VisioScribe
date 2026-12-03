import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Lock, Mail, Sparkles } from "lucide-react";
import { Input } from "../Input.jsx";
import { Button } from "../Button.jsx";
import { Error } from "../Error.jsx";
import { Scene3D } from "../Scene3D.jsx";
import { TiltCard } from "../TiltCard.jsx";
import { axiosInstance } from "../../axios/axios.js";
import { login } from "../../features/authentication/authSlice.js";

export function Login() {
  const { register, handleSubmit } = useForm();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const onSubmit = useCallback(
    async (data) => {
      setIsLoading(true);
      setError("");
      try {
        const response = await axiosInstance.post("/api/v1/users/login", data);
        if (response.status === 200) {
          dispatch(login({ userData: response.data.user }));
          navigate("/");
        } else {
          setError(response.message || "Invalid credentials");
        }
      } catch (err) {
        setError(err?.message || "Unable to sign in");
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
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-indigo-600/15 blur-[130px]"
      />

      {error && <Error error={error} />}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        <TiltCard maxTilt={4} spotlightColor="rgba(99, 102, 241, 0.16)">
          <div className="glass-panel rounded-3xl p-7 sm:p-10">
            <div className="text-center mb-8">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-400 shadow-[0_10px_28px_-6px_rgba(99,102,241,0.75)]">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Welcome back
              </h1>
              <p className="text-sm text-slate-400 mt-1.5">
                Sign in to access your saved captions and history.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <Input
                label="Email address"
                type="email"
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

              <Input
                label="Password"
                type="password"
                icon={Lock}
                placeholder="Enter your password"
                disabled={isLoading}
                {...register("password", {
                  required: true,
                })}
              />

              <div className="flex justify-end">
                <Link
                  to="/forget-password"
                  className="text-xs font-medium text-indigo-300 hover:text-sky-300 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={isLoading}
                className="w-full py-3.5 text-sm"
              >
                {isLoading ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight size={16} />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-7 pt-6 border-t border-white/[0.08] text-center text-sm text-slate-400">
              Don’t have an account?{" "}
              <Link
                to="/signup"
                className="font-semibold text-indigo-300 hover:text-white transition-colors"
              >
                Create account
              </Link>
            </div>
          </div>
        </TiltCard>
      </motion.div>
    </div>
  );
}
