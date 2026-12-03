import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Mail, Send } from "lucide-react";
import { Input } from "../components/Input.jsx";
import { Button } from "../components/Button.jsx";
import { Error } from "../components/Error.jsx";
import { Scene3D } from "../components/Scene3D.jsx";
import { TiltCard } from "../components/TiltCard.jsx";
import { axiosInstance } from "../axios/axios.js";
import { logout } from "../features/authentication/authSlice.js";
import { setEmail } from "../features/forgetPassword/forgetSlice.js";

export function EmailPage() {
  const { register, handleSubmit } = useForm();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(logout());
  }, [dispatch]);

  const onSubmit = async (data) => {
    setIsLoading(true);
    setError("");
    try {
      const response = await axiosInstance.post("/api/v1/users/otp-get", data);
      if (response.status === 200) {
        dispatch(setEmail({ email: data.email }));
        navigate("/otp-verify");
      } else {
        setError(response.message || "Could not send verification code");
      }
    } catch (err) {
      setError(err?.message || "Could not send verification code");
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
              <span className="h-1.5 w-8 rounded-full bg-indigo-400" />
              <span className="h-1.5 w-8 rounded-full bg-white/10" />
              <span className="h-1.5 w-8 rounded-full bg-white/10" />
            </div>

            <div className="text-center mb-8">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-300">
                <Mail size={22} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Reset password
              </h1>
              <p className="text-sm text-slate-400 mt-1.5">
                Enter the email associated with your account to receive a 4-digit OTP.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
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

              <Button
                type="submit"
                variant="primary"
                disabled={isLoading}
                className="w-full py-3.5"
              >
                {isLoading ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Sending code…
                  </>
                ) : (
                  <>
                    <Send size={15} />
                    Send verification code
                  </>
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
