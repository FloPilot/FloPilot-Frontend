"use client";

import { use } from "react";
import { StoreStaffPreviewPage } from "@/components/stores/store-staff-preview-page";

export default function ClientStorePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <StoreStaffPreviewPage storeId={id} />;
}
