import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/inter";
import "./index.css";
import { App } from "./App.tsx";
import { queryClient } from "./lib/queryClient.ts";
import { initTheme } from "./lib/theme.ts";

// Apply the resolved theme before the first paint to avoid a flash.
initTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
