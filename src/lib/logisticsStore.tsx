import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import {
  deleteWarehouse as dbDeleteWarehouse,
  listCouriers as dbListCouriers,
  listShipments as dbListShipments,
  listWarehouses as dbListWarehouses,
  persistShipment,
  saveCourier as dbSaveCourier,
  saveWarehouse as dbSaveWarehouse,
  seedDummyWarehouses as dbSeedDummyWarehouses,
  subscribeCouriers,
  subscribeShipments,
  subscribeWarehouses,
} from "@/integrations/firebase/db";
import { useAuth } from "@/lib/auth";
import {
  DEFAULT_DEMO_COURIERS,
  DEFAULT_DUMMY_WAREHOUSES,
  DELIVERY_ZONES,
  STATUS_META,
  assignNearestWarehouse,
  canInstantCancel,
  canRequestReroute,
  createCustodyEvent,
  createSampleShipments,
  generateTrackingId,
  requiresRtoCancel,
  resolveDestination,
  selectRtoReturnHub,
  type CourierApprovalStatus,
  type CourierProfile,
  type CourierVehicleType,
  type CustodyActor,
  type Shipment,
  type ShipmentStatus,
  type Warehouse,
} from "@/lib/logistics";

export type CreateShipmentInput = {
  senderName: string;
  senderPhone: string;
  pickupAddress: string;
  pickupZoneId?: string | undefined;
  pickupLat?: number | undefined;
  pickupLng?: number | undefined;
  receiverName: string;
  receiverPhone: string;
  zoneId: string;
  dropOffAddress: string;
  city: string;
  customDropLat?: number | undefined;
  customDropLng?: number | undefined;
  description: string;
  weightKg: number;
  category: string;
  priority: "standard" | "express";
  packagePhotoUrl?: string | undefined;
  routeDistanceKm?: number | undefined;
  estimatedDurationMin?: number | undefined;
  quotedPriceGhs?: number | undefined;
  vehicleType?: CourierVehicleType | undefined;
  selectedCourierId?: string | undefined;
};

export type ApplyCourierInput = {
  fullName: string;
  phone: string;
  email: string;
  vehicleType: CourierVehicleType;
  vehiclePlate: string;
  zoneId: string;
  experience: string;
  licensePhotoUrl?: string | undefined;
};

type LogisticsStoreValue = {
  hydrated: boolean;
  warehouses: Warehouse[];
  shipments: Shipment[];
  couriers: CourierProfile[];
  availableCouriers: CourierProfile[];
  createShipment: (input: CreateShipmentInput) => Shipment;
  scanStatus: (
    trackingId: string,
    nextStatus: ShipmentStatus,
    options: {
      actor: CustodyActor;
      driverId?: string | undefined;
      driverName?: string | undefined;
      warehouseId?: string | undefined;
      notes?: string | undefined;
      podUrl?: string | undefined;
    },
  ) => void;
  assignDriver: (trackingId: string, driverId: string, driverName: string) => void;
  reassignWarehouse: (trackingId: string, warehouseId: string) => void;
  requestReroute: (
    trackingId: string,
    input: {
      zoneId: string;
      address: string;
      city: string;
      reason: string;
      actor: "customer" | "admin" | "driver";
    },
  ) => { ok: boolean; message: string };
  resolveReroute: (
    trackingId: string,
    input: { driverId: string; driverName: string; dropAtNearestHub: boolean },
  ) => void;
  cancelOrTriggerRto: (
    trackingId: string,
    input: { reason: string; actor: "customer" | "admin" },
  ) => { ok: boolean; mode: "cancelled" | "rto" | "blocked"; message: string };
  completeRtoReturn: (
    trackingId: string,
    input: { driverId: string; driverName: string; notes?: string | undefined },
  ) => void;
  saveWarehouse: (wh: Warehouse) => Promise<void>;
  removeWarehouse: (id: string) => Promise<void>;
  resetDummyWarehouses: () => Promise<void>;
  seedDemoShipments: () => Promise<void>;
  applyAsCourier: (input: ApplyCourierInput) => Promise<CourierProfile>;
  setCourierApproval: (courierId: string, status: CourierApprovalStatus) => Promise<void>;
  toggleCourierOnline: (courierId: string, isOnline: boolean) => Promise<void>;
};

const LogisticsContext = createContext<LogisticsStoreValue | null>(null);

export function LogisticsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [hydrated, setHydrated] = useState(false);
  const [warehouses, setWarehouses] = useState<Warehouse[]>(DEFAULT_DUMMY_WAREHOUSES);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [couriers, setCouriers] = useState<CourierProfile[]>(DEFAULT_DEMO_COURIERS);

  useEffect(() => {
    let active = true;
    (async () => {
      const [whs, cours] = await Promise.all([dbListWarehouses(), dbListCouriers()]);
      const ships = await dbListShipments(whs);
      if (!active) return;
      setWarehouses(whs);
      setCouriers(cours);
      setShipments(ships);
      setHydrated(true);
    })();

    const unsubWh = subscribeWarehouses((next) => active && setWarehouses(next));
    const unsubShip = subscribeShipments((next) => active && setShipments(next));
    const unsubCour = subscribeCouriers((next) => active && setCouriers(next));

    const onStorage = (e: StorageEvent) => {
      if (e.key === "coeur.warehouses.v1") dbListWarehouses().then((w) => active && setWarehouses(w));
      if (e.key === "coeur.couriers.v1") dbListCouriers().then((c) => active && setCouriers(c));
      if (e.key === "coeur.shipments.v1") {
        dbListWarehouses().then((w) => dbListShipments(w).then((s) => active && setShipments(s)));
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      active = false;
      unsubWh?.();
      unsubShip?.();
      unsubCour?.();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const availableCouriers = useMemo(
    () => couriers.filter((c) => c.approvalStatus === "approved" && c.isOnline && !c.busyTrackingId),
    [couriers],
  );

  const saveWarehouse = useCallback(async (wh: Warehouse) => {
    const next = await dbSaveWarehouse(wh);
    setWarehouses(next);
  }, []);

  const removeWarehouse = useCallback(async (id: string) => {
    const next = await dbDeleteWarehouse(id);
    setWarehouses(next);
  }, []);

  const resetDummyWarehouses = useCallback(async () => {
    const next = await dbSeedDummyWarehouses();
    setWarehouses(next);
  }, []);

  const applyAsCourier = useCallback(
    async (input: ApplyCourierInput): Promise<CourierProfile> => {
      const now = Date.now();
      const zone = DELIVERY_ZONES.find((z) => z.id === input.zoneId) ?? DELIVERY_ZONES[0]!;
      const code = Math.random().toString(16).slice(2, 10).toUpperCase();
      const profile: CourierProfile = {
        id: `cour-${code.toLowerCase()}`,
        uid: user?.id,
        code,
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        vehicleType: input.vehicleType,
        vehiclePlate: input.vehiclePlate.trim().toUpperCase(),
        city: zone.city,
        zoneId: zone.id,
        lat: zone.lat + (Math.random() - 0.5) * 0.012,
        lng: zone.lng + (Math.random() - 0.5) * 0.012,
        experience: input.experience,
        approvalStatus: "pending",
        isOnline: false,
        rating: 5.0,
        completedDeliveries: 0,
        earningsGhs: 0,
        licensePhotoUrl: input.licensePhotoUrl,
        createdAt: now,
        updatedAt: now,
      };
      const next = await dbSaveCourier(profile);
      setCouriers(next);
      return profile;
    },
    [user?.id],
  );

  const setCourierApproval = useCallback(
    async (courierId: string, status: CourierApprovalStatus) => {
      const target = couriers.find((c) => c.id === courierId);
      if (!target) return;
      const updated: CourierProfile = {
        ...target,
        approvalStatus: status,
        isOnline: status === "approved" ? true : false,
        updatedAt: Date.now(),
      };
      const next = await dbSaveCourier(updated);
      setCouriers(next);
    },
    [couriers],
  );

  const toggleCourierOnline = useCallback(
    async (courierId: string, isOnline: boolean) => {
      const target = couriers.find((c) => c.id === courierId);
      if (!target || target.approvalStatus !== "approved") return;
      const updated: CourierProfile = {
        ...target,
        isOnline,
        updatedAt: Date.now(),
      };
      const next = await dbSaveCourier(updated);
      setCouriers(next);
    },
    [couriers],
  );

  const releaseCourier = useCallback(
    (trackingId: string, creditGhs?: number) => {
      const target = couriers.find((c) => c.busyTrackingId === trackingId);
      if (!target) return;
      const updated: CourierProfile = {
        ...target,
        busyTrackingId: undefined,
        completedDeliveries: creditGhs ? target.completedDeliveries + 1 : target.completedDeliveries,
        earningsGhs: creditGhs ? target.earningsGhs + creditGhs : target.earningsGhs,
        updatedAt: Date.now(),
      };
      void dbSaveCourier(updated).then(setCouriers);
    },
    [couriers],
  );

  const seedDemoShipments = useCallback(async () => {
    const samples = createSampleShipments(warehouses);
    for (const s of samples) {
      await persistShipment(s, s.events[s.events.length - 1]);
    }
    setShipments((prev) => {
      const ids = new Set(samples.map((s) => s.trackingId));
      return [...samples, ...prev.filter((p) => !ids.has(p.trackingId))];
    });
  }, [warehouses]);

  const createShipment: LogisticsStoreValue["createShipment"] = useCallback(
    (input) => {
      const now = Date.now();
      const trackingId = generateTrackingId();
      const dest = resolveDestination({
        zoneId: input.zoneId,
        address: input.dropOffAddress,
        city: input.city,
        customLat: input.customDropLat,
        customLng: input.customDropLng,
      });
      const assigned = assignNearestWarehouse(dest, warehouses) ?? {
        warehouse: warehouses[0] ?? DEFAULT_DUMMY_WAREHOUSES[0]!,
        distanceKm: 0,
      };
      const chosenCourier = input.selectedCourierId
        ? couriers.find((c) => c.id === input.selectedCourierId)
        : undefined;

      const priceNote = input.quotedPriceGhs ? ` Quoted: GHS ${input.quotedPriceGhs}.` : "";
      const courierNote = chosenCourier
        ? ` Assigned online courier ${chosenCourier.fullName} (${chosenCourier.code}, ${chosenCourier.vehiclePlate}).`
        : "";

      const initialStatus: ShipmentStatus = chosenCourier ? "IN_TRANSIT" : "AT_WAREHOUSE";

      const initEvent = createCustodyEvent({
        trackingId,
        status: initialStatus,
        warehouseId: assigned.warehouse.id,
        warehouseName: assigned.warehouse.name,
        driverId: chosenCourier?.code,
        driverName: chosenCourier?.fullName,
        lat: input.pickupLat ?? assigned.warehouse.lat,
        lng: input.pickupLng ?? assigned.warehouse.lng,
        actor: "system",
        timestamp: now,
        notes: `Shipment booked by ${input.senderName}. Nearest hub: ${assigned.warehouse.name} (${assigned.distanceKm} km).${courierNote}${priceNote}`,
      });

      const shipment: Shipment = {
        trackingId,
        status: initialStatus,
        priority: input.priority,
        sender: {
          name: input.senderName.trim(),
          phone: input.senderPhone.trim(),
          pickupAddress: input.pickupAddress.trim(),
          pickupZoneId: input.pickupZoneId,
          pickupLat: input.pickupLat,
          pickupLng: input.pickupLng,
        },
        receiver: {
          name: input.receiverName.trim(),
          phone: input.receiverPhone.trim(),
        },
        packageInfo: {
          description: input.description.trim(),
          weightKg: Math.max(0.1, Number(input.weightKg) || 1),
          category: input.category,
          photoUrl: input.packagePhotoUrl,
        },
        originWarehouseId: assigned.warehouse.id,
        originWarehouseCode: assigned.warehouse.code,
        originWarehouseName: assigned.warehouse.name,
        dispatchDistanceKm: assigned.distanceKm,
        routeDistanceKm: input.routeDistanceKm,
        estimatedDurationMin: input.estimatedDurationMin,
        quotedPriceGhs: input.quotedPriceGhs,
        vehicleType: chosenCourier?.vehicleType ?? input.vehicleType,
        originalDestination: dest,
        activeDestination: dest,
        driverId: chosenCourier?.code,
        driverName: chosenCourier?.fullName,
        driverVehiclePlate: chosenCourier?.vehiclePlate,
        createdByUid: user?.id,
        createdAt: now,
        updatedAt: now,
        events: [initEvent],
      };

      setShipments((prev) => [shipment, ...prev]);
      void persistShipment(shipment, initEvent);
      void saveWarehouse({
        ...assigned.warehouse,
        activePackages: assigned.warehouse.activePackages + 1,
      });

      if (chosenCourier) {
        void dbSaveCourier({
          ...chosenCourier,
          busyTrackingId: trackingId,
          updatedAt: now,
        }).then(setCouriers);
      }

      return shipment;
    },
    [warehouses, couriers, user?.id, saveWarehouse],
  );

  const scanStatus: LogisticsStoreValue["scanStatus"] = useCallback(
    (trackingId, nextStatus, options) => {
      const now = Date.now();
      let deliveredPrice = 0;
      setShipments((prev) =>
        prev.map((s) => {
          if (s.trackingId !== trackingId) return s;
          if (nextStatus === "DELIVERED") {
            deliveredPrice = s.quotedPriceGhs ?? 25;
          }
          const hub = warehouses.find((w) => w.id === (options.warehouseId || s.originWarehouseId));
          const ev = createCustodyEvent({
            trackingId,
            status: nextStatus,
            warehouseId: hub?.id ?? s.originWarehouseId,
            warehouseName: hub?.name ?? s.originWarehouseName,
            driverId: options.driverId ?? s.driverId,
            driverName: options.driverName ?? s.driverName,
            lat: nextStatus === "DELIVERED" ? s.activeDestination.lat : hub?.lat,
            lng: nextStatus === "DELIVERED" ? s.activeDestination.lng : hub?.lng,
            actor: options.actor,
            timestamp: now,
            notes:
              options.notes?.trim() ||
              `${STATUS_META[nextStatus].label} — updated by ${options.driverName || options.actor}${options.podUrl ? " with delivery photo proof." : "."}`,
          });

          const updated: Shipment = {
            ...s,
            status: nextStatus,
            driverId: options.driverId ?? s.driverId,
            driverName: options.driverName ?? s.driverName,
            proofOfDeliveryUrl: options.podUrl ?? s.proofOfDeliveryUrl,
            proofOfDeliveryAt: options.podUrl ? now : s.proofOfDeliveryAt,
            updatedAt: now,
            events: [...s.events, ev],
          };
          void persistShipment(updated, ev);
          return updated;
        }),
      );
      if (nextStatus === "DELIVERED") {
        releaseCourier(trackingId, deliveredPrice);
      }
    },
    [warehouses, releaseCourier],
  );

  const assignDriver: LogisticsStoreValue["assignDriver"] = useCallback((trackingId, driverId, driverName) => {
    const now = Date.now();
    setShipments((prev) =>
      prev.map((s) => {
        if (s.trackingId !== trackingId) return s;
        const ev = createCustodyEvent({
          trackingId,
          status: s.status,
          warehouseId: s.originWarehouseId,
          warehouseName: s.originWarehouseName,
          driverId,
          driverName,
          actor: "admin",
          timestamp: now,
          notes: `Dispatcher assigned custody to driver ${driverName} (${driverId}).`,
        });
        const updated: Shipment = {
          ...s,
          driverId,
          driverName,
          updatedAt: now,
          events: [...s.events, ev],
        };
        void persistShipment(updated, ev);
        return updated;
      }),
    );
  }, []);

  const reassignWarehouse: LogisticsStoreValue["reassignWarehouse"] = useCallback(
    (trackingId, warehouseId) => {
      const hub = warehouses.find((w) => w.id === warehouseId);
      if (!hub) return;
      const now = Date.now();
      setShipments((prev) =>
        prev.map((s) => {
          if (s.trackingId !== trackingId) return s;
          const ev = createCustodyEvent({
            trackingId,
            status: s.status,
            warehouseId: hub.id,
            warehouseName: hub.name,
            lat: hub.lat,
            lng: hub.lng,
            actor: "admin",
            timestamp: now,
            notes: `Ops reassigned owning warehouse from ${s.originWarehouseCode} to ${hub.name} (${hub.code}).`,
          });
          const updated: Shipment = {
            ...s,
            originWarehouseId: hub.id,
            originWarehouseCode: hub.code,
            originWarehouseName: hub.name,
            updatedAt: now,
            events: [...s.events, ev],
          };
          void persistShipment(updated, ev);
          return updated;
        }),
      );
    },
    [warehouses],
  );

  const requestReroute: LogisticsStoreValue["requestReroute"] = useCallback(
    (trackingId, { zoneId, address, city, reason, actor }) => {
      const target = shipments.find((s) => s.trackingId === trackingId);
      if (!target) return { ok: false, message: "Shipment not found." };
      if (!canRequestReroute(target.status)) {
        return { ok: false, message: `Cannot reroute a shipment in ${STATUS_META[target.status].label} state.` };
      }

      const newDest = resolveDestination({ zoneId, address, city });
      const recHub = assignNearestWarehouse(newDest, warehouses);
      const now = Date.now();
      const prevAddr = `${target.activeDestination.address}, ${target.activeDestination.city}`;
      const preDispatch = canInstantCancel(target.status);

      const ev = createCustodyEvent({
        trackingId,
        status: preDispatch ? target.status : "REROUTED",
        warehouseId: recHub?.warehouse.id ?? target.originWarehouseId,
        warehouseName: recHub?.warehouse.name ?? target.originWarehouseName,
        driverId: target.driverId,
        driverName: target.driverName,
        lat: newDest.lat,
        lng: newDest.lng,
        actor,
        timestamp: now,
        notes: `REROUTED from "${prevAddr}" to "${newDest.address}, ${newDest.city}" (${newDest.label}). Reason: ${reason || "Address update"}. Nearest hub: ${recHub?.warehouse.name ?? target.originWarehouseName}.`,
      });

      setShipments((prev) =>
        prev.map((s) => {
          if (s.trackingId !== trackingId) return s;
          const updated: Shipment = {
            ...s,
            activeDestination: newDest,
            ...(preDispatch
              ? {
                  originWarehouseId: recHub?.warehouse.id ?? s.originWarehouseId,
                  originWarehouseCode: recHub?.warehouse.code ?? s.originWarehouseCode,
                  originWarehouseName: recHub?.warehouse.name ?? s.originWarehouseName,
                  dispatchDistanceKm: recHub?.distanceKm ?? s.dispatchDistanceKm,
                }
              : {
                  status: "REROUTED",
                  rerouteAlert: {
                    requestedAt: now,
                    requestedBy: actor,
                    previousAddress: prevAddr,
                    newDestination: newDest,
                    reason: reason.trim() || "Destination updated mid-transit",
                    acknowledgedByDriver: false,
                    recommendedHubId: recHub?.warehouse.id,
                    recommendedHubName: recHub?.warehouse.name,
                  },
                }),
            updatedAt: now,
            events: [...s.events, ev],
          };
          void persistShipment(updated, ev);
          return updated;
        }),
      );

      return {
        ok: true,
        message: preDispatch
          ? `Destination updated pre-dispatch and routed to ${recHub?.warehouse.name ?? "nearest hub"}.`
          : `Live reroute alert sent to driver! New destination: ${newDest.address}, ${newDest.city}.`,
      };
    },
    [shipments, warehouses],
  );

  const resolveReroute: LogisticsStoreValue["resolveReroute"] = useCallback(
    (trackingId, { driverId, driverName, dropAtNearestHub }) => {
      const now = Date.now();
      setShipments((prev) =>
        prev.map((s) => {
          if (s.trackingId !== trackingId || !s.rerouteAlert) return s;
          const nextStatus: ShipmentStatus = dropAtNearestHub ? "AT_WAREHOUSE" : "OUT_FOR_DELIVERY";
          const nextHub = dropAtNearestHub
            ? warehouses.find((w) => w.id === s.rerouteAlert?.recommendedHubId)
            : undefined;
          const ev = createCustodyEvent({
            trackingId,
            status: nextStatus,
            warehouseId: nextHub?.id ?? s.originWarehouseId,
            warehouseName: nextHub?.name ?? s.originWarehouseName,
            driverId,
            driverName,
            lat: dropAtNearestHub ? nextHub?.lat : s.activeDestination.lat,
            lng: dropAtNearestHub ? nextHub?.lng : s.activeDestination.lng,
            actor: "driver",
            timestamp: now,
            notes: dropAtNearestHub
              ? `Driver ${driverName} (${driverId}) dropped rerouted package at ${nextHub?.name ?? s.originWarehouseName} for re-sorting.`
              : `Driver ${driverName} (${driverId}) accepted reroute and is heading to ${s.activeDestination.address}, ${s.activeDestination.city}.`,
          });

          const updated: Shipment = {
            ...s,
            status: nextStatus,
            originWarehouseId: nextHub?.id ?? s.originWarehouseId,
            originWarehouseCode: nextHub?.code ?? s.originWarehouseCode,
            originWarehouseName: nextHub?.name ?? s.originWarehouseName,
            driverId,
            driverName,
            rerouteAlert: {
              ...s.rerouteAlert,
              acknowledgedByDriver: true,
              acknowledgedAt: now,
            },
            updatedAt: now,
            events: [...s.events, ev],
          };
          void persistShipment(updated, ev);
          return updated;
        }),
      );
      if (dropAtNearestHub) releaseCourier(trackingId);
    },
    [warehouses, releaseCourier],
  );

  const cancelOrTriggerRto: LogisticsStoreValue["cancelOrTriggerRto"] = useCallback(
    (trackingId, { reason, actor }) => {
      const target = shipments.find((s) => s.trackingId === trackingId);
      if (!target) return { ok: false, mode: "blocked", message: "Shipment not found." };
      const now = Date.now();

      if (canInstantCancel(target.status)) {
        const ev = createCustodyEvent({
          trackingId,
          status: "CANCELLED",
          warehouseId: target.originWarehouseId,
          warehouseName: target.originWarehouseName,
          actor,
          timestamp: now,
          notes: `CANCELLED PRE-DISPATCH at ${target.originWarehouseName}. Reason: ${reason || "Cancelled by requester"}.`,
        });

        setShipments((prev) =>
          prev.map((s) => {
            if (s.trackingId !== trackingId) return s;
            const updated: Shipment = {
              ...s,
              status: "CANCELLED",
              updatedAt: now,
              events: [...s.events, ev],
            };
            void persistShipment(updated, ev);
            return updated;
          }),
        );

        releaseCourier(trackingId);
        return {
          ok: true,
          mode: "cancelled",
          message: "Shipment cancelled before driver dispatch. Warehouse bay cleared.",
        };
      }

      if (requiresRtoCancel(target.status)) {
        const returnHub = selectRtoReturnHub(target.activeDestination, target.originWarehouseId, warehouses);
        const rtoAlert = {
          requestedAt: now,
          requestedBy: actor,
          reason: reason.trim() || "Cancelled while in transit",
          returnWarehouseId: returnHub?.warehouse.id ?? target.originWarehouseId,
          returnWarehouseName: returnHub?.warehouse.name ?? target.originWarehouseName,
          returnDistanceKm: returnHub?.distanceKm ?? 0,
        };

        const ev = createCustodyEvent({
          trackingId,
          status: "CANCEL_REQUESTED_RTO",
          warehouseId: rtoAlert.returnWarehouseId,
          warehouseName: rtoAlert.returnWarehouseName,
          driverId: target.driverId,
          driverName: target.driverName,
          lat: target.activeDestination.lat,
          lng: target.activeDestination.lng,
          actor,
          timestamp: now,
          notes: `Return-to-hub triggered mid-trip — driver ${target.driverName || "(Assigned)"} instructed to return package to ${rtoAlert.returnWarehouseName} (${rtoAlert.returnDistanceKm} km). Reason: ${rtoAlert.reason}.`,
        });

        setShipments((prev) =>
          prev.map((s) => {
            if (s.trackingId !== trackingId) return s;
            const updated: Shipment = {
              ...s,
              status: "CANCEL_REQUESTED_RTO",
              rtoAlert,
              updatedAt: now,
              events: [...s.events, ev],
            };
            void persistShipment(updated, ev);
            return updated;
          }),
        );

        return {
          ok: true,
          mode: "rto",
          message: `Package is with the driver — return-to-hub alert sent to drop it back at ${rtoAlert.returnWarehouseName}.`,
        };
      }

      return {
        ok: false,
        mode: "blocked",
        message: `Cannot cancel shipment in ${STATUS_META[target.status].label} state.`,
      };
    },
    [shipments, warehouses, releaseCourier],
  );

  const completeRtoReturn: LogisticsStoreValue["completeRtoReturn"] = useCallback(
    (trackingId, { driverId, driverName, notes }) => {
      const now = Date.now();
      setShipments((prev) =>
        prev.map((s) => {
          if (s.trackingId !== trackingId) return s;
          const hubId = s.rtoAlert?.returnWarehouseId ?? s.originWarehouseId;
          const hubName = s.rtoAlert?.returnWarehouseName ?? s.originWarehouseName;
          const ev = createCustodyEvent({
            trackingId,
            status: "RETURNED_TO_ORIGIN",
            warehouseId: hubId,
            warehouseName: hubName,
            driverId,
            driverName,
            actor: "driver",
            timestamp: now,
            notes:
              notes?.trim() ||
              `Returned to hub — Driver ${driverName} (${driverId}) handed cancelled parcel back to ${hubName}.`,
          });

          const updated: Shipment = {
            ...s,
            status: "RETURNED_TO_ORIGIN",
            driverId,
            driverName,
            rtoAlert: s.rtoAlert
              ? { ...s.rtoAlert, completedAt: now, completedByDriver: driverName }
              : undefined,
            updatedAt: now,
            events: [...s.events, ev],
          };
          void persistShipment(updated, ev);
          return updated;
        }),
      );
      releaseCourier(trackingId);
    },
    [releaseCourier],
  );

  return (
    <LogisticsContext.Provider
      value={{
        hydrated,
        warehouses,
        shipments,
        couriers,
        availableCouriers,
        createShipment,
        scanStatus,
        assignDriver,
        reassignWarehouse,
        requestReroute,
        resolveReroute,
        cancelOrTriggerRto,
        completeRtoReturn,
        saveWarehouse,
        removeWarehouse,
        resetDummyWarehouses,
        seedDemoShipments,
        applyAsCourier,
        setCourierApproval,
        toggleCourierOnline,
      }}
    >
      {children}
    </LogisticsContext.Provider>
  );
}

export function useLogistics() {
  const ctx = useContext(LogisticsContext);
  if (!ctx) throw new Error("useLogistics must be used inside LogisticsProvider");
  return ctx;
}
