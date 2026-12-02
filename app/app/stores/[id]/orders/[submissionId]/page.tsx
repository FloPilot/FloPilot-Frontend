"use client";

import { use } from "react";
import { StoreOrderDetailView } from "@/components/stores/store-order-detail-view";

export default function ClientStoreOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string; submissionId: string }>;
}) {
  const { id, submissionId } = use(params);
  return (
    <StoreOrderDetailView storeId={id} submissionId={submissionId} />
  );
}
