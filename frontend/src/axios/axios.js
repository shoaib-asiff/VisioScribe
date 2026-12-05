import axios from "axios";

export const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
  withCredentials: true,
  timeout: 500000,
});

const PUBLIC_SILENT_ENDPOINTS = [
  "/api/v1/users/current-user",
  "/api/v1/users/refresh-tokens",
  "/api/v1/users/login",
  "/api/v1/users/register-user",
];

axiosInstance.interceptors.response.use(
  (res) => ({
    data: res?.data?.data,
    message: res?.data?.message || "Success",
    status: res?.status,
  }),
  async (error) => {
    const originalRequest = error.config || {};
    const requestUrl = originalRequest.url || "";
    const isSilentCheck = PUBLIC_SILENT_ENDPOINTS.some((ep) =>
      requestUrl.includes(ep)
    );

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isSilentCheck
    ) {
      originalRequest._retry = true;
      try {
        await axiosInstance.get("/api/v1/users/refresh-tokens");
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
        return Promise.reject({
          status: refreshError?.response?.status || 401,
          message:
            refreshError?.response?.data?.message || "Session expired. Please sign in.",
          data: [],
        });
      }
    } else if (error.name === "CanceledError") {
      return Promise.reject(error);
    }

    const status = error?.response?.status || error?.status;
    const fallbackMessage =
      status === 413
        ? "Image file is too large. Please upload an image under 15 MB."
        : "Something went wrong. Please try again.";

    return Promise.reject({
      status,
      message: error?.response?.data?.message || fallbackMessage,
      data: [],
    });
  }
);
