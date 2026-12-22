import { isAxiosError } from "axios";

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  const message = isAxiosError(error) ? error.response?.data?.message : undefined;
  return typeof message === "string" && message ? message : fallback;
};
