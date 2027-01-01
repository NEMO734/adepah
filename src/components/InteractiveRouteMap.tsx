import { Bike, Building2, Car, LocateFixed, Minus, Plus, Truck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { Coordinates, CourierProfile, Warehouse } from "@/lib/logistics";
import type { RouteGeometryResult } from "@/lib/pricing";

const TILE_SIZE = 256;

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clamped = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const y = (0.5 - Math.log((1 + clamped) / (1 - clamped)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLng(x: number, y: number, zoom: number): Coordinates {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {
    lat: Math.round(lat * 100000) / 100000,
    lng: Math.round(lng * 100000) / 100000,
  };
}

function fitBoundsZoom(points: Coordinates[], width: number, height: number): { center: Coordinates; zoom: number } {
  const valid = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (valid.length === 0) return { center: { lat: 5.6148, lng: -0.175 }, zoom: 12 };

  let minLat = valid[0]!.lat;
  let maxLat = valid[0]!.lat;
  let minLng = valid[0]!.lng;
  let maxLng = valid[0]!.lng;
  for (const p of valid) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const center = { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 };
  const padW = Math.max(220, width - 110);
  const padH = Math.max(150, height - 100);

  for (let z = 14; z >= 7; z--) {
    const tl = latLngToWorld(maxLat, minLng, z);
    const br = latLngToWorld(minLat, maxLng, z);
    if (Math.abs(br.x - tl.x) <= padW && Math.abs(br.y - tl.y) <= padH) {
      return { center, zoom: z };
    }
  }
  return { center, zoom: 7 };
}

export type MapPinMode = "pickup" | "dropoff" | "view";

export function InteractiveRouteMap({
  pickup,
  dropoff,
  route,
  couriers = [],
  selectedCourierId,
  onSelectCourier,
  nearestHub,
  pinMode = "view",
  onPinModeChange,
  onPickCoordinate,
  priceBadgeText,
  heightClass = "h-[310px] sm:h-[360px]",
}: {
  pickup: Coordinates;
  dropoff: Coordinates;
  route: RouteGeometryResult;
  couriers?: CourierProfile[];
  selectedCourierId?: string | undefined;
  onSelectCourier?: (courierId: string) => void;
  nearestHub?: Warehouse | undefined;
  pinMode?: MapPinMode;
  onPinModeChange?: (mode: MapPinMode) => void;
  onPickCoordinate?: (mode: "pickup" | "dropoff", coords: Coordinates) => void;
  priceBadgeText?: string | undefined;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 760, height: 340 });

  const autoFit = useMemo(() => {
    const pts: Coordinates[] = [pickup, dropoff];
    if (nearestHub) pts.push({ lat: nearestHub.lat, lng: nearestHub.lng });
    return fitBoundsZoom(pts, size.width, size.height);
  }, [pickup.lat, pickup.lng, dropoff.lat, dropoff.lng, nearestHub?.lat, nearestHub?.lng, size.width, size.height]);

  const [zoom, setZoom] = useState(autoFit.zoom);
  const [center, setCenter] = useState<Coordinates>(autoFit.center);
  const [tileErrors, setTileErrors] = useState(0);

  // Refit whenever pickup/dropoff jumps cleanly
  useEffect(() => {
    setZoom(autoFit.zoom);
    setCenter(autoFit.center);
  }, [autoFit.zoom, autoFit.center.lat, autoFit.center.lng]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const centerWorld = useMemo(
    () => latLngToWorld(center.lat, center.lng, zoom),
    [center.lat, center.lng, zoom],
  );

  const project = (pt: Coordinates) => {
    const w = latLngToWorld(pt.lat, pt.lng, zoom);
    return {
      x: size.width / 2 + (w.x - centerWorld.x),
      y: size.height / 2 + (w.y - centerWorld.y),
    };
  };

  // Compute visible OSM / CartoDB Voyager tiles (zero npm map library bloat!)
  const tiles = useMemo(() => {
    const minWorldX = centerWorld.x - size.width / 2;
    const maxWorldX = centerWorld.x + size.width / 2;
    const minWorldY = centerWorld.y - size.height / 2;
    const maxWorldY = centerWorld.y + size.height / 2;

    const minTx = Math.floor(minWorldX / TILE_SIZE);
    const maxTx = Math.floor(maxWorldX / TILE_SIZE);
    const minTy = Math.floor(minWorldY / TILE_SIZE);
    const maxTy = Math.floor(maxWorldY / TILE_SIZE);
    const maxTileIdx = Math.pow(2, zoom);

    const list: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let tx = minTx; tx <= maxTx; tx++) {
      for (let ty = minTy; ty <= maxTy; ty++) {
        if (ty < 0 || ty >= maxTileIdx) continue;
        const wrappedX = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
        const sub = ["a", "b", "c"][Math.abs(wrappedX + ty) % 3];
        list.push({
          key: `${zoom}-${wrappedX}-${ty}`,
          url: `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager/${zoom}/${wrappedX}/${ty}@2x.png`,
          left: Math.round(tx * TILE_SIZE - minWorldX),
          top: Math.round(ty * TILE_SIZE - minWorldY),
        });
      }
    }
    return list;
  }, [centerWorld.x, centerWorld.y, size.width, size.height, zoom]);

  const routeSvgPath = useMemo(() => {
    if (route.coordinates.length < 2) return "";
    return route.coordinates
      .map((pt, i) => {
        const p = project(pt);
        return `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join(" ");
  }, [route.coordinates, centerWorld.x, centerWorld.y, size.width, size.height, zoom]);

  const pickupPx = project(pickup);
  const dropoffPx = project(dropoff);
  const hubPx = nearestHub ? project({ lat: nearestHub.lat, lng: nearestHub.lng }) : null;

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onPickCoordinate || pinMode === "view") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const worldX = centerWorld.x + (clickX - size.width / 2);
    const worldY = centerWorld.y + (clickY - size.height / 2);
    onPickCoordinate(pinMode, worldToLatLng(worldX, worldY, zoom));
  };

  return (
    <div className="overflow-hidden rounded-xl border-2 border-[#C8102E]/25 bg-zinc-100 shadow-sm">
      {/* Top Interactive Map Mode Bar */}
      {onPinModeChange && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-gradient-to-r from-[#C8102E] to-[#9b0b22] px-3.5 py-2 text-xs text-white">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold uppercase tracking-wider text-white/90 mr-1">Tap map to place:</span>
            <button
              type="button"
              onClick={() => onPinModeChange("pickup")}
              className={`rounded-md px-2.5 py-1 font-bold transition cursor-pointer ${
                pinMode === "pickup"
                  ? "bg-white text-[#C8102E] shadow-sm"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              ● Pickup Pin
            </button>
            <button
              type="button"
              onClick={() => onPinModeChange("dropoff")}
              className={`rounded-md px-2.5 py-1 font-bold transition cursor-pointer ${
                pinMode === "dropoff"
                  ? "bg-white text-[#C8102E] shadow-sm"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              ● Drop-off Pin
            </button>
          </div>
          <span className="font-mono text-[11px] font-semibold text-white/90">
            {route.source === "osrm" ? "Live Street Route" : "Instant Road Estimate"}
          </span>
        </div>
      )}

      {/* Slippy Street Map Viewport */}
      <div
        ref={containerRef}
        onClick={handleMapClick}
        className={`relative w-full select-none overflow-hidden bg-[#f2efe9] ${heightClass} ${
          pinMode !== "view" && onPickCoordinate ? "cursor-crosshair" : ""
        }`}
      >
        {/* Subtle fallback grid if offline */}
        {tileErrors > 3 && (
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(200,16,46,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(200,16,46,0.12) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
        )}

        {/* Real CartoDB / OpenStreetMap Street Tiles */}
        <div className="pointer-events-none absolute inset-0">
          {tiles.map((t) => (
            <img
              key={t.key}
              src={t.url}
              alt=""
              draggable={false}
              onError={() => setTileErrors((c) => c + 1)}
              style={{
                position: "absolute",
                left: t.left,
                top: t.top,
                width: TILE_SIZE,
                height: TILE_SIZE,
              }}
            />
          ))}
        </div>

        {/* Glowing Coeur Crimson Route SVG Overlay */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {routeSvgPath && (
            <>
              {/* Soft crimson halo */}
              <path
                d={routeSvgPath}
                fill="none"
                stroke="#C8102E"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.22"
              />
              {/* Crisp white outline */}
              <path
                d={routeSvgPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.92"
              />
              {/* Bold Coeur Crimson route path */}
              <path
                d={routeSvgPath}
                fill="none"
                stroke="#C8102E"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={route.source === "osrm" ? undefined : "8 6"}
              />
            </>
          )}
        </svg>

        {/* Nearest Warehouse Hub Pin */}
        {nearestHub && hubPx && (
          <div
            style={{ left: hubPx.x, top: hubPx.y }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10"
          >
            <div className="flex items-center gap-1 rounded-full border-2 border-white bg-zinc-900 px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
              <Building2 className="size-3 text-[#ff5c73]" />
              <span>{nearestHub.code}</span>
            </div>
          </div>
        )}

        {/* Live Online Approved Couriers */}
        {couriers.map((c) => {
          const p = project({ lat: c.lat, lng: c.lng });
          const selected = selectedCourierId === c.id;
          const Icon = c.vehicleType === "motorcycle" ? Bike : c.vehicleType === "van" ? Truck : Car;
          return (
            <button
              key={c.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectCourier?.(c.id);
              }}
              style={{ left: p.x, top: p.y }}
              title={`${c.fullName} (${c.vehicleType}) — ${c.vehiclePlate}`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-1 rounded-full border-2 px-2 py-1 text-[10px] font-bold shadow-lg transition cursor-pointer ${
                selected
                  ? "scale-110 border-white bg-[#C8102E] text-white ring-4 ring-[#C8102E]/35"
                  : "border-[#C8102E] bg-white text-zinc-900 hover:scale-105"
              }`}
            >
              <span className="size-1.5 rounded-full bg-emerald-400" />
              <Icon className="size-3.5" />
              <span className="hidden sm:inline">{c.fullName.split(" ")[0]}</span>
            </button>
          );
        })}

        {/* Pickup Pin (Dark Charcoal + Crimson Ring) */}
        <div
          style={{ left: pickupPx.x, top: pickupPx.y }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-20 flex flex-col items-center"
        >
          <span className="mb-1 rounded-md bg-zinc-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
            Pickup
          </span>
          <span className="flex size-6 items-center justify-center rounded-full border-2 border-white bg-zinc-900 shadow-lg">
            <span className="size-2 rounded-full bg-white" />
          </span>
        </div>

        {/* Drop-off Pin (Bold Coeur Crimson Pulse) */}
        <div
          style={{ left: dropoffPx.x, top: dropoffPx.y }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-20 flex flex-col items-center"
        >
          <span className="mb-1 rounded-md bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
            Drop-off
          </span>
          <span className="relative flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#C8102E] shadow-lg">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#C8102E] opacity-35" />
            <span className="size-2.5 rounded-full bg-white" />
          </span>
        </div>

        {/* Floating Live Distance / ETA / Price Badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-30 flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-red-200 bg-white/95 px-3 py-1.5 text-xs font-extrabold text-zinc-900 shadow-lg backdrop-blur-sm">
            <span className="text-[#C8102E]">{route.distanceKm} km</span>
            <span className="mx-1.5 text-zinc-300">•</span>
            <span>~{route.durationMin} min</span>
            {priceBadgeText && (
              <>
                <span className="mx-1.5 text-zinc-300">•</span>
                <span className="text-[#C8102E]">{priceBadgeText}</span>
              </>
            )}
          </div>
        </div>

        {/* Zoom + Recenter Controls */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 right-3 z-30 flex flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-md"
        >
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(16, z + 1))}
            className="p-2 text-zinc-700 hover:bg-red-50 hover:text-[#C8102E] cursor-pointer"
          >
            <Plus className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(7, z - 1))}
            className="border-t border-zinc-200 p-2 text-zinc-700 hover:bg-red-50 hover:text-[#C8102E] cursor-pointer"
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Fit route"
            onClick={() => {
              setZoom(autoFit.zoom);
              setCenter(autoFit.center);
            }}
            className="border-t border-zinc-200 p-2 text-zinc-700 hover:bg-red-50 hover:text-[#C8102E] cursor-pointer"
          >
            <LocateFixed className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
