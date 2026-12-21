import { useEffect } from "react";
import { restoreTheme, isTheme, applyTheme } from "../lib/theme";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router";
import { AppRoutes } from "../routes/AppRoutes";

const queryClient = new QueryClient();

export function App() {
  useEffect(() => {
    const controller = new AbortController();
    void restoreTheme(controller.signal);
    function syncTheme(event: StorageEvent) {
      if (event.key === "mindflow-theme" && isTheme(event.newValue))
        applyTheme(event.newValue, false);
    }
    window.addEventListener("storage", syncTheme);
    return () => {
      controller.abort();
      window.removeEventListener("storage", syncTheme);
    };
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
