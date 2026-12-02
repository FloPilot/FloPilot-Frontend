"use client";

import { Suspense, use } from "react";
import { useSearchParams } from "next/navigation";
import { StoreThemeEditorPage } from "@/components/stores/store-theme-editor-page";

function StoreThemeEditorRoute({ storeId }: { storeId: string }) {
  const searchParams = useSearchParams();
  return (
    <StoreThemeEditorPage
      storeId={storeId}
      initialPageId={searchParams.get("page")}
    />
  );
}

export default function StoreThemeEditorPageRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-[13px] text-[#616161]">
          Loading theme editor…
        </div>
      }
    >
      <StoreThemeEditorRoute storeId={id} />
    </Suspense>
  );
}
