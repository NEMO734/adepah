import type { ShipmentStatus } from "@/lib/logistics";

const LIGHT_STATUS: Record<ShipmentStatus, { label: string; cls: string; dot: string }> = {
  CREATED: {
    label: "Booked",
    cls: "bg-zinc-100 text-zinc-700 border-zinc-200",
    dot: "bg-zinc-500",
  },
  AT_WAREHOUSE: {
    label: "At Nearby Hub",
    cls: "bg-blue-50 text-blue-800 border-blue-200",
    dot: "bg-blue-600",
  },
  IN_TRANSIT: {
    label: "With Driver",
    cls: "bg-indigo-50 text-indigo-800 border-indigo-200",
    dot: "bg-indigo-600",
  },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    cls: "bg-sky-50 text-sky-800 border-sky-200",
    dot: "bg-sky-600",
  },
  REROUTED: {
    label: "Address Changed",
    cls: "bg-amber-50 text-amber-900 border-amber-300",
    dot: "bg-amber-500",
  },
  CANCEL_REQUESTED_RTO: {
    label: "Returning to Hub",
    cls: "bg-red-50 text-red-800 border-red-300",
    dot: "bg-red-600",
  },
  RETURNED_TO_ORIGIN: {
    label: "Returned to Hub",
    cls: "bg-orange-50 text-orange-800 border-orange-200",
    dot: "bg-orange-500",
  },
  CANCELLED: {
    label: "Cancelled",
    cls: "bg-zinc-100 text-zinc-500 border-zinc-200",
    dot: "bg-zinc-400",
  },
  DELIVERED: {
    label: "Delivered",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
};

export function StatusBadge({ status }: { status: ShipmentStatus }) {
  const s = LIGHT_STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}
