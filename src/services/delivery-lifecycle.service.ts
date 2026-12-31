import type { DeliveryAction } from "@/lib/validators/delivery";

export type DeliveryState =
  | "UNASSIGNED"
  | "ASSIGNED"
  | "ACCEPTED"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "FAILED"
  | "CANCELLED";

interface TransitionRule {
  readonly from: readonly DeliveryState[];
  readonly to: DeliveryState;
  readonly timestampField:
    | "acceptedAt"
    | "pickedUpAt"
    | "outForDeliveryAt"
    | "deliveredAt"
    | "failedAt";
}

const ACTION_RULES: Record<DeliveryAction, TransitionRule> = {
  accept: { from: ["ASSIGNED"], to: "ACCEPTED", timestampField: "acceptedAt" },
  pickup: { from: ["ACCEPTED"], to: "PICKED_UP", timestampField: "pickedUpAt" },
  "out-for-delivery": {
    from: ["PICKED_UP"],
    to: "OUT_FOR_DELIVERY",
    timestampField: "outForDeliveryAt",
  },
  deliver: {
    from: ["OUT_FOR_DELIVERY"],
    to: "DELIVERED",
    timestampField: "deliveredAt",
  },
  fail: {
    from: ["PICKED_UP", "OUT_FOR_DELIVERY"],
    to: "FAILED",
    timestampField: "failedAt",
  },
};

export const resolveDeliveryTransition = (
  current: DeliveryState,
  action: DeliveryAction,
): { ok: true; rule: TransitionRule } | { ok: false; message: string } => {
  const rule = ACTION_RULES[action];
  if (!rule.from.includes(current)) {
    return {
      ok: false,
      message: `Cannot run "${action}" when delivery is "${current}".`,
    };
  }
  return { ok: true, rule };
};
