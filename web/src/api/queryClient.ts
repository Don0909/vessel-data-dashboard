import { QueryClient } from "@tanstack/react-query";
import { DataError } from "./data";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // The files never change while the page is open.
      staleTime: Infinity,
      networkMode: "always",
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const isClientError =
          error instanceof DataError && error.status >= 400 && error.status < 500;
        return !isClientError && failureCount < 2;
      },
    },
  },
});
