import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/fridge-alerts")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleFridgeAlerts } = await import("@/lib/fridge-alerts.server");
        return handleFridgeAlerts(request, process.env["FRIDGE_DEVICE_SECRET"]);
      },
    },
  },
});