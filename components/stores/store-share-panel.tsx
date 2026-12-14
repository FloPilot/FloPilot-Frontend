"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  Mail,
  MousePointerClick,
  Plus,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useSchedule } from "@/components/providers/schedule-provider";
import { useShopSettings } from "@/components/providers/shop-settings-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  emailClientStoreShare,
  previewClientStoreShareEmail,
  updateClientStore,
  type ClientStoreShareBrandingLogo,
} from "@/lib/api";
import {
  clientStoreShareCtaHint,
  defaultClientStoreShareMessage,
  defaultClientStoreShareSubject,
} from "@/lib/client-store-share";
import { buildClientStoreRequesters } from "@/lib/client-store-requests";
import {
  createCustomerContactId,
  MAX_CUSTOMER_CONTACTS,
  sortCustomerContacts,
} from "@/lib/customer-contacts";
import {
  clientStoreStatusLabel,
  isClientStoreRequestMode,
  isClientStoreSaleMode,
  type ClientStore,
  type ClientStoreReminder,
  type ClientStoreShareDelivery,
  type ClientStoreShareRecipient,
  type ClientStoreSubmission,
} from "@/lib/client-stores";
import {
  dashboardCardClass,
  dashboardControlClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import {
  SHARE_EMAIL_SIGNATURE_MAX,
  defaultShareEmailSignatureDraft,
} from "@/lib/shop-settings";
import { cn } from "@/lib/utils";

type Recipient = {
  id: string;
  email: string;
  name?: string;
  hint: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDate(value?: string | null) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

function deliveryStatusMeta(status?: string) {
  switch (String(status || "").toLowerCase()) {
    case "opened":
      return {
        label: "Opened",
        className: "bg-emerald-50 text-emerald-800",
      };
    case "clicked":
      return {
        label: "Clicked link",
        className: "bg-sky-50 text-sky-800",
      };
    case "delivered":
      return {
        label: "Delivered",
        className: "bg-[#eef6ff] text-[#1d4f91]",
      };
    case "bounced":
      return {
        label: "Bounced",
        className: "bg-red-50 text-red-800",
      };
    case "failed":
      return {
        label: "Failed",
        className: "bg-red-50 text-red-800",
      };
    case "queued":
      return {
        label: "Queued",
        className: "bg-[#f4f4f5] text-[#616161]",
      };
    default:
      return {
        label: "Sent",
        className: "bg-[#f4f4f5] text-[#303030]",
      };
  }
}

function shareDeliveries(row: ClientStoreReminder): ClientStoreShareDelivery[] {
  if (Array.isArray(row.deliveries) && row.deliveries.length > 0) {
    return row.deliveries;
  }
  return (row.recipients || []).map((email) => ({
    email,
    status: "sent",
    sent: true,
  }));
}

function recipientNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Contact";
  return (
    local
      .replace(/[._+-]+/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase())
      .trim() || "Contact"
  );
}

export function StoreSharePanel({
  store,
  shareUrl,
  submissions = [],
  checklist,
  onRemindersUpdated,
  onStoreUpdated,
  onCopyLink,
  copied,
  onPublish,
  publishing,
  stripeReady,
  onConnectStripe,
}: {
  store: ClientStore;
  shareUrl: string;
  submissions?: ClientStoreSubmission[];
  checklist?: ReactNode;
  onRemindersUpdated?: (reminders: ClientStoreReminder[]) => void;
  onStoreUpdated?: (store: ClientStore) => void;
  onCopyLink: () => void;
  copied: boolean;
  onPublish?: () => void;
  publishing?: boolean;
  stripeReady?: boolean;
  onConnectStripe?: () => void;
}) {
  const { getIdToken, profile } = useAuth();
  const { customers, updateCustomer, refreshShopData } = useSchedule();
  const { settings, isAdmin, updateSettings } = useShopSettings();
  const senderName =
    profile?.type === "staff" ? profile.user.name?.trim() || "" : "";
  const shopName =
    settings.shopName ||
    (profile?.type === "staff" || profile?.type === "portal"
      ? profile.tenant.name || ""
      : "");
  const shareEmailConfigured = settings.shareEmail.configured === true;
  const savedSignature = settings.shareEmail.signature || "";

  const isSaleMode = isClientStoreSaleMode(store);
  const isRequestMode = isClientStoreRequestMode(store);
  const published = store.status === "published";

  const requesters = useMemo(
    () => (isRequestMode ? buildClientStoreRequesters(submissions) : []),
    [isRequestMode, submissions]
  );

  const linkedCustomer = useMemo(
    () => (customers || []).find((row) => row.id === store.customerId),
    [customers, store.customerId]
  );

  const baseRecipients = useMemo<Recipient[]>(() => {
    const list: Recipient[] = [];
    const seen = new Set<string>();
    const customer = linkedCustomer;

    const push = (emailRaw: string, name?: string, hint?: string) => {
      const email = emailRaw.trim().toLowerCase();
      if (!EMAIL_RE.test(email) || seen.has(email)) return;
      seen.add(email);
      list.push({
        id: email,
        email,
        name: name || undefined,
        hint: hint || "Contact",
      });
    };

    if (customer) {
      const accountEmail = customer.email?.trim();
      if (accountEmail) {
        push(
          accountEmail,
          [customer.firstName, customer.lastName].filter(Boolean).join(" ") ||
            customer.name ||
            undefined,
          `Customer account · ${store.company || store.customerName || "client"}`
        );
      }
      for (const contact of customer.contacts || []) {
        if (!contact.email) continue;
        push(
          contact.email,
          contact.name,
          [contact.position, contact.department].filter(Boolean).join(" · ") ||
            "Customer contact"
        );
      }
    }

    for (const row of requesters) {
      push(
        row.email,
        row.name,
        `${row.requestCount} ${row.requestCount === 1 ? "request" : "requests"}`
      );
    }

    return list;
  }, [
    linkedCustomer,
    requesters,
    store.company,
    store.customerName,
  ]);

  const baseEmailSet = useMemo(
    () => new Set(baseRecipients.map((row) => row.email)),
    [baseRecipients]
  );

  const hydrateExtras = useCallback(
    (rows?: ClientStoreShareRecipient[] | null): Recipient[] => {
      const list: Recipient[] = [];
      const seen = new Set<string>();
      for (const row of rows || []) {
        const email = String(row.email || "")
          .trim()
          .toLowerCase();
        if (!EMAIL_RE.test(email) || seen.has(email) || baseEmailSet.has(email)) {
          continue;
        }
        seen.add(email);
        list.push({
          id: email,
          email,
          name: row.name || undefined,
          hint: "Saved on this share list",
        });
      }
      return list;
    },
    [baseEmailSet]
  );

  const [extraRecipients, setExtraRecipients] = useState<Recipient[]>(() =>
    hydrateExtras(store.shareRecipients)
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [addDraft, setAddDraft] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [defaultsLoaded, setDefaultsLoaded] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewStatus, setPreviewStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    sent: number;
    failed: number;
    devMode?: boolean;
  } | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(
    null
  );
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [brandingLogo, setBrandingLogo] =
    useState<ClientStoreShareBrandingLogo>("shop");
  const [shopLogoUrl, setShopLogoUrl] = useState<string | null>(null);
  const [storeLogoUrl, setStoreLogoUrl] = useState<string | null>(
    store.logoUrl || null
  );
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [signatureDraft, setSignatureDraft] = useState("");
  const [signatureSaving, setSignatureSaving] = useState(false);
  const [signatureError, setSignatureError] = useState<string | null>(null);
  const [persistingRecipients, setPersistingRecipients] = useState(false);
  const previewRequestId = useRef(0);
  const composeRef = useRef<HTMLDivElement | null>(null);
  const signaturePromptedRef = useRef(false);
  const history = store.reminders || [];

  const reuseAsDraft = (row: ClientStoreReminder) => {
    const nextSubject = (row.subject || "").trim();
    const nextMessage = (row.message || row.messagePreview || "").trim();
    if (!nextSubject && !nextMessage) {
      setError("That send doesn’t have a saved message to reuse.");
      return;
    }
    setResult(null);
    setError(null);
    if (nextSubject) setSubject(nextSubject);
    if (nextMessage) setMessage(nextMessage);
    if (
      row.brandingLogo === "shop" ||
      row.brandingLogo === "store" ||
      row.brandingLogo === "none"
    ) {
      setBrandingLogo(row.brandingLogo);
    }
    // Clear recipients so they can pick who gets this round.
    setSelected(new Set());
    setDraftNotice(
      `Loaded “${nextSubject || "previous email"}” — pick who to send it to.`
    );
    window.setTimeout(() => setDraftNotice(null), 5000);
    composeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Prefer customer/base rows over saved share-list rows when the same email
  // appears in both (e.g. account email also saved on the store share list).
  const allRecipients = useMemo(() => {
    const seen = new Set<string>();
    const list: Recipient[] = [];
    for (const row of [...baseRecipients, ...extraRecipients]) {
      if (seen.has(row.email)) continue;
      seen.add(row.email);
      list.push(row);
    }
    return list;
  }, [baseRecipients, extraRecipients]);
  const chosen = allRecipients.filter((row) => selected.has(row.email));

  // Keep local extras clear of anyone already covered by base contacts.
  const removableExtras = useMemo(
    () => extraRecipients.filter((row) => !baseEmailSet.has(row.email)),
    [baseEmailSet, extraRecipients]
  );

  const recipientName = useMemo(() => {
    const names = chosen
      .map((row) => {
        const full = row.name?.trim() || "";
        if (full) return full.split(/\s+/)[0] || "";
        return row.email.includes("@") ? row.email.split("@")[0] || "" : "";
      })
      .filter(Boolean);
    if (names.length === 0) return undefined;
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
  }, [chosen]);

  // Seed defaults + select customer email when store changes / panel mounts
  useEffect(() => {
    setExtraRecipients(hydrateExtras(store.shareRecipients));
    setAddDraft("");
    setError(null);
    setResult(null);
    setDefaultsLoaded(false);
    setBrandingLogo("shop");
    setStoreLogoUrl(store.logoUrl || null);
    setSelected(new Set(baseRecipients.slice(0, 1).map((row) => row.email)));
    setSubject(
      defaultClientStoreShareSubject({
        mode: store.mode,
        storeName: store.name,
        shopName,
        company: store.company || store.customerName,
      })
    );
    setMessage(
      defaultClientStoreShareMessage({
        mode: store.mode,
        senderName,
        shopName,
        storeName: store.name,
        company: store.company || store.customerName,
        signature: savedSignature,
        signatureConfigured: shareEmailConfigured,
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.id, store.mode]);

  // Keep saved share-list people visible when contacts sync in later,
  // and drop any email that already appears as a customer/base contact.
  useEffect(() => {
    setExtraRecipients((prev) => {
      const fromStore = hydrateExtras(store.shareRecipients);
      const fromStoreEmails = new Set(fromStore.map((row) => row.email));
      const keptLocal = prev.filter(
        (row) => !baseEmailSet.has(row.email) && !fromStoreEmails.has(row.email)
      );
      return [...fromStore, ...keptLocal];
    });
  }, [baseEmailSet, hydrateExtras, store.shareRecipients]);

  useEffect(() => {
    if (!isAdmin || shareEmailConfigured || signaturePromptedRef.current) return;
    signaturePromptedRef.current = true;
    setSignatureDraft(
      savedSignature ||
        defaultShareEmailSignatureDraft({ senderName, shopName })
    );
    setSignatureError(null);
    setSignatureModalOpen(true);
  }, [
    isAdmin,
    savedSignature,
    senderName,
    shareEmailConfigured,
    shopName,
  ]);

  const applySignatureToMessage = useCallback(
    (nextSignature: string, configured: boolean) => {
      setMessage((current) => {
        const rebuilt = defaultClientStoreShareMessage({
          mode: store.mode,
          senderName,
          shopName,
          storeName: store.name,
          company: store.company || store.customerName,
          signature: nextSignature,
          signatureConfigured: configured,
        });
        // If they haven't customized the body yet, fully replace with the new default.
        const previousDefault = defaultClientStoreShareMessage({
          mode: store.mode,
          senderName,
          shopName,
          storeName: store.name,
          company: store.company || store.customerName,
          signature: savedSignature,
          signatureConfigured: shareEmailConfigured,
        });
        if (!current.trim() || current.trim() === previousDefault.trim()) {
          return rebuilt;
        }
        // Otherwise just swap the Thanks block when present.
        if (/\nThanks,\n[\s\S]*$/i.test(current)) {
          const sign = configured
            ? nextSignature.trim()
            : defaultShareEmailSignatureDraft({ senderName, shopName });
          return current.replace(
            /\nThanks,\n[\s\S]*$/i,
            sign ? `\nThanks,\n${sign}` : "\nThanks!"
          );
        }
        return current;
      });
    },
    [
      savedSignature,
      senderName,
      shareEmailConfigured,
      shopName,
      store.company,
      store.customerName,
      store.mode,
      store.name,
    ]
  );

  const saveSignatureSettings = async (opts: {
    signature: string;
    skipCustom?: boolean;
  }) => {
    setSignatureSaving(true);
    setSignatureError(null);
    try {
      const signature = opts.skipCustom
        ? defaultShareEmailSignatureDraft({ senderName, shopName })
        : opts.signature.replace(/\r\n/g, "\n").trim().slice(0, SHARE_EMAIL_SIGNATURE_MAX);
      await updateSettings({
        shareEmail: {
          signature,
          configured: true,
        },
      });
      applySignatureToMessage(signature, true);
      setSignatureModalOpen(false);
      setDraftNotice(
        opts.skipCustom
          ? "Using your name and shop for the email sign-off. Change it anytime in Settings."
          : "Email signature saved — new share emails will use it."
      );
      window.setTimeout(() => setDraftNotice(null), 5000);
    } catch (err) {
      setSignatureError(
        err instanceof Error ? err.message : "Could not save signature."
      );
    } finally {
      setSignatureSaving(false);
    }
  };

  const persistShareRecipients = useCallback(
    async (nextExtras: Recipient[]) => {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in.");
      const payload: ClientStoreShareRecipient[] = nextExtras.map((row) => ({
        email: row.email,
        ...(row.name ? { name: row.name } : {}),
        addedAt: new Date().toISOString(),
      }));
      // Preserve previously saved timestamps when possible.
      const previous = new Map(
        (store.shareRecipients || []).map((row) => [row.email, row])
      );
      const merged = payload.map((row) => ({
        ...row,
        addedAt: previous.get(row.email)?.addedAt || row.addedAt,
        name: row.name || previous.get(row.email)?.name,
      }));
      const res = await updateClientStore(token, store.id, {
        shareRecipients: merged,
      });
      onStoreUpdated?.(res.store);
      return res.store;
    },
    [getIdToken, onStoreUpdated, store.id, store.shareRecipients]
  );

  const saveAsCustomerContacts = useCallback(
    async (rows: Recipient[]) => {
      if (!linkedCustomer || rows.length === 0) return 0;
      const accountEmail = linkedCustomer.email?.trim().toLowerCase() || "";
      const known = new Set<string>();
      if (accountEmail) known.add(accountEmail);
      for (const contact of linkedCustomer.contacts || []) {
        const email = contact.email?.trim().toLowerCase();
        if (email) known.add(email);
      }
      const additions = [];
      for (const row of rows) {
        if (known.has(row.email)) continue;
        if (
          (linkedCustomer.contacts?.length || 0) + additions.length >=
          MAX_CUSTOMER_CONTACTS
        ) {
          break;
        }
        const now = new Date().toISOString();
        additions.push({
          id: createCustomerContactId(),
          name: row.name?.trim() || recipientNameFromEmail(row.email),
          email: row.email,
          createdAt: now,
          updatedAt: now,
        });
        known.add(row.email);
      }
      if (additions.length === 0) return 0;
      await updateCustomer(linkedCustomer.id, {
        contacts: sortCustomerContacts([
          ...(linkedCustomer.contacts || []),
          ...additions,
        ]),
      });
      return additions.length;
    },
    [linkedCustomer, updateCustomer]
  );

  const loadPreview = useCallback(
    async (opts?: {
      subject?: string;
      message?: string;
      recipientName?: string;
      brandingLogo?: ClientStoreShareBrandingLogo;
    }) => {
      if (!published) {
        setPreviewStatus("idle");
        setPreviewHtml(null);
        return null;
      }
      const requestId = ++previewRequestId.current;
      setPreviewStatus("loading");
      setPreviewError(null);
      try {
        const token = await getIdToken();
        if (!token) throw new Error("Not signed in.");
        const res = await previewClientStoreShareEmail(token, store.id, {
          subject: opts?.subject,
          message: opts?.message,
          recipientName: opts?.recipientName,
          brandingLogo: opts?.brandingLogo ?? brandingLogo,
        });
        if (requestId !== previewRequestId.current) return res;
        setPreviewHtml(res.html);
        setPreviewStatus("ready");
        if (res.shopLogoUrl !== undefined) setShopLogoUrl(res.shopLogoUrl);
        if (res.storeLogoUrl !== undefined) {
          setStoreLogoUrl(res.storeLogoUrl || store.logoUrl || null);
        }
        return res;
      } catch (err) {
        if (requestId !== previewRequestId.current) return null;
        setPreviewStatus("error");
        setPreviewError(
          err instanceof Error ? err.message : "Could not load email preview."
        );
        return null;
      }
    },
    [brandingLogo, getIdToken, published, store.id, store.logoUrl]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!published) {
        setDefaultsLoaded(true);
        return;
      }
      const res = await loadPreview({
        subject,
        message,
        recipientName,
      });
      if (cancelled || !res) {
        setDefaultsLoaded(true);
        return;
      }
      if (!subject.trim()) setSubject(res.defaultSubject || res.subject);
      if (!message.trim()) setMessage(res.defaultMessage || res.message);
      setDefaultsLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
    // Initial load for this store only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.id, published]);

  useEffect(() => {
    if (!defaultsLoaded || !published) return;
    const timer = window.setTimeout(() => {
      void loadPreview({ subject, message, recipientName, brandingLogo });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    subject,
    message,
    recipientName,
    brandingLogo,
    defaultsLoaded,
    published,
    loadPreview,
  ]);

  const addRecipients = () => {
    const parts = addDraft
      .split(/[\s,;]+/)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);
    if (parts.length === 0) return;
    const invalid = parts.filter((part) => !EMAIL_RE.test(part));
    if (invalid.length > 0) {
      setError(`“${invalid[0]}” doesn’t look like an email address.`);
      return;
    }
    const known = new Set(allRecipients.map((row) => row.email));
    const fresh = parts.filter((part) => !known.has(part));
    const nextExtras =
      fresh.length === 0
        ? extraRecipients
        : [
            ...extraRecipients,
            ...fresh.map((email) => ({
              id: email,
              email,
              name: recipientNameFromEmail(email),
              hint: "Saved on this share list",
            })),
          ];
    setExtraRecipients(nextExtras);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const email of parts) next.add(email);
      return next;
    });
    setAddDraft("");
    setError(null);

    if (fresh.length === 0) return;
    void (async () => {
      setPersistingRecipients(true);
      try {
        await persistShareRecipients(nextExtras);
        const addedContacts = await saveAsCustomerContacts(
          fresh.map((email) => ({
            id: email,
            email,
            name: recipientNameFromEmail(email),
            hint: "Saved on this share list",
          }))
        );
        setDraftNotice(
          addedContacts > 0
            ? `Saved ${fresh.length} on this share list and added ${addedContacts} to ${
                linkedCustomer?.company || "the customer"
              }’s contacts.`
            : `Saved ${fresh.length} on this share list for easy resends.`
        );
        window.setTimeout(() => setDraftNotice(null), 5000);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not save those recipients."
        );
      } finally {
        setPersistingRecipients(false);
      }
    })();
  };

  const removeExtraRecipient = (email: string) => {
    const nextExtras = extraRecipients.filter((row) => row.email !== email);
    setExtraRecipients(nextExtras);
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(email);
      return next;
    });
    void (async () => {
      setPersistingRecipients(true);
      try {
        await persistShareRecipients(nextExtras);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not update the share list."
        );
      } finally {
        setPersistingRecipients(false);
      }
    })();
  };

  const toggle = (email: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const send = async () => {
    if (chosen.length === 0 || !message.trim() || sending || !published) return;
    setSending(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in.");
      const res = await emailClientStoreShare(token, store.id, {
        recipients: chosen.map((row) => ({
          email: row.email,
          name: row.name,
        })),
        subject: subject.trim() || undefined,
        message: message.trim(),
        kind: isRequestMode ? "reminder" : "share",
        brandingLogo,
      });
      setResult({ sent: res.sent, failed: res.failed, devMode: res.devMode });
      onRemindersUpdated?.(res.reminders || []);
      if (res.shareRecipients) {
        onStoreUpdated?.({
          ...store,
          shareRecipients: res.shareRecipients,
          reminders: res.reminders || store.reminders,
        });
        setExtraRecipients(hydrateExtras(res.shareRecipients));
      }
      if ((res.customerContactsAdded || 0) > 0) {
        try {
          await refreshShopData();
        } catch {
          // Send already succeeded; contact refresh is best-effort.
        }
      }
      if (res.reminder?.id) setExpandedHistoryId(res.reminder.id);
      if (res.sent === 0) {
        setError(
          res.results.find((row) => row.error)?.error ||
            "None of the emails could be sent."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send email.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <Dialog
        open={signatureModalOpen}
        onOpenChange={(open) => {
          if (signatureSaving) return;
          setSignatureModalOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-lg" showCloseButton={!signatureSaving}>
          <DialogHeader>
            <DialogTitle>Set your email signature</DialogTitle>
            <DialogDescription>
              First time emailing a store link? Add the sign-off your customers
              should see under “Thanks,” — name, shop, phone, whatever you
              usually use.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="share-signature-modal">Signature</Label>
            <Textarea
              id="share-signature-modal"
              value={signatureDraft}
              onChange={(e) =>
                setSignatureDraft(
                  e.target.value.slice(0, SHARE_EMAIL_SIGNATURE_MAX)
                )
              }
              rows={4}
              placeholder={"Alex Rivera\nPlus One Promo"}
              className="font-mono text-[13px] leading-relaxed"
              disabled={signatureSaving}
            />
            <p className="text-[12px] text-[#8a8a8a]">
              {signatureDraft.length}/{SHARE_EMAIL_SIGNATURE_MAX} characters ·
              editable later under Settings → Company information.
            </p>
            {signatureError ? (
              <p className="text-[12px] text-[#d72c0d]">{signatureError}</p>
            ) : null}
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={signatureSaving}
              onClick={() =>
                void saveSignatureSettings({
                  signature: signatureDraft,
                  skipCustom: true,
                })
              }
            >
              Use my name for now
            </Button>
            <Button
              type="button"
              className={dashboardPrimaryButtonClass}
              disabled={signatureSaving || !signatureDraft.trim()}
              onClick={() =>
                void saveSignatureSettings({ signature: signatureDraft })
              }
            >
              {signatureSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save signature"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className={cn(dashboardCardClass, "space-y-4 p-4 sm:p-5")}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[14px] font-semibold text-[#121a2e]">
              Client share link
            </p>
            <p className="mt-1 text-[13px] text-[#616161]">
              {published
                ? isRequestMode
                  ? "Send this link to your client — they can come back and submit a new order request anytime."
                  : "Send this link to your client so their team can open the store."
                : "Publish the store to activate this link for shoppers."}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold",
              published
                ? "bg-emerald-50 text-emerald-800"
                : "bg-[#f4f4f5] text-[#616161]"
            )}
          >
            {clientStoreStatusLabel(store.status)}
          </span>
        </div>

        {!published ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950">
            {isSaleMode && !stripeReady
              ? "This sale store stays a draft until Stripe is connected. Connect under Settings → Payments, then publish to activate the share link."
              : "This store is still a draft. Shoppers can’t open the link until you publish."}
            <div className="mt-3 flex flex-wrap gap-2">
              {isSaleMode && !stripeReady ? (
                <Button
                  type="button"
                  className={dashboardPrimaryButtonClass}
                  disabled={publishing}
                  onClick={onConnectStripe}
                >
                  Connect Stripe to publish
                </Button>
              ) : (
                <Button
                  type="button"
                  className={dashboardPrimaryButtonClass}
                  disabled={publishing}
                  onClick={onPublish}
                >
                  Publish & get link
                </Button>
              )}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            readOnly
            value={shareUrl || ""}
            className="h-10 border-[#e3e3e3] bg-[#fafafa] text-[12px]"
          />
          <Button
            type="button"
            className={dashboardControlClass}
            disabled={!shareUrl || !published}
            onClick={onCopyLink}
          >
            <Copy className="size-3.5" />
            {copied ? "Copied" : "Copy link"}
          </Button>
          {shareUrl && published ? (
            <Link
              href={shareUrl}
              target="_blank"
              className={cn(dashboardControlClass, "justify-center")}
            >
              <ExternalLink className="size-3.5" />
              Preview
            </Link>
          ) : null}
        </div>
        {store.hasPassword ? (
          <p className="text-[12px] text-[#8a8a8a]">
            Password protected — share the password with your client separately.
          </p>
        ) : null}
      </div>

      {checklist}

      <div
        ref={composeRef}
        className={cn(
          dashboardCardClass,
          "overflow-hidden p-0",
          !published && "opacity-90"
        )}
      >
        <div className="border-b border-[#ebebeb] px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-[#121a2e]">
                Email the store
              </p>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[#616161]">
                Pick the customer contact or add emails, customize the message,
                and preview exactly what they’ll see — same flow as proofs and
                orders. Extra emails stay on this share list and get saved as
                customer contacts.
              </p>
              {draftNotice ? (
                <p className="mt-2 rounded-lg border border-[#c9daf0] bg-[#f4f7fd] px-3 py-2 text-[12px] text-[#1d4f91]">
                  {draftNotice}
                </p>
              ) : null}
              {isAdmin ? (
                <button
                  type="button"
                  className="mt-2 text-[12px] font-medium text-[#2c6ecb] hover:underline"
                  onClick={() => {
                    setSignatureDraft(
                      savedSignature ||
                        defaultShareEmailSignatureDraft({
                          senderName,
                          shopName,
                        })
                    );
                    setSignatureError(null);
                    setSignatureModalOpen(true);
                  }}
                >
                  {shareEmailConfigured
                    ? "Edit email signature"
                    : "Set email signature"}
                </button>
              ) : null}
            </div>
            {store.reminders?.[0] ? (
              <p className="text-[12px] text-[#8a8a8a]">
                Last sent {formatDate(store.reminders[0].sentAt)} to{" "}
                {store.reminders[0].sentCount}{" "}
                {store.reminders[0].sentCount === 1 ? "person" : "people"}
              </p>
            ) : null}
          </div>
        </div>

        {result && result.sent > 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Check className="size-5" />
            </div>
            <p className="mt-4 text-[18px] font-semibold text-[#121a2e]">
              Sent to {result.sent} {result.sent === 1 ? "person" : "people"}
            </p>
            <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[#5a6478]">
              {result.devMode
                ? "Email isn’t configured on this environment, so nothing was delivered."
                : "Replies come to your inbox. They can open the store from the button in the email."}
              {result.failed > 0
                ? ` ${result.failed} couldn’t be delivered.`
                : ""}
            </p>
            <Button
              type="button"
              className={cn(dashboardPrimaryButtonClass, "mt-6")}
              onClick={() => setResult(null)}
            >
              Send another
            </Button>
          </div>
        ) : (
          <>
            <div className="grid min-h-[420px] grid-cols-1 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
              <div className="flex flex-col border-b border-[#ebebeb] lg:border-b-0 lg:border-r">
                <div className="shrink-0 border-b border-[#ebebeb] px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                    Recipients
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#8a8a8a]">
                    {chosen.length} selected · each person gets their own email
                  </p>
                </div>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                  {allRecipients.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#d4d4d8] bg-[#fafafa] px-3 py-4 text-center text-[12px] text-[#8a8a8a]">
                      No saved contacts yet — add an email below.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#ebebeb] overflow-hidden rounded-xl border border-[#e3e3e3]">
                      {allRecipients.map((row) => {
                        const checked = selected.has(row.email);
                        return (
                          <li key={row.id}>
                            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-[#fafafa]">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggle(row.email)}
                                className="size-4 rounded border-[#c9cccf]"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-medium text-[#303030]">
                                  {row.name || row.email}
                                </span>
                                <span className="block truncate text-[12px] text-[#8a8a8a]">
                                  {row.name ? `${row.email} · ` : ""}
                                  {row.hint}
                                </span>
                              </span>
                              {removableExtras.some(
                                (x) => x.email === row.email
                              ) ? (
                                <button
                                  type="button"
                                  aria-label={`Remove ${row.email}`}
                                  disabled={persistingRecipients}
                                  className="rounded p-1 text-[#8a8a8a] hover:bg-[#f1f1f1] hover:text-[#303030] disabled:opacity-50"
                                  onClick={(event) => {
                                    event.preventDefault();
                                    removeExtraRecipient(row.email);
                                  }}
                                >
                                  <X className="size-3.5" />
                                </button>
                              ) : null}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="flex gap-2">
                    <Input
                      value={addDraft}
                      onChange={(e) => setAddDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addRecipients();
                        }
                      }}
                      placeholder="Add emails, separated by commas"
                      className="h-9 border-[#e3e3e3] text-[13px]"
                    />
                    <Button
                      type="button"
                      className={cn(dashboardControlClass, "h-9 shrink-0")}
                      disabled={!addDraft.trim()}
                      onClick={addRecipients}
                    >
                      <Plus className="size-3.5" />
                      Add
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex min-h-0 flex-col bg-[#f6f6f7]">
                <div className="shrink-0 space-y-3 border-b border-[#ebebeb] bg-white px-4 py-3">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                      Header logo
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          {
                            id: "shop" as const,
                            label: shopName || "Your shop",
                            hint: "Best for cold outreach",
                            logo: shopLogoUrl,
                          },
                          {
                            id: "store" as const,
                            label: store.name || "Store",
                            hint: "Client / store logo",
                            logo: storeLogoUrl || store.logoUrl || null,
                          },
                          {
                            id: "none" as const,
                            label: "No logo",
                            hint: "Text header only",
                            logo: null,
                          },
                        ] as const
                      ).map((opt) => {
                        const active = brandingLogo === opt.id;
                        const missing =
                          (opt.id === "shop" && !shopLogoUrl) ||
                          (opt.id === "store" &&
                            !(storeLogoUrl || store.logoUrl));
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBrandingLogo(opt.id)}
                            className={cn(
                              "flex min-w-[7.5rem] flex-1 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
                              active
                                ? "border-[#121a2e] bg-[#f4f5f7] ring-1 ring-[#121a2e]/15"
                                : "border-[#e3e3e3] bg-white hover:border-[#cfcfcf]"
                            )}
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#ebebeb] bg-white">
                              {opt.logo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={opt.logo}
                                  alt=""
                                  className="max-h-7 max-w-7 object-contain"
                                />
                              ) : (
                                <span className="text-[10px] font-medium text-[#b0b0b0]">
                                  {opt.id === "none" ? "—" : "?"}
                                </span>
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[12px] font-medium text-[#121a2e]">
                                {opt.label}
                              </span>
                              <span className="block truncate text-[10px] text-[#8a8a8a]">
                                {missing ? "No logo uploaded" : opt.hint}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {brandingLogo === "shop" && !shopLogoUrl ? (
                      <p className="text-[11px] text-[#8a8a8a]">
                        Add your shop logo under Settings → Branding so cold
                        emails look like they’re from {shopName || "you"}.
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                      Subject
                    </Label>
                    <Input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="h-9 rounded-lg border-[#e3e3e3] text-[13px]"
                      placeholder="Email subject"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <Label className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                        Message
                      </Label>
                      <span className="text-[11px] text-[#8a8a8a]">
                        {"{name}"} → first name
                      </span>
                    </div>
                    <Textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="min-h-[110px] rounded-lg border-[#e3e3e3] bg-white text-[13px] leading-relaxed"
                      placeholder="Intro message shown above the store button"
                    />
                    <p className="text-[11px] text-[#8a8a8a]">
                      {clientStoreShareCtaHint(store.mode)}
                    </p>
                  </div>
                </div>

                <div className="relative min-h-[240px] flex-1 overflow-hidden">
                  {!published ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
                      <Mail className="size-6 text-[#c9c9c9]" />
                      <p className="text-[13px] font-medium text-[#303030]">
                        Publish to preview the email
                      </p>
                      <p className="text-[12px] text-[#8a8a8a]">
                        The live preview needs an active store link.
                      </p>
                    </div>
                  ) : previewStatus === "ready" && previewHtml ? (
                    <iframe
                      srcDoc={previewHtml}
                      title="Store share email preview"
                      className="h-full min-h-[280px] w-full border-0 bg-white"
                      sandbox="allow-same-origin"
                    />
                  ) : previewStatus === "error" ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
                      <AlertCircle className="size-6 text-[#d72c0d]" />
                      <p className="text-[13px] font-medium text-[#303030]">
                        Couldn’t load email preview
                      </p>
                      <p className="text-[12px] text-[#8a8a8a]">{previewError}</p>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                      <Loader2 className="size-5 animate-spin text-[#2c6ecb]" />
                      <p className="text-[12px] text-[#8a8a8a]">
                        Loading preview…
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-[#ebebeb] bg-[#fafafa] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <p className="truncate text-[12px] text-[#8a8a8a]">
                  {!published
                    ? "Publish the store before sending."
                    : chosen.length === 0
                      ? "Select at least one recipient."
                      : `Ready to send to ${chosen.length} recipient${
                          chosen.length === 1 ? "" : "s"
                        }.`}
                </p>
                {error ? (
                  <p className="mt-1 text-[12px] font-medium text-[#b42318]">
                    {error}
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                className={cn(dashboardPrimaryButtonClass, "shrink-0")}
                disabled={
                  sending ||
                  chosen.length === 0 ||
                  !message.trim() ||
                  !published
                }
                onClick={() => void send()}
              >
                {sending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                {sending
                  ? "Sending…"
                  : `Send to ${Math.max(chosen.length, 1)} ${
                      chosen.length === 1 ? "person" : "people"
                    }`}
              </Button>
            </div>
          </>
        )}
      </div>

      <div className={cn(dashboardCardClass, "overflow-hidden p-0")}>
        <div className="border-b border-[#ebebeb] px-4 py-4 sm:px-5">
          <p className="text-[14px] font-semibold text-[#121a2e]">
            Send history
          </p>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[#616161]">
            Paper trail of every store email from this shop — who it went to,
            when it was sent, and open/click updates when the recipient’s inbox
            reports them. Reuse any past message as a draft to send to someone
            new.
          </p>
        </div>

        {history.length === 0 ? (
          <div className="px-4 py-10 text-center sm:px-5">
            <Mail className="mx-auto size-6 text-[#c9c9c9]" />
            <p className="mt-3 text-[13px] font-medium text-[#303030]">
              No emails sent yet
            </p>
            <p className="mx-auto mt-1 max-w-sm text-[12px] text-[#8a8a8a]">
              Once you send from this tab, each outreach lands here with
              recipients and delivery status.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#ebebeb]">
            {history.map((row) => {
              const deliveries = shareDeliveries(row);
              const opened =
                row.openedCount ||
                deliveries.filter(
                  (entry) => entry.openedAt || (entry.openCount || 0) > 0
                ).length;
              const expanded = expandedHistoryId === row.id;
              return (
                <li key={row.id} className="px-4 py-3.5 sm:px-5">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      onClick={() =>
                        setExpandedHistoryId((current) =>
                          current === row.id ? null : row.id
                        )
                      }
                    >
                      <span className="mt-0.5 text-[#8a8a8a]">
                        {expanded ? (
                          <ChevronDown className="size-4" />
                        ) : (
                          <ChevronRight className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[#303030]">
                            {row.subject || "Store share email"}
                          </span>
                          <span className="inline-flex rounded-full bg-[#f4f4f5] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#616161]">
                            {row.kind === "reminder" ? "Reminder" : "Share"}
                          </span>
                        </span>
                        <span className="mt-1 block text-[12px] text-[#8a8a8a]">
                          {formatDate(row.sentAt)}
                          {row.sentBy ? ` · by ${row.sentBy}` : ""}
                          {" · "}
                          {row.sentCount} sent
                          {opened > 0 ? ` · ${opened} opened` : ""}
                          {(row.failedCount || 0) > 0
                            ? ` · ${row.failedCount} failed`
                            : ""}
                        </span>
                        {!expanded ? (
                          <span className="mt-1 block truncate text-[12px] text-[#616161]">
                            To{" "}
                            {deliveries
                              .map((entry) => entry.name || entry.email)
                              .slice(0, 3)
                              .join(", ")}
                            {deliveries.length > 3
                              ? ` +${deliveries.length - 3} more`
                              : ""}
                          </span>
                        ) : null}
                      </span>
                    </button>
                    <Button
                      type="button"
                      className={cn(dashboardControlClass, "h-8 shrink-0 text-[12px]")}
                      onClick={() => reuseAsDraft(row)}
                      disabled={
                        !(row.message || row.messagePreview || row.subject)
                      }
                    >
                      <RotateCcw className="size-3.5" />
                      Use as draft
                    </Button>
                  </div>

                  {expanded ? (
                    <div className="mt-3 space-y-2 border-t border-[#f0f0f0] pt-3 pl-7">
                      {(row.message || row.messagePreview) ? (
                        <p className="whitespace-pre-wrap rounded-lg bg-[#fafafa] px-3 py-2 text-[12px] leading-relaxed text-[#616161]">
                          {row.message || row.messagePreview}
                        </p>
                      ) : null}
                      <ul className="divide-y divide-[#f0f0f0] overflow-hidden rounded-xl border border-[#ebebeb]">
                        {deliveries.map((entry) => {
                          const meta = deliveryStatusMeta(entry.status);
                          return (
                            <li
                              key={`${row.id}-${entry.email}`}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-[#303030]">
                                  {entry.name || entry.email}
                                </p>
                                <p className="truncate text-[12px] text-[#8a8a8a]">
                                  {entry.name ? entry.email : null}
                                  {entry.openedAt
                                    ? `${entry.name ? " · " : ""}Opened ${formatDate(entry.openedAt)}`
                                    : entry.deliveredAt
                                      ? `${entry.name ? " · " : ""}Delivered ${formatDate(entry.deliveredAt)}`
                                      : entry.sentAt
                                        ? `${entry.name ? " · " : ""}Sent ${formatDate(entry.sentAt)}`
                                        : ""}
                                  {(entry.openCount || 0) > 1
                                    ? ` · ${entry.openCount} opens`
                                    : ""}
                                  {(entry.clickCount || 0) > 0
                                    ? ` · ${entry.clickCount} click${
                                        entry.clickCount === 1 ? "" : "s"
                                      }`
                                    : ""}
                                </p>
                                {entry.error ? (
                                  <p className="mt-0.5 text-[11px] text-red-700">
                                    {entry.error}
                                  </p>
                                ) : null}
                              </div>
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                  meta.className
                                )}
                              >
                                {entry.status === "opened" ||
                                entry.status === "clicked" ? (
                                  entry.status === "clicked" ? (
                                    <MousePointerClick className="size-3" />
                                  ) : (
                                    <Eye className="size-3" />
                                  )
                                ) : null}
                                {meta.label}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <p className="border-t border-[#ebebeb] px-4 py-3 text-[11px] leading-relaxed text-[#8a8a8a] sm:px-5">
          Open tracking depends on the recipient’s email client loading images.
          Some inboxes (and privacy settings) won’t report opens even if the
          email was read.
        </p>
      </div>
    </div>
  );
}
