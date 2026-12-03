import { Outlet } from "react-router";
import { Header } from "./components";
import { SmoothScroll } from "./components/SmoothScroll.jsx";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { axiosInstance } from "./axios/axios.js";
import { login } from "./features/authentication/authSlice.js";
import { MainLoading } from "./components/MainLoading.jsx";

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const dispatch = useDispatch();

  useEffect(() => {
    let mounted = true;
    const fetchCurrentUser = async () => {
      try {
        const currentUserResponse = await axiosInstance.get(
          "/api/v1/users/current-user"
        );
        if (mounted && currentUserResponse.status === 200 && currentUserResponse?.data) {
          dispatch(login({ userData: currentUserResponse.data }));
        }
      } catch {
        // Guest session — stay gracefully unauthenticated without showing an error banner
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    fetchCurrentUser();
    return () => {
      mounted = false;
    };
  }, [dispatch]);

  if (isLoading) {
    return <MainLoading />;
  }

  return (
    <SmoothScroll>
      <div className="min-h-screen bg-[#06070c] text-slate-100 flex flex-col relative">
        <Header />
        <main className="flex-1 w-full">
          <Outlet />
        </main>
      </div>
    </SmoothScroll>
  );
}

export default App;
