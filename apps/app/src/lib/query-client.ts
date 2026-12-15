import { QueryClient } from "@tanstack/react-query";
import { isClientError } from "@/lib/api-client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Dado vale 1 min: remontar um componente usa o cache em vez de refazer o fetch.
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      // 4xx: o pedido em si foi recusado; repetir não resolve.
      retry: (failureCount, error) => !isClientError(error) && failureCount < 3,
    },
  },
});
