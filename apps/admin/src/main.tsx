import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { AuthProvider } from "./lib/auth";
import "./globals.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      // Refetch when the operator comes back to the tab. This was off, which
      // together with a 30s staleTime and no cache invalidation on server
      // changes meant the admin showed page-load data indefinitely — the
      // "nothing updates until I refresh" complaint. `useEntitySync` handles
      // live changes; this covers the case of returning to a tab left open.
      refetchOnWindowFocus: true,
      // Short, because the socket is what keeps things fresh now. This is only
      // the backstop for when the websocket cannot connect at all.
      staleTime: 10_000,
    },
  },
});

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
