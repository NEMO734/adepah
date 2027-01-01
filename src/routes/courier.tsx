import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Award,
  Bike,
  Camera,
  Car,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  Package,
  Power,
  ShieldCheck,
  Star,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getBackendStatusLabel, type UserRole } from "@/integrations/firebase/db";
import { useAuth } from "@/lib/auth";
import { DELIVERY_ZONES, isTerminalStatus, type CourierVehicleType, type ShipmentStatus } from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";
import { VEHICLE_PRICING } from "@/lib/pricing";

export const Route = createFileRoute("/courier")({
  head: () => ({
    meta: [{ title: "Courier Workspace & Profile — Coeur Logistics" }],
  }),
  component: CourierWorkspacePage,
});

type WorkspaceTab = "workspace" | "apply" | "profile";

const COURIER_NEXT_STEP: Partial<Record<ShipmentStatus, { to: ShipmentStatus; label: string }>> = {
  AT_WAREHOUSE: { to: "IN_TRANSIT", label: "Confirm Pickup" },
  IN_TRANSIT: { to: "OUT_FOR_DELIVERY", label: "Start Drop-off" },
  OUT_FOR_DELIVERY: { to: "DELIVERED", label: "Mark Delivered" },
  REROUTED: { to: "OUT_FOR_DELIVERY", label: "Resume to New Address" },
};

async function compressUpload(file: File): Promise<{ base64Data: string; contentType: string }> {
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

function CourierWorkspacePage() {
  const { user, isDemoMode, signIn, signUp, switchDemoRole, signOut } = useAuth();
  const { couriers, shipments, applyAsCourier, toggleCourierOnline, scanStatus } = useLogistics();

  const [tab, setTab] = useState<WorkspaceTab>("workspace");
  const [activeCourierId, setActiveCourierId] = useState<string>(couriers[0]?.id ?? "");

  // Match signed-in user's courier profile, or let demo users switch between riders cleanly
  const myCourier = useMemo(() => {
    if (user) {
      const owned = couriers.find((c) => c.uid === user.id || c.email.toLowerCase() === user.email.toLowerCase());
      if (owned) return owned;
    }
    return couriers.find((c) => c.id === activeCourierId) ?? couriers[0] ?? null;
  }, [couriers, user, activeCourierId]);

  const greetingName = (myCourier?.fullName || user?.displayName || "Courier").split(" ")[0];

  const myJobs = useMemo(() => {
    if (!myCourier) return [];
    return shipments.filter(
      (s) =>
        s.driverId === myCourier.code ||
        s.driverName?.toLowerCase() === myCourier.fullName.toLowerCase(),
    );
  }, [shipments, myCourier]);

  return (
    <AppShell>
      {/* Bold Coeur Crimson Greeting Hero Banner (100X version of "Good day, Eric.") */}
      <div className="coeur-crimson-banner border-b border-red-900/40">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white/30 bg-white/15 shadow-lg backdrop-blur-sm">
                <Bike className="size-8 text-white" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-red-100">
                  Courier Workspace · {getBackendStatusLabel()}
                </p>
                <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Good day, {greetingName}.
                </h1>
                <p className="mt-0.5 text-xs text-red-100/90 sm:text-sm">
                  Go online to appear live on customer routes, manage deliveries, or apply with your vehicle.
                </p>
              </div>
            </div>

            {/* Live Online / Offline Toggle for Approved Couriers */}
            {myCourier && myCourier.approvalStatus === "approved" && (
              <div className="flex items-center gap-3 rounded-xl border border-white/25 bg-black/25 px-4 py-3 backdrop-blur-sm">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-red-100">
                    Dispatch Status
                  </p>
                  <p className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                    <span
                      className={`size-2.5 rounded-full ${
                        myCourier.busyTrackingId
                          ? "bg-amber-400"
                          : myCourier.isOnline
                            ? "bg-emerald-400 animate-pulse"
                            : "bg-zinc-400"
                      }`}
                    />
                    {myCourier.busyTrackingId
                      ? `On Delivery (${myCourier.busyTrackingId})`
                      : myCourier.isOnline
                        ? "Online & Free"
                        : "Offline"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleCourierOnline(myCourier.id, !myCourier.isOnline)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                    myCourier.isOnline
                      ? "bg-white text-[#C8102E] hover:bg-red-50"
                      : "bg-emerald-500 text-white hover:bg-emerald-400"
                  }`}
                >
                  <Power className="size-3.5" />
                  {myCourier.isOnline ? "Go Offline" : "Go Online"}
                </button>
              </div>
            )}
          </div>

          {/* Courier KPI Strip */}
          {myCourier && (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-red-100">
                  <Wallet className="size-3.5" /> Total Earnings
                </p>
                <p className="mt-1 text-2xl font-extrabold text-white">
                  GHS {myCourier.earningsGhs.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-red-100">
                  <Package className="size-3.5" /> Completed Trips
                </p>
                <p className="mt-1 text-2xl font-extrabold text-white">{myCourier.completedDeliveries}</p>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-red-100">
                  <Star className="size-3.5" /> Rider Rating
                </p>
                <p className="mt-1 text-2xl font-extrabold text-white">★ {myCourier.rating.toFixed(1)}</p>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-red-100">
                  <ShieldCheck className="size-3.5" /> Vehicle &amp; Plate
                </p>
                <p className="mt-1 truncate text-base font-extrabold text-white">
                  {VEHICLE_PRICING[myCourier.vehicleType].shortLabel} · {myCourier.vehiclePlate}
                </p>
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTab("workspace")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer ${
                  tab === "workspace"
                    ? "bg-white text-[#C8102E] shadow-sm"
                    : "bg-black/20 text-white hover:bg-black/30"
                }`}
              >
                <Bike className="size-4" /> My Deliveries ({myJobs.length})
              </button>

              <button
                type="button"
                onClick={() => setTab("apply")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer ${
                  tab === "apply"
                    ? "bg-white text-[#C8102E] shadow-sm"
                    : "bg-black/20 text-white hover:bg-black/30"
                }`}
              >
                <Award className="size-4" /> Apply to Deliver
              </button>

              <button
                type="button"
                onClick={() => setTab("profile")}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer ${
                  tab === "profile"
                    ? "bg-white text-[#C8102E] shadow-sm"
                    : "bg-black/20 text-white hover:bg-black/30"
                }`}
              >
                <User className="size-4" /> Account &amp; Profile
              </button>
            </div>

            {/* Quick Rider Preview Selector in Demo Mode */}
            {couriers.length > 1 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-red-100">Viewing Rider:</span>
                <select
                  value={myCourier?.id ?? ""}
                  onChange={(e) => setActiveCourierId(e.target.value)}
                  className="rounded-lg border border-white/30 bg-black/25 px-2.5 py-1.5 font-bold text-white outline-none"
                >
                  {couriers.map((c) => (
                    <option key={c.id} value={c.id} className="text-zinc-900">
                      {c.fullName} ({c.vehicleType} · {c.approvalStatus})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {tab === "workspace" && (
          <CourierJobsPanel
            courier={myCourier}
            jobs={myJobs}
            onAdvance={(trackingId, nextStatus, podUrl) =>
              scanStatus(trackingId, nextStatus, {
                actor: "driver",
                driverId: myCourier?.code,
                driverName: myCourier?.fullName,
                podUrl,
              })
            }
            onGoApply={() => setTab("apply")}
          />
        )}

        {tab === "apply" && (
          <CourierApplicationPanel
            defaultName={user?.displayName || ""}
            defaultEmail={user?.email || ""}
            onSubmit={async (data) => {
              const created = await applyAsCourier(data);
              setActiveCourierId(created.id);
              setTab("workspace");
            }}
          />
        )}

        {tab === "profile" && (
          <AccountProfilePanel
            user={user}
            isDemoMode={isDemoMode}
            shipments={shipments}
            signIn={signIn}
            signUp={signUp}
            switchDemoRole={switchDemoRole}
            signOut={signOut}
          />
        )}
      </div>
    </AppShell>
  );
}

// =============================================================================
// TAB 1: COURIER ACTIVE JOBS
// =============================================================================
function CourierJobsPanel({
  courier,
  jobs,
  onAdvance,
  onGoApply,
}: {
  courier: ReturnType<typeof useLogistics>["couriers"][number] | null;
  jobs: ReturnType<typeof useLogistics>["shipments"];
  onAdvance: (trackingId: string, nextStatus: ShipmentStatus, podUrl?: string) => void;
  onGoApply: () => void;
}) {
  const [podUrls, setPodUrls] = useState<Record<string, string>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const handlePod = async (trackingId: string, file?: File) => {
    if (!file) return;
    setUploadingId(trackingId);
    try {
      const { base64Data, contentType } = await compressUpload(file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folder: "pod", fileName: `${trackingId}-pod.jpg`, contentType, base64Data }),
      });
      const json = (await res.json()) as { ok: boolean; url?: string };
      if (json.ok && json.url) setPodUrls((p) => ({ ...p, [trackingId]: json.url! }));
    } finally {
      setUploadingId(null);
    }
  };

  if (courier?.approvalStatus === "pending") {
    return (
      <div className="coeur-surface-red p-8 text-center">
        <Clock className="mx-auto size-10 text-[#C8102E]" />
        <h2 className="mt-3 text-lg font-extrabold text-zinc-900">
          Application Pending Review ({courier.fullName})
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-600">
          Your {VEHICLE_PRICING[courier.vehicleType].shortLabel} ({courier.vehiclePlate}) application is waiting for
          approval. Once approved, you can toggle Online and start receiving live deliveries.
        </p>
        <Link to="/ops" className="coeur-btn-red mt-5 text-xs">
          Approve in Staff &amp; Hubs →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-900">Assigned Deliveries</h2>
          <p className="text-xs text-zinc-500">
            Book a parcel on Customer Home and select {courier?.fullName || "this rider"} to see jobs land here live.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/" className="coeur-btn-red text-xs">
            Book &amp; Test Live Route
          </Link>
          <button type="button" onClick={onGoApply} className="coeur-btn-outline text-xs">
            + Register Another Rider
          </button>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div className="coeur-surface p-10 text-center">
          <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
          <h3 className="mt-3 text-base font-bold text-zinc-900">You&apos;re free and ready for dispatch</h3>
          <p className="mt-1 text-xs text-zinc-500">
            While your status is <strong>Online &amp; Free</strong>, customers booking a route on the map can select you
            directly.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((s) => {
            const next = COURIER_NEXT_STEP[s.status];
            const pod = podUrls[s.trackingId];
            return (
              <div key={s.trackingId} className="coeur-surface-red p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-extrabold text-zinc-900">{s.trackingId}</span>
                      <StatusBadge status={s.status} />
                      {s.quotedPriceGhs && (
                        <span className="rounded-full bg-[#C8102E] px-2.5 py-0.5 text-xs font-extrabold text-white">
                          Earn GHS {s.quotedPriceGhs}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-zinc-900">{s.packageInfo.description}</p>
                    <p className="flex items-center gap-1.5 text-xs text-zinc-600">
                      <MapPin className="size-3.5 text-[#C8102E]" />
                      <strong>Pickup:</strong> {s.sender.pickupAddress} → <strong>Drop-off:</strong>{" "}
                      {s.activeDestination.address}, {s.activeDestination.city}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Receiver: {s.receiver.name} ({s.receiver.phone})
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    {next && !isTerminalStatus(s.status) && (
                      <button
                        type="button"
                        onClick={() => onAdvance(s.trackingId, next.to, pod)}
                        className="coeur-btn-red text-xs"
                      >
                        {next.label} →
                      </button>
                    )}

                    {next?.to === "DELIVERED" && (
                      <label className="coeur-btn-outline py-1.5 text-xs cursor-pointer">
                        <Camera className="size-3.5 text-[#C8102E]" />
                        {uploadingId === s.trackingId
                          ? "Uploading…"
                          : pod
                            ? "Photo proof attached ✓"
                            : "Attach proof photo"}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => void handlePod(s.trackingId, e.target.files?.[0])}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// TAB 2: APPLY TO DELIVER FORM (100X version of Luchk's Courier Application)
// =============================================================================
function CourierApplicationPanel({
  defaultName,
  defaultEmail,
  onSubmit,
}: {
  defaultName: string;
  defaultEmail: string;
  onSubmit: (input: {
    fullName: string;
    phone: string;
    email: string;
    vehicleType: CourierVehicleType;
    vehiclePlate: string;
    zoneId: string;
    experience: string;
    licensePhotoUrl?: string | undefined;
  }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(defaultName);
  const [phone, setPhone] = useState("024");
  const [email, setEmail] = useState(defaultEmail || "rider@coeur.logistics");
  const [vehicleType, setVehicleType] = useState<CourierVehicleType>("motorcycle");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0]!.id);
  const [experience, setExperience] = useState("1–3 years");
  const [licensePhotoUrl, setLicensePhotoUrl] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleLicenseUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const { base64Data, contentType } = await compressUpload(file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folder: "couriers", fileName: file.name, contentType, base64Data }),
      });
      const json = (await res.json()) as { ok: boolean; url?: string };
      if (json.ok && json.url) setLicensePhotoUrl(json.url);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await onSubmit({
            fullName,
            phone,
            email,
            vehicleType,
            vehiclePlate,
            zoneId,
            experience,
            licensePhotoUrl,
          });
        } finally {
          setSaving(false);
        }
      }}
      className="coeur-surface mx-auto max-w-2xl overflow-hidden border-2 border-[#C8102E]/25"
    >
      <div className="border-b border-red-100 bg-red-50/60 px-6 py-4">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8102E]">Courier Application</p>
        <h2 className="mt-0.5 text-lg font-extrabold text-zinc-900">Apply to Deliver with Coeur</h2>
        <p className="mt-0.5 text-xs text-zinc-600">
          Tell us about yourself and your vehicle. Once approved by Staff &amp; Hubs, you can go online and earn per km.
        </p>
      </div>

      <div className="space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-zinc-700">
            Full Legal Name
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Name on your driving license"
              className="coeur-input mt-1"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Phone Number
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 024 123 4567"
              className="coeur-input mt-1 font-mono"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-700 sm:col-span-2">
            Email Address
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="coeur-input mt-1"
            />
          </label>
        </div>

        {/* Visual Vehicle Type Picker */}
        <div>
          <p className="text-xs font-semibold text-zinc-700">Vehicle Type</p>
          <div className="mt-2 grid grid-cols-3 gap-3">
            {(["motorcycle", "car", "van"] as CourierVehicleType[]).map((v) => {
              const Icon = v === "motorcycle" ? Bike : v === "van" ? Truck : Car;
              const active = vehicleType === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVehicleType(v)}
                  className={`flex flex-col items-center rounded-xl border-2 p-3.5 text-center transition cursor-pointer ${
                    active
                      ? "border-[#C8102E] bg-red-50 text-[#C8102E] shadow-sm"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-red-200"
                  }`}
                >
                  <Icon className="size-6" />
                  <span className="mt-1.5 text-xs font-extrabold">{VEHICLE_PRICING[v].shortLabel}</span>
                  <span className="text-[10px] font-mono opacity-80">
                    GHS {VEHICLE_PRICING[v].perKmGhs.toFixed(2)}/km
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-xs font-semibold text-zinc-700">
            Vehicle Registration
            <input
              required
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value)}
              placeholder="e.g. GR 1234-24"
              className="coeur-input mt-1 font-mono uppercase"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Base Area
            <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="coeur-input mt-1 text-xs">
              {DELIVERY_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label} ({z.city})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Delivery Experience
            <select value={experience} onChange={(e) => setExperience(e.target.value)} className="coeur-input mt-1 text-xs">
              <option value="Under 1 year">Under 1 year</option>
              <option value="1–3 years">1–3 years</option>
              <option value="3+ years">3+ years</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
          <label className="coeur-btn-outline text-xs cursor-pointer">
            <Camera className="size-4 text-[#C8102E]" />
            {uploading
              ? "Uploading ID…"
              : licensePhotoUrl
                ? "License / Ghana Card uploaded ✓"
                : "Upload Driver License (optional)"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleLicenseUpload(e.target.files?.[0])} />
          </label>

          <button type="submit" disabled={saving || uploading} className="coeur-btn-red px-6">
            {saving ? "Submitting…" : "Submit Courier Application"}
          </button>
        </div>
      </div>
    </form>
  );
}

// =============================================================================
// TAB 3: USER ACCOUNT & PROFILE (Firebase Auth + Instant Demo Role Switcher)
// =============================================================================
function AccountProfilePanel({
  user,
  isDemoMode,
  shipments,
  signIn,
  signUp,
  switchDemoRole,
  signOut,
}: {
  user: ReturnType<typeof useAuth>["user"];
  isDemoMode: boolean;
  shipments: ReturnType<typeof useLogistics>["shipments"];
  signIn: ReturnType<typeof useAuth>["signIn"];
  signUp: ReturnType<typeof useAuth>["signUp"];
  switchDemoRole: ReturnType<typeof useAuth>["switchDemoRole"];
  signOut: ReturnType<typeof useAuth>["signOut"];
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<UserRole>("driver");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const myOrders = useMemo(
    () => (user ? shipments.filter((s) => s.createdByUid === user.id) : []),
    [shipments, user],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Current User Profile Card */}
      <div className="coeur-surface-red p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8102E]">Your Profile</p>
            <h2 className="mt-1 text-xl font-extrabold text-zinc-900">
              {user ? user.displayName : "Not Signed In"}
            </h2>
            <p className="text-xs text-zinc-600">{user ? user.email : "Sign in or create a Coeur account"}</p>
          </div>
          {user && (
            <span className="rounded-full bg-[#C8102E] px-3 py-1 text-xs font-bold uppercase text-white">
              {user.role.replace("_", " ")}
            </span>
          )}
        </div>

        {isDemoMode && user && (
          <div className="mt-5 rounded-xl border border-red-200 bg-white p-4">
            <p className="text-xs font-bold text-zinc-900">Quick Demo Role Switcher</p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Firebase keys aren&apos;t set yet, so you can test every user role instantly.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["customer", "driver", "warehouse_manager", "admin"] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => switchDemoRole(r)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition cursor-pointer ${
                    user.role === r
                      ? "bg-[#C8102E] text-white"
                      : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-red-300"
                  }`}
                >
                  {r.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 border-t border-red-100 pt-4">
          <p className="text-xs font-bold text-zinc-700">Your Booked Parcels ({myOrders.length})</p>
          {myOrders.length === 0 ? (
            <p className="mt-1 text-xs text-zinc-500">Parcels you book while signed in appear here.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {myOrders.slice(0, 4).map((o) => (
                <li key={o.trackingId} className="flex items-center justify-between rounded-lg bg-white p-2.5 text-xs border border-zinc-200">
                  <span className="font-mono font-bold text-zinc-900">{o.trackingId}</span>
                  <span className="truncate px-2 text-zinc-600">{o.packageInfo.description}</span>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {user && (
          <button
            type="button"
            onClick={() => void signOut()}
            className="coeur-btn-outline mt-5 text-xs"
          >
            <LogOut className="size-3.5" /> Sign Out
          </button>
        )}
      </div>

      {/* Firebase Email / Password Auth Form */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const res =
            mode === "signin"
              ? await signIn(email, password)
              : await signUp({ email, password, displayName, role });
          setBusy(false);
          if (res.error) setError(res.error);
          else {
            setEmail("");
            setPassword("");
            setDisplayName("");
          }
        }}
        className="coeur-surface p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-zinc-900">
            <LogIn className="size-4 text-[#C8102E]" />
            {mode === "signin" ? "Sign In to Coeur" : "Create Account"}
          </h3>
          <button
            type="button"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="text-xs font-bold text-[#C8102E] hover:underline cursor-pointer"
          >
            {mode === "signin" ? "Need an account?" : "Already have one?"}
          </button>
        </div>

        {mode === "signup" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-zinc-700">
              Full Name
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Eric Mensah"
                className="coeur-input mt-1 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold text-zinc-700">
              Account Role
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="coeur-input mt-1 text-xs"
              >
                <option value="customer">Customer</option>
                <option value="driver">Courier / Rider</option>
                <option value="warehouse_manager">Hub Manager</option>
              </select>
            </label>
          </div>
        )}

        <label className="block text-xs font-semibold text-zinc-700">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@coeur.logistics"
            className="coeur-input mt-1 text-xs"
          />
        </label>

        <label className="block text-xs font-semibold text-zinc-700">
          Password
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="coeur-input mt-1 text-xs"
          />
        </label>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-[#C8102E]">{error}</p>}

        <button type="submit" disabled={busy} className="coeur-btn-red w-full text-xs">
          {busy ? "Please wait…" : mode === "signin" ? "Sign In" : "Create Coeur Account"}
        </button>
      </form>
    </div>
  );
}
