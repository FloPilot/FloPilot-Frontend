"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  ArtworkFile,
  Customer,
  ImprintInkColor,
  ImprintProductionNotes,
  Job,
  LineItem,
  Machine,
  MachineIssueReport,
  MachineIssueType,
  Message,
  Order,
  OrderFile,
  OrderFileKind,
  OrderEstimateAdjustment,
  ProductionEventWorkflow,
  ScheduleBlock,
  StationJobRun,
  Task,
  TaskStatus,
} from "@/types";
import { type NewCustomerInput } from "@/lib/customers";
import { syncCustomerArtwork } from "@/lib/customer-artwork";
import { loadOrderRequestsListCached } from "@/lib/order-requests-cache";
import {
  addJobRunNote as apiAddJobRunNote,
  addOrderFile as apiAddOrderFile,
  uploadOrderFile as apiUploadOrderFile,
  updateOrderFile as apiUpdateOrderFile,
  deleteOrderFile as apiDeleteOrderFile,
  addOrderInternalNote as apiAddOrderInternalNote,
  acknowledgeOrderInternalNotes as apiAcknowledgeOrderInternalNotes,
  addOrderLineItem as apiAddOrderLineItem,
  addProductionJob as apiAddProductionJob,
  createCustomer as apiCreateCustomer,
  updateCustomer as apiUpdateCustomer,
  uploadCustomerTaxDocument as apiUploadCustomerTaxDocument,
  deleteCustomerTaxDocument as apiDeleteCustomerTaxDocument,
  uploadCustomerFile as apiUploadCustomerFile,
  deleteCustomerFile as apiDeleteCustomerFile,
  archiveCustomer as apiArchiveCustomer,
  restoreCustomer as apiRestoreCustomer,
  type CustomerUpdate,
  createOrderFromForm as apiCreateOrderFromForm,
  createMachine as apiCreateMachine,
  createScheduleBlock as apiCreateScheduleBlock,
  deleteMachine as apiDeleteMachine,
  deleteScheduleBlock as apiDeleteScheduleBlock,
  fetchDashboardStats,
  listCustomers as apiListCustomers,
  listJobRuns as apiListJobRuns,
  listMachines as apiListMachines,
  listOrders as apiListOrders,
  listOrderRequests as apiListOrderRequests,
  getOrder as apiGetOrder,
  listScheduleBlocks as apiListScheduleBlocks,
  removeOrderLineItem as apiRemoveOrderLineItem,
  removeProductionJob as apiRemoveProductionJob,
  updateProductionJobLineItems as apiUpdateProductionJobLineItems,
  archiveOrder as apiArchiveOrder,
  bulkArchiveOrders as apiBulkArchiveOrders,
  restoreOrder as apiRestoreOrder,
  reorderOrder as apiReorderOrder,
  reportMachineIssue as apiReportMachineIssue,
  scanAndStartJob as apiScanAndStartJob,
  sendOrderMessage as apiSendOrderMessage,
  sendProofToCustomer as apiSendProofToCustomer,
  sendProofsAndEstimate as apiSendProofsAndEstimate,
  sendInvoice as apiSendInvoice,
  previewOrderDocument as apiPreviewOrderDocument,
  previewOrderEmail as apiPreviewOrderEmail,
  type OrderDocumentScope,
  type OrderEmailPreview,
  type OrderEmailPreviewVariant,
  updateOrderProducedGoods as apiUpdateOrderProducedGoods,
  setArtworkStatus as apiSetArtworkStatus,
  addArtworkProofNote as apiAddArtworkProofNote,
  approveOrderEstimate as apiApproveOrderEstimate,
  setMachineOnline as apiSetMachineOnline,
  updateImprintInkColors as apiUpdateImprintInkColors,
  updateImprintNotes as apiUpdateImprintNotes,
  updateImprintCustomLabel as apiUpdateImprintCustomLabel,
  updateImprintSpecs as apiUpdateImprintSpecs,
  duplicateOrderImprint as apiDuplicateOrderImprint,
  updateProductionEventWorkflow as apiUpdateProductionEventWorkflow,
  updateJobRunStatus as apiUpdateJobRunStatus,
  updateMachine as apiUpdateMachine,
  updateOrder as apiUpdateOrder,
  recordInvoicePayments as apiRecordInvoicePayments,
  updateOrderProductionRun as apiUpdateOrderProductionRun,
  updateOrderGarments as apiUpdateOrderGarments,
  updateOrderMaterials as apiUpdateOrderMaterials,
  backfillDesignLibrary as apiBackfillDesignLibrary,
  createDesignFromImprint as apiCreateDesignFromImprint,
  applyDesignToOrder as apiApplyDesignToOrder,
  updateOrderLineItem as apiUpdateOrderLineItem,
  updateScheduleBlock as apiUpdateScheduleBlock,
  uploadArtworkVersion as apiUploadArtworkVersion,
  addProofSlide as apiAddProofSlide,
  updateProofSlides as apiUpdateProofSlides,
  updateImprintDesignMockup as apiUpdateImprintDesignMockup,
  type DashboardStatsResponse,
} from "@/lib/api";
import type { NewOrderFormInput } from "@/lib/create-order";
import {
  garmentFingerprint,
  invalidateOrderLineItemDesignCaches,
  refreshOrderLineItemDesignBlanks,
} from "@/lib/order-design-blank-cache";
import {
  excludeArchivedOrders,
  excludeScheduleBlocksForArchivedOrders,
  getArchivedOrderIds,
} from "@/lib/order-archive";
import { useAuth } from "@/components/providers/auth-provider";
import type { DashboardStats } from "@/types";
import { peekViewCache, writeViewCache } from "@/lib/view-cache";
import {
  ensureJobRunsForBlocks,
  getRunForBlock,
} from "@/lib/station-runs";
import {
  boardStatusToWorkflow,
  buildProductionBoardTasks,
  parseProductionEventTaskId,
} from "@/lib/production-events-board";

/** Prefer the copy with at least as many production jobs - avoids stale list refreshes wiping a just-added event. */
function mergeOrdersFromServer(current: Order[], incoming: Order[]): Order[] {
  if (incoming.length === 0) return current;

  const incomingById = new Map(incoming.map((order) => [order.id, order]));
  const merged = current.map((existing) => {
    const fresh = incomingById.get(existing.id);
    if (!fresh) return existing;

    const existingJobCount = existing.jobs?.length ?? 0;
    const freshJobCount = fresh.jobs?.length ?? 0;
    if (freshJobCount < existingJobCount) return existing;

    incomingById.delete(existing.id);
    return fresh;
  });

  for (const order of incomingById.values()) {
    merged.push(order);
  }

  return merged.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

type ScheduleContextValue = {
  customers: Customer[];
  getCustomerById: (id: string) => Customer | undefined;
  addCustomer: (input: NewCustomerInput) => Promise<Customer>;
  updateCustomer: (id: string, updates: CustomerUpdate) => Promise<Customer>;
  uploadCustomerTaxDocument: (
    customerId: string,
    payload: {
      name: string;
      kind: import("@/types").CustomerTaxDocument["kind"];
      contentBase64?: string;
      contentType?: string;
      inlineDataUrl?: string;
    }
  ) => Promise<Customer>;
  deleteCustomerTaxDocument: (
    customerId: string,
    documentId: string
  ) => Promise<Customer>;
  uploadCustomerFile: (
    customerId: string,
    payload: {
      name: string;
      kind?: import("@/types").CustomerFile["kind"];
      contentBase64?: string;
      contentType?: string;
      inlineDataUrl?: string;
      size?: number;
    }
  ) => Promise<Customer>;
  deleteCustomerFile: (
    customerId: string,
    fileId: string
  ) => Promise<Customer>;
  archiveCustomer: (id: string) => Promise<number>;
  restoreCustomer: (id: string) => Promise<number>;
  createOrderFromForm: (form: NewOrderFormInput) => Promise<Order>;
  addOrder: (order: Order) => Order;
  orders: Order[];
  /** Non-archived orders for operational dashboards, calendar, and reports. */
  activeOrders: Order[];
  dashboardStats: DashboardStats | null;
  recentOrders: Order[];
  shopDataLoading: boolean;
  shopDataError: string | null;
  refreshShopData: () => Promise<void>;
  /** Refreshes calendar queue + timelines without the global shop loading state. */
  refreshCalendarData: () => Promise<void>;
  getOrderById: (id: string) => Order | undefined;
  getOrdersByCustomerId: (customerId: string) => Order[];
  createReorderFromOrder: (
    sourceOrderId: string
  ) => Promise<{ id: string; number: string } | null>;
  archiveOrder: (
    orderId: string,
    options?: { includeOrderData?: boolean }
  ) => Promise<void>;
  bulkArchiveOrders: (
    orderIds: string[],
    options?: { includeOrderData?: boolean }
  ) => Promise<{
    archivedCount: number;
    requestedCount: number;
    errors: Array<{ orderId: string; error: string }>;
  }>;
  restoreOrder: (orderId: string) => Promise<void>;
  addProductionJob: (orderId: string, job: Job) => Promise<void>;
  removeProductionJob: (orderId: string, jobId: string) => void;
  updateProductionJobLineItems: (
    orderId: string,
    jobId: string,
    lineItemIds: string[],
    blankAssignments?: Array<{ lineItemId: string; sizes?: string[] }>
  ) => Promise<void>;
  machines: Machine[];
  scheduleBlocks: ScheduleBlock[];
  /** Schedule blocks excluding archived orders - use on shop floor views. */
  activeScheduleBlocks: ScheduleBlock[];
  addMachine: (machine: Omit<Machine, "id">) => void;
  updateMachine: (id: string, machine: Omit<Machine, "id">) => void;
  deleteMachine: (id: string) => void;
  addScheduleBlock: (block: Omit<ScheduleBlock, "id">) => Promise<void>;
  updateScheduleBlock: (
    id: string,
    block: Omit<ScheduleBlock, "id">
  ) => Promise<void>;
  removeScheduleBlock: (id: string) => Promise<void>;
  getMachineById: (id: string) => Machine | undefined;
  issueReports: MachineIssueReport[];
  reportMachineIssue: (params: {
    machineId: string;
    issueType: MachineIssueType;
    message: string;
    takeOffline: boolean;
  }) => void;
  setMachineOnline: (machineId: string, note?: string) => void;
  jobRuns: StationJobRun[];
  getJobRun: (scheduleBlockId: string) => StationJobRun | undefined;
  scanAndStartJob: (
    machineId: string,
    barcode: string
  ) => Promise<
    { ok: true; run: StationJobRun } | { ok: false; error: string }
  >;
  pauseJobRun: (runId: string) => void;
  startJobRun: (runId: string) => Promise<void>;
  resumeJobRun: (runId: string) => Promise<void>;
  finishJobRun: (runId: string) => Promise<void>;
  cancelJobRun: (runId: string) => void;
  addJobRunNote: (runId: string, content: string, author?: string) => void;
  getOrderMessages: (orderId: string) => Message[];
  sendOrderMessage: (
    orderId: string,
    content: string,
    author?: string
  ) => void;
  setArtworkStatus: (
    orderId: string,
    jobId: string,
    imprintId: string,
    status: ArtworkFile["status"],
    options?: {
      message?: string;
      messageRole?: "staff" | "customer";
      notifyOrderMessage?: boolean;
      assigneeId?: string | null;
      clearAssignee?: boolean;
      dueAt?: string | null;
      clearDueAt?: boolean;
    }
  ) => void | Promise<void>;
  addArtworkProofNote: (
    orderId: string,
    jobId: string,
    imprintId: string,
    message: string,
    options?: { notifyOrderMessage?: boolean }
  ) => Promise<void>;
  approveOrderEstimate: (orderId: string) => Promise<void>;
  uploadArtworkVersion: (
    orderId: string,
    jobId: string,
    imprintId: string,
    fileName: string,
    mockupLabel?: string,
    kind?: OrderFileKind,
    previewUrl?: string
  ) => Promise<void>;
  addProofSlide: (
    orderId: string,
    jobId: string,
    imprintId: string,
    payload: { fileName: string; previewUrl?: string; label?: string }
  ) => Promise<void>;
  updateImprintDesignMockup: (
    orderId: string,
    jobId: string,
    imprintId: string,
    designMockup: import("@/types").OrderDesignMockup,
    options?: {
      attachToProof?: boolean;
      proofLabel?: string;
      proofPreviewUrl?: string;
    }
  ) => Promise<Order>;
  updateProofSlides: (
    orderId: string,
    jobId: string,
    imprintId: string,
    payload: {
      orderedIds?: string[];
      slides?: { id: string; label?: string }[];
      removeIds?: string[];
    }
  ) => Promise<void>;
  updateOrderGarments: (
    orderId: string,
    garments: import("@/types").OrderGarments
  ) => Promise<void>;
  updateOrderMaterials: (
    orderId: string,
    materials: import("@/types").OrderMaterials
  ) => Promise<Order>;
  updateOrderProducedGoods: (
    orderId: string,
    producedGoods: import("@/types").OrderProducedGoods
  ) => Promise<Order>;
  createDesignFromImprint: (
    orderId: string,
    jobId: string,
    imprintId: string,
    name?: string
  ) => Promise<import("@/types").SavedDesign | null>;
  applyDesignToOrder: (
    designId: string,
    orderId: string,
    jobId: string,
    imprintId: string
  ) => Promise<void>;
  addOrderFile: (
    orderId: string,
    file: Omit<OrderFile, "id" | "uploadedAt">
  ) => void;
  uploadOrderFile: (
    orderId: string,
    payload: {
      name: string;
      kind: OrderFile["kind"];
      uploadedBy: string;
      contentBase64: string;
      contentType: string;
      notes?: string;
      jobId?: string;
      imprintId?: string;
    }
  ) => Promise<void>;
  updateOrderFile: (
    orderId: string,
    fileId: string,
    updates: {
      kind?: OrderFile["kind"];
      kinds?: OrderFile["kind"][];
      notes?: string | null;
    }
  ) => Promise<void>;
  deleteOrderFile: (orderId: string, fileId: string) => Promise<void>;
  addInternalNote: (
    orderId: string,
    content: string,
    author?: string,
    options?: {
      targetDepartment?: import("@/lib/departments").DepartmentSlug | null;
    }
  ) => Promise<void>;
  acknowledgeInternalNotes: (
    items: Array<{ orderId: string; noteId: string }>
  ) => Promise<void>;
  sendProofToCustomer: (
    orderId: string,
    jobId: string,
    imprintId: string
  ) => Promise<{ sent: boolean; to: string }>;
  sendProofsAndEstimate: (
    orderId: string,
    options?: {
      includeEstimate?: boolean;
      proofs?: Array<{ jobId: string; imprintId: string }>;
      techPacks?: Array<{ fileId: string }>;
      estimateNotes?: string | null;
      to?: string[];
      cc?: string[];
      subject?: string;
      message?: string;
      recipientName?: string;
    }
  ) => Promise<{ sent: boolean; to: string; cc?: string[] }>;
  sendInvoice: (
    orderId: string,
    options?: {
      to?: string[];
      cc?: string[];
      subject?: string;
      message?: string;
      recipientName?: string;
      invoiceNotes?: string | null;
      proofs?: Array<{ jobId: string; imprintId: string }>;
      techPacks?: Array<{ fileId: string }>;
      paymentSelection?: {
        includeStripe?: boolean;
        includeQuickBooks?: boolean;
        methodIds?: string[];
      };
    }
  ) => Promise<{ sent: boolean; to: string; cc?: string[] }>;
  previewOrderDocument: (
    orderId: string,
    scope?: OrderDocumentScope,
    selection?: {
      includeEstimate?: boolean;
      proofs?: Array<{ jobId: string; imprintId: string }>;
      techPacks?: Array<{ fileId: string }>;
      invoiceNotes?: string | null;
      estimateNotes?: string | null;
      paymentSelection?: {
        includeStripe?: boolean;
        includeQuickBooks?: boolean;
        methodIds?: string[];
      };
    }
  ) => Promise<{ pdfBase64: string; filename: string }>;
  previewOrderEmail: (
    orderId: string,
    options: {
      variant: OrderEmailPreviewVariant;
      includeEstimate?: boolean;
      proofs?: Array<{ jobId: string; imprintId: string }>;
      techPacks?: Array<{ fileId: string }>;
      estimateNotes?: string | null;
      invoiceNotes?: string | null;
      subject?: string;
      message?: string;
      recipientName?: string;
    }
  ) => Promise<OrderEmailPreview>;
  updateOrderStatus: (
    orderId: string,
    status: import("@/types").OrderStatus
  ) => Promise<void>;
  updateOrderPayment: (
    orderId: string,
    payment: {
      paid: number;
      balance: number;
      method?: string;
      note?: string;
    }
  ) => Promise<Order>;
  recordInvoicePayments: (input: {
    payments: Array<{ orderId: string; amount?: number }>;
    method: string;
    note?: string;
    syncQuickBooks?: boolean;
  }) => Promise<Order[]>;
  setOrderRush: (orderId: string, rush: boolean) => Promise<void>;
  updateOrderCustomLabel: (
    orderId: string,
    customLabel: string
  ) => Promise<Order>;
  updateOrderCustomerPoNumber: (
    orderId: string,
    customerPoNumber: string
  ) => Promise<Order>;
  updateOrderDesignCode: (
    orderId: string,
    designCode: string
  ) => Promise<Order>;
  updateOrderEndBusiness: (
    orderId: string,
    subCustomerId: string | null
  ) => Promise<Order>;
  updateOrderSalesRep: (
    orderId: string,
    salesRepId: string | null
  ) => Promise<Order>;
  updateOrderAddresses: (
    orderId: string,
    addresses: {
      billTo?: import("@/types").OrderAddressSelection | null;
      shipTo?: import("@/types").OrderAddressSelection | null;
    }
  ) => Promise<Order>;
  updateOrderDates: (
    orderId: string,
    dates: {
      orderDate?: string | null;
      shipDate?: string | null;
      inHandsDate?: string | null;
    }
  ) => Promise<Order>;
  updateOrderPaymentTerms: (
    orderId: string,
    terms: {
      paymentTermsLabel?: string | null;
      paymentTermsDays?: number | null;
    }
  ) => Promise<Order>;
  updateOrderProductionRun: (
    orderId: string,
    linkedOrderIds: string[],
    eventGangs?: Array<{
      id?: string;
      members: Array<{
        orderId: string;
        jobId: string;
        imprintId: string;
      }>;
    }>
  ) => Promise<Order>;
  updateOrderEstimatePricing: (
    orderId: string,
    updates: {
      selectedRateSheetId?: string | null;
      estimateOneTimeRateSheet?: import("@/types").OrderOneTimeRateSheet | null;
      estimateStaffNote?: string | null;
      estimateAdjustments?: OrderEstimateAdjustment[];
      excludedContractFeeIds?: string[];
      paymentSurcharge?: import("@/types").OrderPaymentSurcharge | null;
      taxEnabled?: boolean;
      taxRate?: number;
    }
  ) => Promise<Order>;
  updateOrderShipments: (
    orderId: string,
    shipments: import("@/types").Shipment[],
    shipping?: import("@/types").OrderShippingSettings
  ) => Promise<import("@/types").Order | void>;
  updateOrderLineItem: (
    orderId: string,
    lineItemId: string,
    lineItem: LineItem
  ) => Promise<Order>;
  addOrderLineItem: (
    orderId: string,
    lineItem?: LineItem
  ) => Promise<Order>;
  removeOrderLineItem: (orderId: string, lineItemId: string) => Promise<Order>;
  updateImprintNotes: (
    orderId: string,
    jobId: string,
    imprintId: string,
    notes: ImprintProductionNotes
  ) => void;
  updateImprintCustomLabel: (
    orderId: string,
    jobId: string,
    imprintId: string,
    customLabel: string
  ) => Promise<void>;
  updateImprintSpecs: (
    orderId: string,
    jobId: string,
    imprintId: string,
    patch: {
      decoration?: string;
      locationKey?: string;
      label?: string;
      customLabel?: string | null;
      designCode?: string | null;
      isLegacy?: boolean;
      subcontract?: import("@/types").SubcontractDetails | null;
    }
  ) => Promise<void>;
  duplicateOrderImprint: (
    orderId: string,
    jobId: string,
    imprintId: string
  ) => Promise<void>;
  updateImprintInkColors: (
    orderId: string,
    jobId: string,
    imprintId: string,
    inkColors: ImprintInkColor[]
  ) => void;
  linkImprintArtworkFromFile: (
    orderId: string,
    jobId: string,
    imprintId: string,
    fileId: string | null
  ) => void;
  productionTasks: Task[];
  /** Production events as kanban cards - synced with Tasks screen workflow */
  productionBoardTasks: Task[];
  updateProductionTaskStatus: (taskId: string, status: TaskStatus) => void;
  updateProductionEventWorkflow: (
    orderId: string,
    jobId: string,
    imprintId: string,
    workflow: ProductionEventWorkflow
  ) => Promise<void>;
};

function deriveProductionTasks(orders: Order[]): Task[] {
  const tasks: Task[] = [];

  for (const order of orders) {
    if (order.archived) continue;
    for (const job of order.jobs) {
      for (const task of job.tasks ?? []) {
        tasks.push({
          ...task,
          orderId: order.id,
          orderNumber: order.number,
          orderCustomLabel: order.customLabel,
          customerName: order.company,
        });
      }
    }
  }

  return tasks;
}

const ScheduleContext = createContext<ScheduleContextValue | null>(null);

type ShopDataSnapshot = {
  customers: Customer[];
  orders: Order[];
  machines: Machine[];
  scheduleBlocks: ScheduleBlock[];
  jobRuns: StationJobRun[];
  dashboardStats: DashboardStats | null;
  recentOrders: Order[];
};

function shopCacheKey(sessionKey: string) {
  return `shop:${sessionKey}`;
}

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const { profile, getIdToken, user } = useAuth();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlock[]>([]);
  const [issueReports, setIssueReports] = useState<MachineIssueReport[]>([]);
  const [jobRuns, setJobRuns] = useState<StationJobRun[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(
    null
  );
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [shopDataLoading, setShopDataLoading] = useState(true);
  const [shopDataError, setShopDataError] = useState<string | null>(null);
  const [productionTasks, setProductionTasks] = useState<Task[]>([]);
  const customersRef = useRef(customers);
  const ordersRef = useRef(orders);
  const dashboardStatsRef = useRef(dashboardStats);
  customersRef.current = customers;
  ordersRef.current = orders;
  dashboardStatsRef.current = dashboardStats;

  const activeOrders = useMemo(() => excludeArchivedOrders(orders), [orders]);
  const activeScheduleBlocks = useMemo(
    () =>
      excludeScheduleBlocksForArchivedOrders(
        scheduleBlocks,
        getArchivedOrderIds(orders)
      ),
    [scheduleBlocks, orders]
  );

  const refreshCalendarData = useCallback(async () => {
    if (profile?.type !== "staff") return;

    const token = await getIdToken();
    if (!token) return;

    try {
      const [blocksRes, runsRes, ordersRes] = await Promise.all([
        apiListScheduleBlocks(token),
        apiListJobRuns(token),
        apiListOrders(token, { archived: "include" }),
      ]);

      setScheduleBlocks(blocksRes.blocks);
      setJobRuns(ensureJobRunsForBlocks(blocksRes.blocks, runsRes.runs));
      setOrders((prev) => {
        const next = mergeOrdersFromServer(prev, ordersRes.orders);
        setProductionTasks(deriveProductionTasks(next));
        return next;
      });
      setRecentOrders((prev) =>
        excludeArchivedOrders(mergeOrdersFromServer(prev, ordersRes.orders)).slice(
          0,
          6
        )
      );
    } catch {
      // Keep the last known calendar state on transient errors.
    }
  }, [profile, getIdToken]);

  const refreshShopData = useCallback(async () => {
    if (profile?.type !== "staff") return;

    const token = await getIdToken();
    if (!token) return;

    const hasData =
      customersRef.current.length > 0 ||
      ordersRef.current.length > 0 ||
      dashboardStatsRef.current != null;
    if (!hasData) {
      setShopDataLoading(true);
    }
    setShopDataError(null);

    try {
      // Start order-requests prefetch immediately, but do not block shop data
      // on it — the inbox cache just needs a head start.
      void loadOrderRequestsListCached(async () => {
        const data = await apiListOrderRequests(token);
        return {
          requests: data.requests,
          counts: data.counts || {},
        };
      }).catch((prefetchErr) => {
        console.warn("Order requests prefetch failed:", prefetchErr);
      });

      const [
        customersRes,
        ordersRes,
        statsRes,
        machinesRes,
        blocksRes,
        runsRes,
      ] = await Promise.all([
        apiListCustomers(token),
        apiListOrders(token, { archived: "include" }),
        fetchDashboardStats(token),
        apiListMachines(token),
        apiListScheduleBlocks(token),
        apiListJobRuns(token),
      ]);

      setCustomers(customersRes.customers);
      setOrders(ordersRes.orders);
      setProductionTasks(deriveProductionTasks(ordersRes.orders));
      setMachines(machinesRes.machines);
      setScheduleBlocks(blocksRes.blocks);
      setJobRuns(ensureJobRunsForBlocks(blocksRes.blocks, runsRes.runs));

      const stats: DashboardStatsResponse = statsRes.stats;
      setDashboardStats({
        openQuotes: stats.openQuotes,
        activeOrders: stats.activeOrders,
        dueThisWeek: stats.dueThisWeek,
        awaitingApproval: stats.awaitingApproval,
        productionTasks: stats.productionTasks,
        lowStockItems: stats.lowStockItems,
      });
      setRecentOrders(
        ordersRes.orders.filter((order) => !order.archived).slice(0, 6)
      );
      if (profile?.type === "staff") {
        writeViewCache(shopCacheKey(`${profile.tenant.id}:${profile.user.id}`), {
          customers: customersRes.customers,
          orders: ordersRes.orders,
          machines: machinesRes.machines,
          scheduleBlocks: blocksRes.blocks,
          jobRuns: ensureJobRunsForBlocks(blocksRes.blocks, runsRes.runs),
          dashboardStats: {
            openQuotes: stats.openQuotes,
            activeOrders: stats.activeOrders,
            dueThisWeek: stats.dueThisWeek,
            awaitingApproval: stats.awaitingApproval,
            productionTasks: stats.productionTasks,
            lowStockItems: stats.lowStockItems,
          },
          recentOrders: ordersRes.orders
            .filter((order) => !order.archived)
            .slice(0, 6),
        } satisfies ShopDataSnapshot);
      }

      const tenantId =
        profile?.type === "staff" ? profile.tenant.id : null;
      const backfillKey = tenantId
        ? `design-library-sync:v1:${tenantId}`
        : null;
      if (
        backfillKey &&
        typeof window !== "undefined" &&
        !window.localStorage.getItem(backfillKey)
      ) {
        try {
          const { result } = await apiBackfillDesignLibrary(token);
          window.localStorage.setItem(backfillKey, "1");
          if (result.ordersTouched > 0) {
            const refreshed = await apiListOrders(token, { archived: "include" });
            setOrders(refreshed.orders);
            setProductionTasks(deriveProductionTasks(refreshed.orders));
            setRecentOrders(
              refreshed.orders.filter((order) => !order.archived).slice(0, 6)
            );
          }
        } catch (backfillErr) {
          console.error("Design library backfill failed:", backfillErr);
        }
      }
    } catch (err) {
      setShopDataError(
        err instanceof Error ? err.message : "Failed to load shop data"
      );
    } finally {
      setShopDataLoading(false);
    }
  }, [profile, getIdToken]);

  const staffSessionKey =
    profile?.type === "staff"
      ? `${profile.tenant.id}:${profile.user.id}`
      : null;
  const [hydratedSession, setHydratedSession] = useState<string | null>(null);
  const refreshShopDataRef = useRef(refreshShopData);
  refreshShopDataRef.current = refreshShopData;

  if (staffSessionKey !== hydratedSession) {
    setHydratedSession(staffSessionKey);
    if (staffSessionKey) {
      const cached = peekViewCache<ShopDataSnapshot>(
        shopCacheKey(staffSessionKey)
      );
      if (cached) {
        setCustomers(cached.customers);
        setOrders(cached.orders);
        setProductionTasks(deriveProductionTasks(cached.orders));
        setMachines(cached.machines);
        setScheduleBlocks(cached.scheduleBlocks);
        setJobRuns(cached.jobRuns);
        setDashboardStats(cached.dashboardStats);
        setRecentOrders(cached.recentOrders);
        setShopDataError(null);
        setShopDataLoading(false);
      } else {
        setCustomers([]);
        setOrders([]);
        setMachines([]);
        setScheduleBlocks([]);
        setJobRuns([]);
        setProductionTasks([]);
        setDashboardStats(null);
        setRecentOrders([]);
        setShopDataError(null);
        setShopDataLoading(true);
      }
    } else if (!user) {
      setCustomers([]);
      setOrders([]);
      setMachines([]);
      setScheduleBlocks([]);
      setJobRuns([]);
      setProductionTasks([]);
      setDashboardStats(null);
      setRecentOrders([]);
      setShopDataError(null);
      setShopDataLoading(false);
    }
  }

  useEffect(() => {
    if (!staffSessionKey) return;
    void refreshShopDataRef.current();
  }, [staffSessionKey]);

  useEffect(() => {
    if (!staffSessionKey || shopDataLoading) return;
    if (customers.length === 0 && orders.length === 0 && !dashboardStats) {
      return;
    }
    const timer = window.setTimeout(() => {
      writeViewCache(shopCacheKey(staffSessionKey), {
        customers,
        orders,
        machines,
        scheduleBlocks,
        jobRuns,
        dashboardStats,
        recentOrders,
      } satisfies ShopDataSnapshot);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    staffSessionKey,
    shopDataLoading,
    customers,
    orders,
    machines,
    scheduleBlocks,
    jobRuns,
    dashboardStats,
    recentOrders,
  ]);

  const applyOrderUpdate = useCallback((order: Order) => {
    setOrders((prev) => {
      const next = prev.map((entry) => (entry.id === order.id ? order : entry));
      setProductionTasks(deriveProductionTasks(next));
      return next;
    });
    setRecentOrders((prev) =>
      prev.map((entry) => (entry.id === order.id ? order : entry))
    );
  }, []);

  const applyOrderUpdates = useCallback((updatedOrders: Order[]) => {
    if (updatedOrders.length === 0) return;
    const byId = new Map(updatedOrders.map((order) => [order.id, order]));
    setOrders((prev) => {
      const next = prev.map((entry) => byId.get(entry.id) ?? entry);
      setProductionTasks(deriveProductionTasks(next));
      return next;
    });
    setRecentOrders((prev) =>
      prev.map((entry) => byId.get(entry.id) ?? entry)
    );
  }, []);

  const refreshScheduleData = useCallback(async (token: string) => {
    const [blocksRes, runsRes] = await Promise.all([
      apiListScheduleBlocks(token),
      apiListJobRuns(token),
    ]);
    setScheduleBlocks(blocksRes.blocks);
    setJobRuns(ensureJobRunsForBlocks(blocksRes.blocks, runsRes.runs));
  }, []);

  const getCustomerById = useCallback(
    (id: string) => customers.find((customer) => customer.id === id),
    [customers]
  );

  const addCustomer = useCallback(
    async (input: NewCustomerInput) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { customer } = await apiCreateCustomer(token, input);
      let saved = customer;
      if (input.website?.trim() || input.brandKit) {
        try {
          const updated = await apiUpdateCustomer(token, customer.id, {
            ...(input.website?.trim() ? { website: input.website.trim() } : {}),
            ...(input.brandKit ? { brandKit: input.brandKit } : {}),
          });
          saved = updated.customer;
        } catch {
          // Logo and accent are already on the new customer. The website and
          // kit are attached when the account update is accepted.
        }
      }
      try {
        await syncCustomerArtwork(token, saved);
      } catch {
        // The account is saved. Artwork can be filed from the customer page.
      }
      setCustomers((prev) =>
        [...prev, saved].sort((a, b) => a.company.localeCompare(b.company))
      );
      return saved;
    },
    [getIdToken]
  );

  const updateCustomer = useCallback(
    async (id: string, updates: CustomerUpdate) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { customer, ordersUpdated = 0 } = await apiUpdateCustomer(
        token,
        id,
        updates
      );
      setCustomers((prev) =>
        prev
          .map((existing) => (existing.id === id ? customer : existing))
          .sort((a, b) => a.company.localeCompare(b.company))
      );
      if (ordersUpdated > 0) await refreshShopData();
      if (updates.logoUrl !== undefined || updates.brandKit !== undefined) {
        try {
          await syncCustomerArtwork(token, customer);
        } catch {
          // Profile changes are saved. Artwork can be filed from the customer page.
        }
      }
      return customer;
    },
    [getIdToken, refreshShopData]
  );

  const uploadCustomerTaxDocument = useCallback(
    async (
      customerId: string,
      payload: {
        name: string;
        kind: import("@/types").CustomerTaxDocument["kind"];
        contentBase64?: string;
        contentType?: string;
        inlineDataUrl?: string;
      }
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const { customer } = await apiUploadCustomerTaxDocument(
        token,
        customerId,
        payload
      );
      setCustomers((prev) =>
        prev
          .map((existing) => (existing.id === customerId ? customer : existing))
          .sort((a, b) => a.company.localeCompare(b.company))
      );
      return customer;
    },
    [getIdToken]
  );

  const deleteCustomerTaxDocument = useCallback(
    async (customerId: string, documentId: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const { customer } = await apiDeleteCustomerTaxDocument(
        token,
        customerId,
        documentId
      );
      setCustomers((prev) =>
        prev
          .map((existing) => (existing.id === customerId ? customer : existing))
          .sort((a, b) => a.company.localeCompare(b.company))
      );
      return customer;
    },
    [getIdToken]
  );

  const uploadCustomerFile = useCallback(
    async (
      customerId: string,
      payload: {
        name: string;
        kind?: import("@/types").CustomerFile["kind"];
        contentBase64?: string;
        contentType?: string;
        inlineDataUrl?: string;
        size?: number;
      }
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const { customer } = await apiUploadCustomerFile(
        token,
        customerId,
        payload
      );
      setCustomers((prev) =>
        prev
          .map((existing) => (existing.id === customerId ? customer : existing))
          .sort((a, b) => a.company.localeCompare(b.company))
      );
      return customer;
    },
    [getIdToken]
  );

  const deleteCustomerFile = useCallback(
    async (customerId: string, fileId: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const { customer } = await apiDeleteCustomerFile(
        token,
        customerId,
        fileId
      );
      setCustomers((prev) =>
        prev
          .map((existing) => (existing.id === customerId ? customer : existing))
          .sort((a, b) => a.company.localeCompare(b.company))
      );
      return customer;
    },
    [getIdToken]
  );

  const archiveCustomer = useCallback(
    async (id: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { customer, archivedOrders } = await apiArchiveCustomer(token, id);
      setCustomers((prev) =>
        prev.map((existing) => (existing.id === id ? customer : existing))
      );
      // The cascade touched orders - reload so archived state is consistent.
      if (archivedOrders > 0) await refreshShopData();
      return archivedOrders;
    },
    [getIdToken, refreshShopData]
  );

  const restoreCustomer = useCallback(
    async (id: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { customer, restoredOrders } = await apiRestoreCustomer(token, id);
      setCustomers((prev) =>
        prev.map((existing) => (existing.id === id ? customer : existing))
      );
      if (restoredOrders > 0) await refreshShopData();
      return restoredOrders;
    },
    [getIdToken, refreshShopData]
  );

  const createOrderFromForm = useCallback(
    async (form: NewOrderFormInput) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiCreateOrderFromForm(token, form);
      setOrders((prev) => {
        const next = [order, ...prev].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setProductionTasks(deriveProductionTasks(next));
        return next;
      });
      setCustomers((prev) =>
        prev.map((customer) =>
          customer.id === order.customerId
            ? {
                ...customer,
                totalOrders: customer.totalOrders + 1,
                lifetimeValue: customer.lifetimeValue + order.total,
              }
            : customer
        )
      );
      setRecentOrders((prev) => [order, ...prev].slice(0, 5));
      setDashboardStats((prev) =>
        prev
          ? {
              ...prev,
              activeOrders:
                order.status === "approved" ||
                order.status === "in_production" ||
                order.status === "ready_to_ship"
                  ? prev.activeOrders + 1
                  : prev.activeOrders,
            }
          : prev
      );
      return order;
    },
    [getIdToken]
  );

  const addOrder = useCallback((order: Order) => {
    setOrders((prev) => [...prev, order]);
    setCustomers((prev) =>
      prev.map((customer) =>
        customer.id === order.customerId
          ? {
              ...customer,
              totalOrders: customer.totalOrders + 1,
              lifetimeValue: customer.lifetimeValue + order.total,
            }
          : customer
      )
    );
    return order;
  }, []);

  const addMachine = useCallback(
    async (machine: Omit<Machine, "id">) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { machine: saved } = await apiCreateMachine(token, machine);
      setMachines((prev) => [...prev, saved]);
    },
    [getIdToken]
  );

  const updateMachine = useCallback(
    async (id: string, machine: Omit<Machine, "id">) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { machine: saved } = await apiUpdateMachine(token, id, machine);
      setMachines((prev) =>
        prev.map((entry) => (entry.id === id ? saved : entry))
      );
    },
    [getIdToken]
  );

  const deleteMachine = useCallback(
    async (id: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      await apiDeleteMachine(token, id);
      setMachines((prev) => prev.filter((entry) => entry.id !== id));
      setScheduleBlocks((prev) => prev.filter((block) => block.machineId !== id));
      setJobRuns((prev) => prev.filter((run) => run.machineId !== id));
    },
    [getIdToken]
  );

  const addScheduleBlock = useCallback(
    async (block: Omit<ScheduleBlock, "id">) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { block: saved, order } = await apiCreateScheduleBlock(token, block);
      setScheduleBlocks((prev) => [...prev, saved]);
      setJobRuns((prev) => [
        ...prev,
        {
          id: `run-${saved.id}`,
          scheduleBlockId: saved.id,
          machineId: saved.machineId,
          status: "upcoming",
          notes: [],
        },
      ]);
      if (order) {
        applyOrderUpdate(order);
      }
      await refreshCalendarData();
    },
    [getIdToken, applyOrderUpdate, refreshCalendarData]
  );

  const updateScheduleBlock = useCallback(
    async (id: string, block: Omit<ScheduleBlock, "id">) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const optimistic: ScheduleBlock = { ...block, id };
      let previous: ScheduleBlock | undefined;
      setScheduleBlocks((prev) => {
        previous = prev.find((entry) => entry.id === id);
        return prev.map((entry) => (entry.id === id ? optimistic : entry));
      });
      setJobRuns((prev) =>
        prev.map((run) =>
          run.scheduleBlockId === id
            ? { ...run, machineId: block.machineId }
            : run
        )
      );

      try {
        const { block: saved, order } = await apiUpdateScheduleBlock(
          token,
          id,
          block
        );
        setScheduleBlocks((prev) =>
          prev.map((entry) => (entry.id === id ? saved : entry))
        );
        setJobRuns((prev) =>
          prev.map((run) =>
            run.scheduleBlockId === id
              ? { ...run, machineId: saved.machineId }
              : run
          )
        );
        if (order) {
          applyOrderUpdate(order);
        }
        void refreshCalendarData();
      } catch (err) {
        if (previous) {
          const rollback = previous;
          setScheduleBlocks((prev) =>
            prev.map((entry) => (entry.id === id ? rollback : entry))
          );
          setJobRuns((prev) =>
            prev.map((run) =>
              run.scheduleBlockId === id
                ? { ...run, machineId: rollback.machineId }
                : run
            )
          );
        }
        throw err;
      }
    },
    [getIdToken, applyOrderUpdate, refreshCalendarData]
  );

  const removeScheduleBlock = useCallback(
    async (id: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiDeleteScheduleBlock(token, id);
      setScheduleBlocks((prev) => prev.filter((block) => block.id !== id));
      setJobRuns((prev) => prev.filter((run) => run.scheduleBlockId !== id));
      if (order) {
        applyOrderUpdate(order);
      }
      await refreshCalendarData();
    },
    [getIdToken, applyOrderUpdate, refreshCalendarData]
  );

  const getJobRun = useCallback(
    (scheduleBlockId: string) => getRunForBlock(jobRuns, scheduleBlockId),
    [jobRuns]
  );

  const scanAndStartJob = useCallback(
    async (machineId: string, barcode: string) => {
      const token = await getIdToken();
      if (!token) {
        return { ok: false as const, error: "Not signed in" };
      }

      try {
        const { run } = await apiScanAndStartJob(token, { machineId, barcode });
        setJobRuns((prev) =>
          prev.map((entry) => (entry.id === run.id ? run : entry))
        );
        return { ok: true as const, run };
      } catch (err) {
        return {
          ok: false as const,
          error: err instanceof Error ? err.message : "Could not start event",
        };
      }
    },
    [getIdToken]
  );

  const updateJobRun = useCallback((run: StationJobRun) => {
    setJobRuns((prev) =>
      prev.map((entry) => (entry.id === run.id ? run : entry))
    );
  }, []);

  const pauseJobRun = useCallback(
    async (runId: string) => {
      const token = await getIdToken();
      if (!token) return;
      const { run } = await apiUpdateJobRunStatus(token, runId, "paused");
      updateJobRun(run);
    },
    [getIdToken, updateJobRun]
  );

  const startJobRun = useCallback(
    async (runId: string) => {
      const token = await getIdToken();
      if (!token) return;
      const { run } = await apiUpdateJobRunStatus(token, runId, "running");
      updateJobRun(run);
    },
    [getIdToken, updateJobRun]
  );

  const resumeJobRun = useCallback(
    async (runId: string) => {
      const token = await getIdToken();
      if (!token) return;
      const { run } = await apiUpdateJobRunStatus(token, runId, "running");
      updateJobRun(run);
    },
    [getIdToken, updateJobRun]
  );

  const finishJobRun = useCallback(
    async (runId: string) => {
      const token = await getIdToken();
      if (!token) return;
      const { run } = await apiUpdateJobRunStatus(token, runId, "finished");
      updateJobRun(run);

      // Mirror completion onto the production event workflow so Floor + Workflow agree.
      const block = scheduleBlocks.find(
        (entry) => entry.id === run.scheduleBlockId
      );
      if (block) {
        const order = orders.find((entry) => entry.id === block.orderId);
        const job = order?.jobs.find((entry) => entry.id === block.jobId);
        const imprint = job?.imprints.find(
          (entry) => entry.id === block.imprintId
        );
        if (imprint && imprint.workflow?.status !== "completed") {
          const { order: updatedOrder } = await apiUpdateProductionEventWorkflow(
            token,
            block.orderId,
            block.jobId,
            block.imprintId,
            { status: "completed" }
          );
          applyOrderUpdate(updatedOrder);
        }
      }
    },
    [getIdToken, updateJobRun, scheduleBlocks, orders, applyOrderUpdate]
  );

  const cancelJobRun = useCallback(
    async (runId: string) => {
      const token = await getIdToken();
      if (!token) return;
      const { run } = await apiUpdateJobRunStatus(token, runId, "cancelled");
      updateJobRun(run);
    },
    [getIdToken, updateJobRun]
  );

  const addJobRunNote = useCallback(
    async (runId: string, content: string, author = "Floor") => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const token = await getIdToken();
      if (!token) return;
      const { run } = await apiAddJobRunNote(token, runId, trimmed, author);
      updateJobRun(run);
    },
    [getIdToken, updateJobRun]
  );

  const getOrderById = useCallback(
    (id: string) => orders.find((o) => o.id === id),
    [orders]
  );

  const getOrdersByCustomerId = useCallback(
    (customerId: string) =>
      orders
        .filter((o) => o.customerId === customerId)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [orders]
  );

  const createReorderFromOrder = useCallback(
    async (sourceOrderId: string): Promise<{ id: string; number: string } | null> => {
      const token = await getIdToken();
      if (!token) return null;

      const { id, number, order } = await apiReorderOrder(token, sourceOrderId);
      setOrders((prev) => {
        const next = [order, ...prev].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setProductionTasks(deriveProductionTasks(next));
        return next;
      });
      return { id, number };
    },
    [getIdToken]
  );

  const archiveOrder = useCallback(
    async (orderId: string, options?: { includeOrderData?: boolean }) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiArchiveOrder(token, orderId, options);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const bulkArchiveOrders = useCallback(
    async (orderIds: string[], options?: { includeOrderData?: boolean }) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to archive orders.");
      }

      const result = await apiBulkArchiveOrders(token, orderIds, options);
      applyOrderUpdates(result.orders);
      return {
        archivedCount: result.archivedCount,
        requestedCount: result.requestedCount,
        errors: result.errors,
      };
    },
    [getIdToken, applyOrderUpdates]
  );

  const restoreOrder = useCallback(
    async (orderId: string) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiRestoreOrder(token, orderId);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const addProductionJob = useCallback(
    async (orderId: string, job: Job) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      setOrders((prev) => {
        const existing = prev.find((entry) => entry.id === orderId);
        if (!existing) return prev;

        const optimistic: Order = {
          ...existing,
          jobs: [...(existing.jobs ?? []), job],
        };
        const next = prev.map((entry) =>
          entry.id === orderId ? optimistic : entry
        );
        setProductionTasks(deriveProductionTasks(next));
        return next;
      });

      try {
        const { order } = await apiAddProductionJob(token, orderId, job);
        applyOrderUpdate(order);
      } catch (err) {
        try {
          const { order } = await apiGetOrder(token, orderId);
          applyOrderUpdate(order);
        } catch {
          setOrders((prev) => {
            const existing = prev.find((entry) => entry.id === orderId);
            if (!existing) return prev;

            const reverted: Order = {
              ...existing,
              jobs: (existing.jobs ?? []).filter((entry) => entry.id !== job.id),
            };
            const next = prev.map((entry) =>
              entry.id === orderId ? reverted : entry
            );
            setProductionTasks(deriveProductionTasks(next));
            return next;
          });
        }
        throw err;
      }
    },
    [getIdToken, applyOrderUpdate]
  );

  const removeProductionJob = useCallback(
    async (orderId: string, jobId: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiRemoveProductionJob(token, orderId, jobId);
      applyOrderUpdate(order);
      await refreshScheduleData(token);
    },
    [getIdToken, applyOrderUpdate, refreshScheduleData]
  );

  const updateProductionJobLineItems = useCallback(
    async (
      orderId: string,
      jobId: string,
      lineItemIds: string[],
      blankAssignments?: Array<{ lineItemId: string; sizes?: string[] }>
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const existing = orders.find((entry) => entry.id === orderId);
      if (!existing) throw new Error("Order not found");

      const job = existing.jobs.find((entry) => entry.id === jobId);
      if (!job) {
        throw new Error("Production event not found");
      }

      const validIds = new Set(existing.lineItems.map((item) => item.id));
      const nextIds = [
        ...new Set(lineItemIds.filter((id) => validIds.has(id))),
      ];
      if (nextIds.length === 0 && existing.lineItems.length > 0) {
        throw new Error("Select at least one blank for this decoration event");
      }

      const nextJob = { ...job };
      if (nextIds.length) nextJob.lineItemIds = nextIds;
      else delete nextJob.lineItemIds;
      if (blankAssignments !== undefined) {
        if (blankAssignments.length) {
          nextJob.blankAssignments = blankAssignments;
        } else {
          delete nextJob.blankAssignments;
        }
      }

      const nextJobs = existing.jobs.map((entry) =>
        entry.id === jobId ? nextJob : entry
      );

      // Optimistic local update so checkboxes don't snap back while saving.
      applyOrderUpdate({ ...existing, jobs: nextJobs });

      try {
        try {
          const { order } = await apiUpdateProductionJobLineItems(
            token,
            orderId,
            jobId,
            nextIds,
            blankAssignments
          );
          applyOrderUpdate(order);
        } catch {
          // Dedicated function may not be deployed yet — use updateOrder.
          const { order } = await apiUpdateOrder(token, orderId, {
            jobs: nextJobs,
          });
          applyOrderUpdate(order);
        }
      } catch (err) {
        applyOrderUpdate(existing);
        throw err;
      }
    },
    [getIdToken, applyOrderUpdate, orders]
  );

  const getOrderMessages = useCallback(
    (orderId: string): Message[] =>
      orders.find((o) => o.id === orderId)?.messages ?? [],
    [orders]
  );

  const sendOrderMessage = useCallback(
    async (orderId: string, content: string, author = "Shop") => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiSendOrderMessage(token, orderId, trimmed, author);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const setArtworkStatus = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      status: ArtworkFile["status"],
      options?: {
        message?: string;
        messageRole?: "staff" | "customer";
        notifyOrderMessage?: boolean;
        assigneeId?: string | null;
        clearAssignee?: boolean;
        dueAt?: string | null;
        clearDueAt?: boolean;
      }
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiSetArtworkStatus(
        token,
        orderId,
        jobId,
        imprintId,
        status,
        options
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const addArtworkProofNote = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      message: string,
      options?: { notifyOrderMessage?: boolean }
    ) => {
      const trimmed = message.trim();
      if (!trimmed) return;

      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiAddArtworkProofNote(
        token,
        orderId,
        jobId,
        imprintId,
        trimmed,
        options
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const approveOrderEstimate = useCallback(
    async (orderId: string) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiApproveOrderEstimate(token, orderId);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateProductionEventWorkflow = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      workflow: ProductionEventWorkflow
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateProductionEventWorkflow(
        token,
        orderId,
        jobId,
        imprintId,
        workflow
      );
      applyOrderUpdate(order);

      // Keep the floor / station run in sync when an event is marked completed.
      if (workflow.status === "completed") {
        const block = scheduleBlocks.find(
          (entry) =>
            entry.orderId === orderId &&
            entry.jobId === jobId &&
            entry.imprintId === imprintId
        );
        const run = block
          ? getRunForBlock(jobRuns, block.id)
          : undefined;
        if (
          run &&
          run.status !== "finished" &&
          run.status !== "cancelled"
        ) {
          const { run: updated } = await apiUpdateJobRunStatus(
            token,
            run.id,
            "finished"
          );
          updateJobRun(updated);
        }
      }
    },
    [getIdToken, applyOrderUpdate, scheduleBlocks, jobRuns, updateJobRun]
  );

  const uploadArtworkVersion = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      fileName: string,
      mockupLabel?: string,
      kind: OrderFileKind = "production_art",
      previewUrl?: string
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUploadArtworkVersion(
        token,
        orderId,
        jobId,
        imprintId,
        fileName,
        mockupLabel,
        kind,
        previewUrl
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const addProofSlide = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      payload: { fileName: string; previewUrl?: string; label?: string }
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiAddProofSlide(
        token,
        orderId,
        jobId,
        imprintId,
        payload
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateImprintDesignMockup = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      designMockup: import("@/types").OrderDesignMockup,
      options?: {
        attachToProof?: boolean;
        proofLabel?: string;
        proofPreviewUrl?: string;
      }
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiUpdateImprintDesignMockup(
        token,
        orderId,
        jobId,
        imprintId,
        designMockup,
        options
      );
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateProofSlides = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      payload: {
        orderedIds?: string[];
        slides?: { id: string; label?: string }[];
        removeIds?: string[];
      }
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateProofSlides(
        token,
        orderId,
        jobId,
        imprintId,
        payload
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderGarments = useCallback(
    async (
      orderId: string,
      garments: import("@/types").OrderGarments
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateOrderGarments(token, orderId, garments);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderMaterials = useCallback(
    async (
      orderId: string,
      materials: import("@/types").OrderMaterials
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiUpdateOrderMaterials(token, orderId, materials);
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderProducedGoods = useCallback(
    async (
      orderId: string,
      producedGoods: import("@/types").OrderProducedGoods
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiUpdateOrderProducedGoods(
        token,
        orderId,
        producedGoods
      );
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const createDesignFromImprint = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      name?: string
    ) => {
      const token = await getIdToken();
      if (!token) return null;

      const { design } = await apiCreateDesignFromImprint(token, {
        orderId,
        jobId,
        imprintId,
        name,
      });
      return design;
    },
    [getIdToken]
  );

  const applyDesignToOrder = useCallback(
    async (
      designId: string,
      orderId: string,
      jobId: string,
      imprintId: string
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiApplyDesignToOrder(token, {
        designId,
        orderId,
        jobId,
        imprintId,
      });
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const addOrderFile = useCallback(
    async (orderId: string, file: Omit<OrderFile, "id" | "uploadedAt">) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiAddOrderFile(token, orderId, file);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const uploadOrderFile = useCallback(
    async (
      orderId: string,
      payload: {
        name: string;
        kind: OrderFile["kind"];
        uploadedBy: string;
        contentBase64: string;
        contentType: string;
        notes?: string;
        jobId?: string;
        imprintId?: string;
      }
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUploadOrderFile(token, orderId, payload);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderFile = useCallback(
    async (
      orderId: string,
      fileId: string,
      updates: {
        kind?: OrderFile["kind"];
        kinds?: OrderFile["kind"][];
        notes?: string | null;
      }
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateOrderFile(
        token,
        orderId,
        fileId,
        updates
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const deleteOrderFile = useCallback(
    async (orderId: string, fileId: string) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiDeleteOrderFile(token, orderId, fileId);
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const addInternalNote = useCallback(
    async (
      orderId: string,
      content: string,
      author = "Shop",
      options?: {
        targetDepartment?: import("@/lib/departments").DepartmentSlug | null;
      }
    ) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiAddOrderInternalNote(
        token,
        orderId,
        trimmed,
        author,
        options
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const acknowledgeInternalNotes = useCallback(
    async (items: Array<{ orderId: string; noteId: string }>) => {
      if (!items.length) return;
      const token = await getIdToken();
      if (!token) return;
      const { orders: updatedOrders } = await apiAcknowledgeOrderInternalNotes(
        token,
        items
      );
      applyOrderUpdates(updatedOrders);
    },
    [getIdToken, applyOrderUpdates]
  );

  const sendProofToCustomer = useCallback(
    async (orderId: string, jobId: string, imprintId: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("You need to be signed in to send proofs.");

      const { order, email } = await apiSendProofToCustomer(
        token,
        orderId,
        jobId,
        imprintId
      );
      applyOrderUpdate(order);
      return email;
    },
    [getIdToken, applyOrderUpdate]
  );

  const sendProofsAndEstimate = useCallback(
    async (
      orderId: string,
      options?: {
        includeEstimate?: boolean;
        proofs?: Array<{ jobId: string; imprintId: string }>;
        techPacks?: Array<{ fileId: string }>;
        estimateNotes?: string | null;
        to?: string[];
        cc?: string[];
        subject?: string;
        message?: string;
        recipientName?: string;
      }
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("You need to be signed in to send proofs.");

      const { order, email } = await apiSendProofsAndEstimate(
        token,
        orderId,
        options
      );
      applyOrderUpdate(order);
      return email;
    },
    [getIdToken, applyOrderUpdate]
  );

  const previewOrderDocument = useCallback(
    async (
      orderId: string,
      scope: OrderDocumentScope = "all",
      selection?: {
        includeEstimate?: boolean;
        proofs?: Array<{ jobId: string; imprintId: string }>;
        techPacks?: Array<{ fileId: string }>;
        invoiceNotes?: string | null;
        estimateNotes?: string | null;
        paymentSelection?: {
          includeStripe?: boolean;
          includeQuickBooks?: boolean;
          methodIds?: string[];
        };
      }
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("You need to be signed in to preview documents.");

      return apiPreviewOrderDocument(token, orderId, scope, selection);
    },
    [getIdToken]
  );

  const previewOrderEmail = useCallback(
    async (
      orderId: string,
      options: {
        variant: OrderEmailPreviewVariant;
        includeEstimate?: boolean;
        proofs?: Array<{ jobId: string; imprintId: string }>;
        techPacks?: Array<{ fileId: string }>;
        estimateNotes?: string | null;
        invoiceNotes?: string | null;
        subject?: string;
        message?: string;
        recipientName?: string;
      }
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("You need to be signed in to preview emails.");

      return apiPreviewOrderEmail(token, orderId, options);
    },
    [getIdToken]
  );

  const sendInvoice = useCallback(
    async (
      orderId: string,
      options?: {
        to?: string[];
        cc?: string[];
        subject?: string;
        message?: string;
        recipientName?: string;
        invoiceNotes?: string | null;
        proofs?: Array<{ jobId: string; imprintId: string }>;
        techPacks?: Array<{ fileId: string }>;
        paymentSelection?: {
          includeStripe?: boolean;
          includeQuickBooks?: boolean;
          methodIds?: string[];
        };
      }
    ) => {
      const token = await getIdToken();
      if (!token) throw new Error("You need to be signed in to send invoices.");

      const { order, email } = await apiSendInvoice(token, orderId, options);
      applyOrderUpdate(order);
      return email;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: Order["status"]) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateOrder(token, orderId, { status });
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderPayment = useCallback(
    async (
      orderId: string,
      payment: {
        paid: number;
        balance: number;
        method?: string;
        note?: string;
      }
    ) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to record a payment.");
      }

      const { order } = await apiUpdateOrder(token, orderId, {
        paid: payment.paid,
        balance: payment.balance,
        ...(payment.method ? { paymentMethod: payment.method } : {}),
        ...(payment.note ? { paymentNote: payment.note } : {}),
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const recordInvoicePayments = useCallback(
    async (input: {
      payments: Array<{ orderId: string; amount?: number }>;
      method: string;
      note?: string;
      syncQuickBooks?: boolean;
    }) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to record a payment.");
      }
      const result = await apiRecordInvoicePayments(token, input);
      applyOrderUpdates(result.orders || []);
      return result.orders || [];
    },
    [getIdToken, applyOrderUpdates]
  );

  const setOrderRush = useCallback(
    async (orderId: string, rush: boolean) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateOrder(token, orderId, { rush });
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderCustomLabel = useCallback(
    async (orderId: string, customLabel: string) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update the order name.");
      }

      const trimmed = customLabel.trim();
      const { order } = await apiUpdateOrder(token, orderId, {
        customLabel: trimmed,
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderCustomerPoNumber = useCallback(
    async (orderId: string, customerPoNumber: string) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update the PO number.");
      }

      const trimmed = customerPoNumber.trim();
      const { order } = await apiUpdateOrder(token, orderId, {
        customerPoNumber: trimmed || null,
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderDesignCode = useCallback(
    async (orderId: string, designCode: string) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update the design code.");
      }

      const { order } = await apiUpdateOrder(token, orderId, {
        designCode: designCode.trim() || null,
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderEndBusiness = useCallback(
    async (orderId: string, subCustomerId: string | null) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update the end business.");
      }

      const { order } = await apiUpdateOrder(token, orderId, {
        subCustomerId: subCustomerId ?? "",
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderSalesRep = useCallback(
    async (orderId: string, salesRepId: string | null) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update the sales rep.");
      }

      const { order } = await apiUpdateOrder(token, orderId, {
        salesRepId: salesRepId ?? "",
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderAddresses = useCallback(
    async (
      orderId: string,
      addresses: {
        billTo?: import("@/types").OrderAddressSelection | null;
        shipTo?: import("@/types").OrderAddressSelection | null;
      }
    ) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update order addresses.");
      }

      const { order } = await apiUpdateOrder(token, orderId, {
        billTo: addresses.billTo ?? null,
        shipTo: addresses.shipTo ?? null,
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderDates = useCallback(
    async (
      orderId: string,
      dates: {
        orderDate?: string | null;
        shipDate?: string | null;
        inHandsDate?: string | null;
      }
    ) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update order dates.");
      }

      const { order } = await apiUpdateOrder(token, orderId, {
        orderDate: dates.orderDate ?? null,
        shipDate: dates.shipDate ?? null,
        inHandsDate: dates.inHandsDate ?? null,
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderPaymentTerms = useCallback(
    async (
      orderId: string,
      terms: {
        paymentTermsLabel?: string | null;
        paymentTermsDays?: number | null;
      }
    ) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update payment terms.");
      }

      const { order } = await apiUpdateOrder(token, orderId, {
        paymentTermsLabel: terms.paymentTermsLabel ?? null,
        paymentTermsDays: terms.paymentTermsDays ?? null,
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderProductionRun = useCallback(
    async (
      orderId: string,
      linkedOrderIds: string[],
      eventGangs?: Array<{
        id?: string;
        members: Array<{
          orderId: string;
          jobId: string;
          imprintId: string;
        }>;
      }>
    ) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update a multi-job run.");
      }
      const result = await apiUpdateOrderProductionRun(
        token,
        orderId,
        linkedOrderIds,
        eventGangs
      );
      setOrders((current) => mergeOrdersFromServer(current, result.orders));
      return result.order;
    },
    [getIdToken]
  );

  const updateOrderEstimatePricing = useCallback(
    async (
      orderId: string,
      updates: {
        selectedRateSheetId?: string | null;
        estimateOneTimeRateSheet?: import("@/types").OrderOneTimeRateSheet | null;
        estimateStaffNote?: string | null;
        estimateAdjustments?: OrderEstimateAdjustment[];
        excludedContractFeeIds?: string[];
        paymentSurcharge?: import("@/types").OrderPaymentSurcharge | null;
        taxEnabled?: boolean;
        taxRate?: number;
      }
    ) => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("You must be signed in to update pricing.");
      }

      const { order } = await apiUpdateOrder(token, orderId, updates);
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderShipments = useCallback(
    async (
      orderId: string,
      shipments: import("@/types").Shipment[],
      shipping?: import("@/types").OrderShippingSettings
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateOrder(token, orderId, {
        shipments,
        shipping,
      });
      applyOrderUpdate(order);
      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateOrderLineItem = useCallback(
    async (orderId: string, lineItemId: string, lineItem: LineItem) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const previous = orders
        .find((entry) => entry.id === orderId)
        ?.lineItems.find((entry) => entry.id === lineItemId);
      const garmentChanged =
        !previous ||
        garmentFingerprint(previous) !== garmentFingerprint(lineItem);

      const { order } = await apiUpdateOrderLineItem(
        token,
        orderId,
        lineItemId,
        lineItem
      );
      applyOrderUpdate(order);

      // Background-warm Design blanks so returning to the Design tab shows the
      // new color/model instead of a stale cached garment.
      if (garmentChanged) {
        const updated =
          order.lineItems.find((entry) => entry.id === lineItemId) ?? lineItem;
        void refreshOrderLineItemDesignBlanks(token, orderId, updated);
      }

      return order;
    },
    [getIdToken, applyOrderUpdate, orders]
  );

  const addOrderLineItem = useCallback(
    async (orderId: string, lineItem?: LineItem) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiAddOrderLineItem(token, orderId, lineItem);
      applyOrderUpdate(order);

      const added = lineItem?.id
        ? order.lineItems.find((entry) => entry.id === lineItem.id)
        : order.lineItems[order.lineItems.length - 1];
      if (added) {
        void refreshOrderLineItemDesignBlanks(token, orderId, added);
      }

      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const removeOrderLineItem = useCallback(
    async (orderId: string, lineItemId: string) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");

      const { order } = await apiRemoveOrderLineItem(token, orderId, lineItemId);
      applyOrderUpdate(order);
      invalidateOrderLineItemDesignCaches(orderId, lineItemId);

      return order;
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateImprintNotes = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      notes: ImprintProductionNotes
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateImprintNotes(
        token,
        orderId,
        jobId,
        imprintId,
        notes
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateImprintCustomLabel = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      customLabel: string
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateImprintCustomLabel(
        token,
        orderId,
        jobId,
        imprintId,
        customLabel
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateImprintSpecs = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      patch: {
        decoration?: string;
        locationKey?: string;
        label?: string;
        customLabel?: string | null;
        designCode?: string | null;
        isLegacy?: boolean;
        subcontract?: import("@/types").SubcontractDetails | null;
      }
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateImprintSpecs(
        token,
        orderId,
        jobId,
        imprintId,
        patch
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const duplicateOrderImprint = useCallback(
    async (orderId: string, jobId: string, imprintId: string) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiDuplicateOrderImprint(
        token,
        orderId,
        jobId,
        imprintId
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const updateImprintInkColors = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      inkColors: ImprintInkColor[]
    ) => {
      const token = await getIdToken();
      if (!token) return;

      const { order } = await apiUpdateImprintInkColors(
        token,
        orderId,
        jobId,
        imprintId,
        inkColors
      );
      applyOrderUpdate(order);
    },
    [getIdToken, applyOrderUpdate]
  );

  const linkImprintArtworkFromFile = useCallback(
    async (
      orderId: string,
      jobId: string,
      imprintId: string,
      fileId: string | null
    ) => {
      if (!fileId) return;

      const order = orders.find((entry) => entry.id === orderId);
      const file = order?.files?.find((entry) => entry.id === fileId);
      if (!order || !file) return;

      const updatedJobs = order.jobs.map((job) =>
        job.id !== jobId
          ? job
          : {
              ...job,
              imprints: job.imprints.map((imprint) => {
                if (imprint.id !== imprintId) return imprint;
                const previous = imprint.artwork;
                return {
                  ...imprint,
                  artwork: {
                    ...previous,
                    id: `art-${Date.now()}`,
                    name: file.name,
                    version:
                      previous.name === file.name
                        ? previous.version
                        : previous.version + 1,
                    status: "pending" as const,
                    uploadedAt: new Date().toISOString(),
                    uploadedBy: file.uploadedBy,
                    kind: file.kind,
                    history: previous.name
                      ? [
                          ...(previous.history ?? []),
                          {
                            id: previous.id,
                            name: previous.name,
                            version: previous.version,
                            uploadedAt: previous.uploadedAt,
                            uploadedBy: previous.uploadedBy ?? "Shop",
                            mockupLabel: previous.mockupLabel,
                          },
                        ]
                      : previous.history,
                  },
                };
              }),
            }
      );

      const updatedFiles = (order.files ?? []).map((orderFile) =>
        orderFile.id === fileId
          ? { ...orderFile, jobId, imprintId }
          : orderFile
      );

      const token = await getIdToken();
      if (!token) return;

      const { order: saved } = await apiUpdateOrder(token, orderId, {
        jobs: updatedJobs,
        files: updatedFiles,
      });
      applyOrderUpdate(saved);
    },
    [orders, getIdToken, applyOrderUpdate]
  );

  const updateProductionTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      const eventRef = parseProductionEventTaskId(taskId);
      if (eventRef) {
        const token = await getIdToken();
        if (!token) return;

        const { order } = await apiUpdateProductionEventWorkflow(
          token,
          eventRef.orderId,
          eventRef.jobId,
          eventRef.imprintId,
          { status: boardStatusToWorkflow(status) }
        );
        applyOrderUpdate(order);
        return;
      }

      const order = orders.find((entry) =>
        entry.jobs.some((job) => job.tasks?.some((task) => task.id === taskId))
      );
      if (!order) return;

      const updatedJobs = order.jobs.map((job) => ({
        ...job,
        tasks: job.tasks?.map((task) =>
          task.id === taskId ? { ...task, status } : task
        ),
      }));

      const token = await getIdToken();
      if (!token) return;

      const { order: saved } = await apiUpdateOrder(token, order.id, {
        jobs: updatedJobs,
      });
      applyOrderUpdate(saved);
    },
    [orders, getIdToken, applyOrderUpdate]
  );

  const productionBoardTasks = useMemo(
    () =>
      buildProductionBoardTasks({
        orders: activeOrders,
        scheduleBlocks: activeScheduleBlocks,
        jobRuns,
        includeCompleted: true,
      }),
    [activeOrders, activeScheduleBlocks, jobRuns]
  );

  const getMachineById = useCallback(
    (id: string) => machines.find((m) => m.id === id),
    [machines]
  );

  const reportMachineIssue = useCallback(
    async ({
      machineId,
      issueType,
      message,
      takeOffline,
    }: {
      machineId: string;
      issueType: MachineIssueType;
      message: string;
      takeOffline: boolean;
    }) => {
      const token = await getIdToken();
      if (!token) return;

      const now = new Date().toISOString();
      const report: MachineIssueReport = {
        id: `issue-${Date.now()}`,
        machineId,
        issueType,
        message,
        reportedAt: now,
        takeOffline,
      };
      setIssueReports((prev) => [report, ...prev].slice(0, 50));

      const { machine } = await apiReportMachineIssue(token, {
        machineId,
        issueType,
        message,
        takeOffline,
      });
      setMachines((prev) =>
        prev.map((entry) => (entry.id === machine.id ? machine : entry))
      );
    },
    [getIdToken]
  );

  const setMachineOnline = useCallback(
    async (machineId: string, note?: string) => {
      const token = await getIdToken();
      if (!token) return;

      const { machine } = await apiSetMachineOnline(token, machineId, note);
      setMachines((prev) =>
        prev.map((entry) => (entry.id === machine.id ? machine : entry))
      );
    },
    [getIdToken]
  );

  const value = useMemo(
    () => ({
      customers,
      getCustomerById,
      addCustomer,
      updateCustomer,
      uploadCustomerTaxDocument,
      deleteCustomerTaxDocument,
      uploadCustomerFile,
      deleteCustomerFile,
      archiveCustomer,
      restoreCustomer,
      createOrderFromForm,
      addOrder,
      orders,
      activeOrders,
      dashboardStats,
      recentOrders,
      shopDataLoading,
      shopDataError,
      refreshShopData,
      refreshCalendarData,
      getOrderById,
      getOrdersByCustomerId,
      createReorderFromOrder,
      archiveOrder,
      bulkArchiveOrders,
      restoreOrder,
      addProductionJob,
      removeProductionJob,
      updateProductionJobLineItems,
      machines,
      scheduleBlocks,
      activeScheduleBlocks,
      addMachine,
      updateMachine,
      deleteMachine,
      addScheduleBlock,
      updateScheduleBlock,
      removeScheduleBlock,
      getMachineById,
      issueReports,
      reportMachineIssue,
      setMachineOnline,
      jobRuns,
      getJobRun,
      scanAndStartJob,
      pauseJobRun,
      startJobRun,
      resumeJobRun,
      finishJobRun,
      cancelJobRun,
      addJobRunNote,
      getOrderMessages,
      sendOrderMessage,
      setArtworkStatus,
      addArtworkProofNote,
      approveOrderEstimate,
      uploadArtworkVersion,
      addProofSlide,
      updateImprintDesignMockup,
      updateProofSlides,
      updateOrderGarments,
      updateOrderMaterials,
      updateOrderProducedGoods,
      createDesignFromImprint,
      applyDesignToOrder,
      addOrderFile,
      uploadOrderFile,
      updateOrderFile,
      deleteOrderFile,
      addInternalNote,
      acknowledgeInternalNotes,
      sendProofToCustomer,
      sendProofsAndEstimate,
      sendInvoice,
      previewOrderDocument,
      previewOrderEmail,
      updateOrderStatus,
      updateOrderPayment,
      recordInvoicePayments,
      setOrderRush,
      updateOrderCustomLabel,
      updateOrderCustomerPoNumber,
      updateOrderDesignCode,
      updateOrderEndBusiness,
      updateOrderSalesRep,
      updateOrderAddresses,
      updateOrderDates,
      updateOrderPaymentTerms,
      updateOrderProductionRun,
      updateOrderEstimatePricing,
      updateOrderShipments,
      updateOrderLineItem,
      addOrderLineItem,
      removeOrderLineItem,
      updateImprintNotes,
      updateImprintCustomLabel,
      updateImprintSpecs,
      duplicateOrderImprint,
      updateImprintInkColors,
      linkImprintArtworkFromFile,
      productionTasks,
      productionBoardTasks,
      updateProductionTaskStatus,
      updateProductionEventWorkflow,
    }),
    [
      customers,
      getCustomerById,
      addCustomer,
      updateCustomer,
      uploadCustomerTaxDocument,
      deleteCustomerTaxDocument,
      uploadCustomerFile,
      deleteCustomerFile,
      archiveCustomer,
      restoreCustomer,
      createOrderFromForm,
      addOrder,
      orders,
      activeOrders,
      dashboardStats,
      recentOrders,
      shopDataLoading,
      shopDataError,
      refreshShopData,
      refreshCalendarData,
      getOrderById,
      getOrdersByCustomerId,
      createReorderFromOrder,
      archiveOrder,
      bulkArchiveOrders,
      restoreOrder,
      addProductionJob,
      removeProductionJob,
      updateProductionJobLineItems,
      machines,
      scheduleBlocks,
      activeScheduleBlocks,
      addMachine,
      updateMachine,
      deleteMachine,
      addScheduleBlock,
      updateScheduleBlock,
      removeScheduleBlock,
      getMachineById,
      issueReports,
      reportMachineIssue,
      setMachineOnline,
      jobRuns,
      getJobRun,
      scanAndStartJob,
      pauseJobRun,
      startJobRun,
      resumeJobRun,
      finishJobRun,
      cancelJobRun,
      addJobRunNote,
      getOrderMessages,
      sendOrderMessage,
      setArtworkStatus,
      addArtworkProofNote,
      approveOrderEstimate,
      uploadArtworkVersion,
      addProofSlide,
      updateImprintDesignMockup,
      updateProofSlides,
      updateOrderGarments,
      updateOrderMaterials,
      updateOrderProducedGoods,
      createDesignFromImprint,
      applyDesignToOrder,
      addOrderFile,
      uploadOrderFile,
      updateOrderFile,
      deleteOrderFile,
      addInternalNote,
      acknowledgeInternalNotes,
      sendProofToCustomer,
      sendProofsAndEstimate,
      sendInvoice,
      previewOrderDocument,
      previewOrderEmail,
      updateOrderStatus,
      updateOrderPayment,
      recordInvoicePayments,
      setOrderRush,
      updateOrderCustomLabel,
      updateOrderCustomerPoNumber,
      updateOrderDesignCode,
      updateOrderEndBusiness,
      updateOrderSalesRep,
      updateOrderAddresses,
      updateOrderDates,
      updateOrderPaymentTerms,
      updateOrderProductionRun,
      updateOrderEstimatePricing,
      updateOrderShipments,
      updateOrderLineItem,
      addOrderLineItem,
      removeOrderLineItem,
      updateImprintNotes,
      updateImprintCustomLabel,
      updateImprintSpecs,
      duplicateOrderImprint,
      updateImprintInkColors,
      linkImprintArtworkFromFile,
      productionTasks,
      productionBoardTasks,
      updateProductionTaskStatus,
      updateProductionEventWorkflow,
      updateOrderGarments,
      updateOrderMaterials,
      createDesignFromImprint,
      applyDesignToOrder,
    ]
  );

  return (
    <ScheduleContext.Provider value={value}>
      {children}
    </ScheduleContext.Provider>
  );
}

export function useSchedule() {
  const ctx = useContext(ScheduleContext);
  if (!ctx) {
    throw new Error("useSchedule must be used within ScheduleProvider");
  }
  return ctx;
}
