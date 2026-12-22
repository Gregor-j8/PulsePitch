import { isAxiosError } from "axios";

interface ApiErrorBody {
  message?: unknown;
  detail?: unknown;
  errors?: Record<string, unknown>;
}

const firstFieldError = (errors: ApiErrorBody["errors"]): string | undefined => {
  const messages = Object.values(errors ?? {})
    .flat()
    .filter((message): message is string => typeof message === "string" && message.length > 0);
  return messages.length > 0 ? messages.join(" ") : undefined;
};

const asText = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined);

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (!isAxiosError<ApiErrorBody>(error)) return fallback;
  const body = error.response?.data;
  if (typeof body !== "object" || body === null) return fallback;
  return firstFieldError(body.errors) ?? asText(body.detail) ?? asText(body.message) ?? fallback;
};
