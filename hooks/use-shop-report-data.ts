"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useSchedule } from "@/components/providers/schedule-provider";
import { useShopSettings } from "@/components/providers/shop-settings-provider";
import {
  listInventory,
  listPurchaseOrders,
  listTeamMembers,
} from "@/lib/api";
import { peekViewCache, writeViewCache } from "@/lib/view-cache";
import type { ShopReportData } from "@/lib/reports/shop-report-data";
import { EMPTY_SHOP_REPORT_DATA } from "@/lib/reports/shop-report-data";

export function useShopReportData(): {
  data: ShopReportData;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const {
    customers,
    activeOrders,
    machines,
    scheduleBlocks,
    jobRuns,
    issueReports,
    shopDataLoading,
    shopDataError,
    getCustomerById,
  } = useSchedule();
  const { settings } = useShopSettings();
  const { getIdToken, profile } = useAuth();
  const tenantId = profile?.type === "staff" ? profile.tenant.id : null;
  const extraKey = tenantId ? `reports-extra:${tenantId}` : null;
  const seededExtra = extraKey
    ? peekViewCache<{
        teamMembers: ShopReportData["teamMembers"];
        inventory: ShopReportData["inventory"];
        purchaseOrders: ShopReportData["purchaseOrders"];
      }>(extraKey)
    : null;

  const [teamMembers, setTeamMembers] = useState(
    seededExtra?.teamMembers ?? EMPTY_SHOP_REPORT_DATA.teamMembers
  );
  const [inventory, setInventory] = useState(
    seededExtra?.inventory ?? EMPTY_SHOP_REPORT_DATA.inventory
  );
  const [purchaseOrders, setPurchaseOrders] = useState(
    seededExtra?.purchaseOrders ?? EMPTY_SHOP_REPORT_DATA.purchaseOrders
  );
  const [extraLoading, setExtraLoading] = useState(!seededExtra);
  const [extraError, setExtraError] = useState<string | null>(null);

  const financials = useMemo(
    () => ({
      taxRate: settings.taxRate,
      pricingMatrix: settings.pricingMatrix,
      pricingRateSheets: settings.pricingRateSheets,
      getCustomer: getCustomerById,
    }),
    [settings.taxRate, settings.pricingMatrix, settings.pricingRateSheets, getCustomerById]
  );

  const loadExtra = useCallback(async () => {
    if (extraKey && peekViewCache(extraKey)) setExtraLoading(false);
    else setExtraLoading(true);
    setExtraError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setExtraLoading(false);
        return;
      }

      const [teamRes, inventoryRes, poRes] = await Promise.all([
        listTeamMembers(token).catch(() => ({ members: [], invites: [] })),
        listInventory(token).catch(() => ({ items: [] })),
        listPurchaseOrders(token).catch(() => ({ purchaseOrders: [] })),
      ]);

      const next = {
        teamMembers: teamRes.members ?? [],
        inventory: inventoryRes.items ?? [],
        purchaseOrders: poRes.purchaseOrders ?? [],
      };
      setTeamMembers(next.teamMembers);
      setInventory(next.inventory);
      setPurchaseOrders(next.purchaseOrders);
      if (extraKey) writeViewCache(extraKey, next);
    } catch (error) {
      setExtraError(
        error instanceof Error ? error.message : "Failed to load report data"
      );
    } finally {
      setExtraLoading(false);
    }
  }, [getIdToken, extraKey]);

  useEffect(() => {
    void loadExtra();
  }, [loadExtra]);

  const data: ShopReportData = useMemo(
    () => ({
      customers,
      orders: activeOrders,
      machines,
      scheduleBlocks,
      jobRuns,
      issueReports,
      teamMembers,
      inventory,
      purchaseOrders,
      financials,
    }),
    [
      customers,
      activeOrders,
      machines,
      scheduleBlocks,
      jobRuns,
      issueReports,
      teamMembers,
      inventory,
      purchaseOrders,
      financials,
    ]
  );

  return {
    data,
    loading: shopDataLoading || extraLoading,
    error: shopDataError ?? extraError,
    refresh: loadExtra,
  };
}
