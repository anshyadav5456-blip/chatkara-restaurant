import { EventEmitter } from "events";

export interface RealtimeEvent {
  type:
    | "order.created"
    | "order.updated"
    | "order.item_updated"
    | "payment.updated"
    | "table.updated"
    | "reservation.updated"
    | "inventory.low_stock"
    | "notification.created"
    | "review.created"
    | "delivery.updated"
    | "menu.updated";
  restaurantId: string;
  branchId?: string | null;
  orderNumber?: string;
  trackingToken?: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

const globalForRealtime = globalThis as unknown as {
  __chatkaraBus?: EventEmitter;
};

function getBus(): EventEmitter {
  if (!globalForRealtime.__chatkaraBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForRealtime.__chatkaraBus = emitter;
  }
  return globalForRealtime.__chatkaraBus;
}

export function emitRealtimeEvent(
  event: Omit<RealtimeEvent, "timestamp">
): void {
  const fullEvent: RealtimeEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  getBus().emit("event", fullEvent);
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeEvent) => void
): () => void {
  const bus = getBus();
  bus.on("event", listener);
  return () => {
    bus.off("event", listener);
  };
}
