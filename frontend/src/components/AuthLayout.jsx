import { useEffect, useRef, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router";
import { axiosInstance } from "../axios/axios.js";
import { login } from "../features/authentication/authSlice.js";
import { MainLoading } from "./MainLoading.jsx";

export function AuthLayout({ children, isAuthReuired = false }) {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(isAuthReuired);
  const isLoggedIn = useSelector((state) => state?.auth?.loginStatus);
  const dispatch = useDispatch();
  const isUserFetched = useRef(false);

  useEffect(() => {
    let active = true;
    const verifyAuth = async () => {
      if (!isAuthReuired) {
        setIsLoading(false);
        return;
      }

      if (isLoggedIn) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const response = await axiosInstance.get("/api/v1/users/current-user");
        if (active && response?.status === 200 && response?.data) {
          dispatch(login({ userData: response.data }));
          isUserFetched.current = true;
        }
      } catch {
        isUserFetched.current = false;
      } finally {
        if (active) {
          setIsLoading(false);
          if (!isUserFetched.current) {
            navigate("/login");
          }
        }
      }
    };

    verifyAuth();
    return () => {
      active = false;
    };
  }, [isAuthReuired, isLoggedIn, navigate, dispatch]);

  return isLoading ? <MainLoading /> : <>{children}</>;
}
