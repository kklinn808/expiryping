import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm_pending") }),
  z.object({ action: z.literal("toggle_alert"), item_id: z.string().uuid(), enabled: z.boolean().optional() }),
]);

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/fridge-event")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["FRIDGE_WEBHOOK_SECRET"] ?? "";
        const given = request.headers.get("x-fridge-secret") ?? "";
        if (!secret || !safeEqual(given, secret)) return Response.json({ error: "unauthorized" }, { status: 401 });
        let json: unknown;
        try {
          json = await request.json();
        } catch {
          return Response.json({ error: "invalid JSON" }, { status: 400 });
        }
        const parsed = Body.safeParse(json);
        if (!parsed.success) return Response.json({ error: "invalid body" }, { status: 400 });
        const { confirmAllPending, setAlert } = await import("@/lib/fridge.server");
        if (parsed.data.action === "confirm_pending") {
          return Response.json({ ok: true, confirmed: await confirmAllPending() });
        }
        const next = await setAlert(parsed.data.item_id, parsed.data.enabled);
        if (next === null) return Response.json({ error: "item not found" }, { status: 404 });
        return Response.json({ ok: true, alert_enabled: next });
      },
    },
  },
});
