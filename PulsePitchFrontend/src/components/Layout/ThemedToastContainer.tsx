import { ToastContainer } from "react-toastify";
import { useTheme } from "../../hooks/useTheme";

export const ThemedToastContainer = () => {
  const { resolvedTheme } = useTheme();
  return <ToastContainer theme={resolvedTheme} />;
};
