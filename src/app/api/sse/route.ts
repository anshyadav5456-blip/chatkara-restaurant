import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { subscribeRealtimeEvents, type RealtimeEvent } from "@/lib/realtime/bus";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const trackingToken = req.nextUrl.searchParams.get("trackingToken");
  const user = await getCurrentUser();

  if (!user && !trackingToken) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown, eventName = "update") => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      send({ connected: true, scope: trackingToken ? "TRACKING" : "STAFF" }, "ready");

      const unsubscribe = subscribeRealtimeEvents((event: RealtimeEvent) => {
        if (trackingToken) {
          if (event.trackingToken === trackingToken) {
            send(event);
          }
          return;
        }
        if (user?.role === "SUPER_ADMIN") {
          send(event);
          return;
        }
        if (user?.restaurantId && event.restaurantId === user.restaurantId) {
          if (
            user.role === "OWNER" ||
            !event.branchId ||
            !user.branchId ||
            event.branchId === user.branchId
          ) {
            send(event);
          }
        }
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keep-alive\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
      };

      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
