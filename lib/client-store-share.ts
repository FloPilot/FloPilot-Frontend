import type { ClientStoreMode } from "@/lib/client-stores";

export function defaultClientStoreShareSubject(input: {
  mode?: ClientStoreMode | string;
  storeName: string;
  shopName?: string;
  company?: string;
}): string {
  const who = input.company || input.storeName || "your store";
  switch (String(input.mode || "order")) {
    case "request":
      return input.shopName
        ? `Need anything new? Order from ${input.shopName} anytime`
        : `Need anything new? — ${who}`;
    case "review":
      return `Designs ready for review — ${who}`;
    case "show":
      return `Take a look — ${who}`;
    case "order":
    default:
      return input.shopName
        ? `Your company store from ${input.shopName} is ready`
        : `Your company store is ready — ${who}`;
  }
}

export function resolveClientStoreShareSignature(input: {
  signature?: string;
  signatureConfigured?: boolean;
  senderName?: string;
  shopName?: string;
}): string {
  if (input.signatureConfigured) {
    const custom = String(input.signature || "").replace(/\r\n/g, "\n").trim();
    if (custom) return custom;
  }
  return [input.senderName, input.shopName].filter(Boolean).join("\n");
}

export function defaultClientStoreShareMessage(input: {
  mode?: ClientStoreMode | string;
  senderName?: string;
  shopName?: string;
  storeName: string;
  company?: string;
  signature?: string;
  signatureConfigured?: boolean;
}): string {
  const sign = resolveClientStoreShareSignature(input);
  const label = input.company || input.storeName || "your store";
  let body: string;
  switch (String(input.mode || "order")) {
    case "request":
      body =
        "Hope all is well! If your team needs anything new — restocks, new hires, or gear for an upcoming event — you can send us an order request anytime from your store.\n\nJust pick the items and sizes you need and we’ll get the ball rolling.";
      break;
    case "review":
      body = `We’ve put together designs for ${label}. Open the link below to review the options and share your feedback.`;
      break;
    case "show":
      body = `Here’s a look at what’s available for ${label}. Open the store anytime to browse.`;
      break;
    case "order":
    default:
      body = `Your company store is live. Browse products for ${label} and check out whenever you’re ready.`;
  }
  return ["Hi {name},", "", body, "", sign ? `Thanks,\n${sign}` : "Thanks!"].join(
    "\n"
  );
}

export function clientStoreShareCtaHint(mode?: ClientStoreMode | string): string {
  switch (String(mode || "order")) {
    case "request":
      return "We add a “Start an order request” button with the store link.";
    case "review":
      return "We add a “Review designs” button with the store link.";
    case "show":
      return "We add a “View the store” button with the store link.";
    case "order":
    default:
      return "We add a “Shop the store” button with the store link.";
  }
}
