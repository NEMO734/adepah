import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, Camera, CheckCircle2, MapPin, Package, Send } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { DELIVERY_ZONES, assignNearestWarehouse, resolveDestination } from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";

export const Route = createFileRoute("/ship")({
  head: () => ({
    meta: [{ title: "Book a Delivery — Coeur Logistics" }],
  }),
  component: ShipPage,
});

async function compressImageToBase64(file: File): Promise<{ base64Data: string; contentType: string }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = rej;
    img.src = url;
  });
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
  return { base64Data: dataUrl.split(",")[1] || "", contentType: "image/jpeg" };
}

function ShipPage() {
  const { warehouses, createShipment } = useLogistics();
  const navigate = useNavigate();

  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("+233");
  const [pickupAddress, setPickupAddress] = useState("");

  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("+233");
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0]!.id);
  const [dropOffAddress, setDropOffAddress] = useState("");
  const [city, setCity] = useState("Accra");

  const [description, setDescription] = useState("");
  const [weightKg, setWeightKg] = useState("2.5");
  const [category, setCategory] = useState("Parcel");
  const [priority, setPriority] = useState<"standard" | "express">("standard");

  const [uploading, setUploading] = useState(false);
  const [photo, setPhoto] = useState<{ url: string; provider: string } | null>(null);

  const assignedPreview = useMemo(() => {
    const dest = resolveDestination({ zoneId, address: dropOffAddress, city });
    return assignNearestWarehouse(dest, warehouses);
  }, [zoneId, dropOffAddress, city, warehouses]);

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const { base64Data, contentType } = await compressImageToBase64(file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          folder: "packages",
          fileName: file.name,
          contentType,
          base64Data,
        }),
      });
      const json = (await res.json()) as { ok: boolean; url?: string; provider?: string };
      if (json.ok && json.url) {
        setPhoto({ url: json.url, provider: json.provider || "cloudflare-r2" });
      }
    } finally {
      setUploading(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const shipment = createShipment({
      senderName,
      senderPhone,
      pickupAddress,
      receiverName,
      receiverPhone,
      zoneId,
      dropOffAddress,
      city,
      description,
      weightKg: Number(weightKg) || 1,
      category,
      priority,
      packagePhotoUrl: photo?.url,
    });
    navigate({ to: "/track/$id", params: { id: shipment.trackingId } });
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-white">Create Shipment / Request Pickup</h1>
        <p className="mt-1 text-sm text-slate-400">
          Coeur automatically dispatches every booking from the closest active warehouse with spare capacity.
        </p>
      </div>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {/* Sender */}
          <section className="coeur-card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-sky-400">1. Sender &amp; Pickup</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-300">
                Sender Name
                <input
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="e.g. Castro Mensah"
                  className="coeur-input mt-1.5"
                />
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Sender Phone
                <input
                  required
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="+233241234567"
                  className="coeur-input mt-1.5 font-mono"
                />
              </label>
              <label className="block text-xs font-medium text-slate-300 sm:col-span-2">
                Pickup Address / Origin Landmark
                <input
                  required
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="e.g. Madina Market / Shop 14"
                  className="coeur-input mt-1.5"
                />
              </label>
            </div>
          </section>

          {/* Receiver & Proximity Zone */}
          <section className="coeur-card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-sky-400">
              2. Receiver &amp; Destination (Proximity Routing)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-300">
                Receiver Name
                <input
                  required
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  placeholder="e.g. Luchk Boateng"
                  className="coeur-input mt-1.5"
                />
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Receiver Phone
                <input
                  required
                  value={receiverPhone}
                  onChange={(e) => setReceiverPhone(e.target.value)}
                  placeholder="+233551234567"
                  className="coeur-input mt-1.5 font-mono"
                />
              </label>
              <label className="block text-xs font-medium text-slate-300 sm:col-span-2">
                Delivery Zone (GPS Coordinates)
                <select
                  value={zoneId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setZoneId(nextId);
                    const z = DELIVERY_ZONES.find((item) => item.id === nextId);
                    if (z) setCity(z.city);
                  }}
                  className="coeur-input mt-1.5"
                >
                  {DELIVERY_ZONES.map((z) => (
                    <option key={z.id} value={z.id} className="bg-slate-900">
                      {z.label} — {z.city} ({z.lat.toFixed(3)}, {z.lng.toFixed(3)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Street / Hostel / Drop-off Address
                <input
                  required
                  value={dropOffAddress}
                  onChange={(e) => setDropOffAddress(e.target.value)}
                  placeholder="e.g. UPSA Hostel Block A, Room 112"
                  className="coeur-input mt-1.5"
                />
              </label>
              <label className="block text-xs font-medium text-slate-300">
                City / Region
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="coeur-input mt-1.5"
                />
              </label>
            </div>
          </section>

          {/* Package Details & R2 Photo */}
          <section className="coeur-card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-sky-400">
              3. Package Details &amp; Media (Cloudflare R2)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-300 sm:col-span-3">
                What is being delivered?
                <input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. 2x Textbooks + Dell Charger"
                  className="coeur-input mt-1.5"
                />
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Category
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="coeur-input mt-1.5">
                  <option className="bg-slate-900">Parcel</option>
                  <option className="bg-slate-900">Electronics</option>
                  <option className="bg-slate-900">Documents</option>
                  <option className="bg-slate-900">Groceries</option>
                  <option className="bg-slate-900">Fragile</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Weight (kg)
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="coeur-input mt-1.5 font-mono"
                />
              </label>
              <label className="block text-xs font-medium text-slate-300">
                Dispatch Speed
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as "standard" | "express")}
                  className="coeur-input mt-1.5"
                >
                  <option value="standard" className="bg-slate-900">Standard Hub Route</option>
                  <option value="express" className="bg-slate-900">Express Priority</option>
                </select>
              </label>
            </div>

            <div className="mt-4">
              <span className="block text-xs font-medium text-slate-300">Optional Package Photo (Uploaded to Cloudflare R2)</span>
              <div className="mt-2 flex flex-wrap items-center gap-4">
                <label className="coeur-btn-secondary cursor-pointer text-xs">
                  <Camera className="size-4 text-sky-400" />
                  {uploading ? "Uploading to R2…" : photo ? "Replace Photo" : "Attach Package Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
                {photo && (
                  <div className="flex items-center gap-2 text-xs text-emerald-400">
                    <CheckCircle2 className="size-4" />
                    <span>Stored ({photo.provider})</span>
                    <img src={photo.url} alt="Package preview" className="size-10 rounded border border-slate-700 object-cover" />
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Summary: Live Proximity Hub Assignment */}
        <aside className="coeur-card h-fit space-y-5 p-6 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Building2 className="size-4 text-sky-400" /> Auto-Dispatch Preview
          </div>

          {assignedPreview ? (
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-sky-300">{assignedPreview.warehouse.code}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[11px] text-sky-200">
                  <MapPin className="size-3" /> {assignedPreview.distanceKm} km
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-white">{assignedPreview.warehouse.name}</p>
              <p className="mt-0.5 text-slate-300">{assignedPreview.warehouse.address}, {assignedPreview.warehouse.city}</p>
              <p className="mt-2 font-mono text-[11px] text-slate-400">
                Shelf Load: {assignedPreview.warehouse.activePackages} / {assignedPreview.warehouse.capacity}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
              No active warehouses available. Enable a hub in Ops &amp; Warehouses.
            </div>
          )}

          <div className="space-y-2 border-t border-slate-800 pt-4 text-xs text-slate-400">
            <div className="flex justify-between">
              <span>Chain of Custody</span>
              <span className="font-mono text-slate-200">Append-Only Log</span>
            </div>
            <div className="flex justify-between">
              <span>In-Transit Cancellation</span>
              <span className="font-mono text-slate-200">Auto-RTO Protected</span>
            </div>
            <div className="flex justify-between">
              <span>Mid-Transit Reroute</span>
              <span className="font-mono text-slate-200">Enabled</span>
            </div>
          </div>

          <button type="submit" disabled={!assignedPreview || uploading} className="coeur-btn-primary w-full py-3">
            <Send className="size-4" /> Create Shipment &amp; Assign Hub
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <Package className="size-3.5" /> Generates instant tracking ID (`CR-XXXXXX`)
          </p>
        </aside>
      </form>
    </AppShell>
  );
}
