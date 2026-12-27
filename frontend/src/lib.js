import axios from "axios";
import { createContext } from "react";

export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

export const msg = (error) =>
  error.response?.data?.message || "Cannot reach the server";

export const rs = (paise) =>
  "₹" +
  (paise / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

export const date = (value) => {
  if (!value) return "—";

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

export const Ctx = createContext(null);
