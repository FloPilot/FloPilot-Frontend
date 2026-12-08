"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Loader2, Mail, Plus, Send, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useSchedule } from "@/components/providers/schedule-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { emailClientStoreRequestReminder } from "@/lib/api";
import {
  buildClientStoreRequesters,
  defaultRequestReminderMessage,
  defaultRequestReminderSubject,
  relativeSince,
  requestReminderCopyText,
} from "@/lib/client-store-requests";
import type {
  ClientStore,
  ClientStoreReminder,
  ClientStoreSubmission,
} from "@/lib/client-stores";
import {
  dashboardControlClass,
  dashboardPrimaryButtonClass,
} from "@/lib/dashboard-styles";
import { cn } from "@/lib/utils";

type Recipient = {
  email: string;
  name?: string;
  hint: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function StoreRequestReminderDialog({
  open,
  onOpenChange,
  store,
  shareUrl,
  submissions,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  store: ClientStore;
  shareUrl: string;
  submissions: ClientStoreSubmission[];
  onSent?: (reminders: ClientStoreReminder[]) => void;
}) {
  const { getIdToken, profile } = useAuth();
  const { customers } = useSchedule();
  const senderName =
    profile?.type === "staff" ? profile.user.name?.trim() || "" : "";
  const shopName =
    profile?.type === "staff" || profile?.type === "portal"
      ? profile.tenant.name || ""
      : "";

  const requesters = useMemo(
    () => buildClientStoreRequesters(submissions),
    [submissions]
  );

  const baseRecipients = useMemo<Recipient[]>(() => {
    const list: Recipient[] = [];
    const seen = new Set<string>();
    const customer = (customers || []).find((row) => row.id === store.customerId);
    const customerEmail = customer?.email?.trim().toLowerCase();
    if (customerEmail && EMAIL_RE.test(customerEmail)) {
      seen.add(customerEmail);
      list.push({
        email: customerEmail,
        name:
          [customer?.firstName, customer?.lastName].filter(Boolean).join(" ") ||
          customer?.name ||
          undefined,
        hint: `Customer contact · ${store.company || store.customerName || "client"}`,
      });
    }
    for (const row of requesters) {
      if (seen.has(row.email)) continue;
      seen.add(row.email);
      list.push({
        email: row.email,
        name: row.name,
        hint: `${row.requestCount} ${
          row.requestCount === 1 ? "request" : "requests"
        } · last ${relativeSince(row.lastRequestAt)}`,
      });
    }
    return list;
  }, [customers, requesters, store.company, store.customerId, store.customerName]);

  const [extraRecipients, setExtraRecipients] = useState<Recipient[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [addDraft, setAddDraft] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    sent: number;
    failed: number;
    devMode?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setExtraRecipients([]);
    setSelected(new Set(baseRecipients.map((row) => row.email)));
    setAddDraft("");
    setSubject(
      defaultRequestReminderSubject({ storeName: store.name, shopName })
    );
    setMessage(
      defaultRequestReminderMessage({
        senderName,
        shopName,
        hasOrderedBefore: requesters.length > 0,
      })
    );
    setError(null);
    setResult(null);
    setCopied(false);
    // Reset only when the dialog opens so in-progress edits aren't clobbered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const allRecipients = useMemo(
    () => [...baseRecipients, ...extraRecipients],
    [baseRecipients, extraRecipients]
  );
  const chosen = allRecipients.filter((row) => selected.has(row.email));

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
    setExtraRecipients((prev) => [
      ...prev,
      ...fresh.map((email) => ({ email, hint: "Added by you" })),
    ]);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const email of parts) next.add(email);
      return next;
    });
    setAddDraft("");
    setError(null);
  };

  const toggle = (email: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(
        requestReminderCopyText(message, shareUrl)
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn’t copy — select the message and copy it manually.");
    }
  };

  const send = async () => {
    if (chosen.length === 0 || !message.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in.");
      const res = await emailClientStoreRequestReminder(token, store.id, {
        recipients: chosen.map((row) => ({ email: row.email, name: row.name })),
        subject: subject.trim() || undefined,
        message: message.trim(),
      });
      setResult({ sent: res.sent, failed: res.failed, devMode: res.devMode });
      onSent?.(res.reminders || []);
      if (res.sent === 0) {
        setError(
          res.results.find((row) => row.error)?.error ||
            "None of the emails could be sent."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reminder.");
    } finally {
      setSending(false);
    }
  };

  const notPublished = store.status !== "published";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(90vh,780px)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b border-[#ebebeb] px-6 pb-4 pt-6 text-left">
          <DialogTitle className="pr-8 text-[18px] font-semibold tracking-tight text-[#121a2e]">
            Send a reminder
          </DialogTitle>
          <DialogDescription className="text-[13px] leading-relaxed text-[#5a6478]">
            A friendly nudge with the store link so{" "}
            {store.company || store.customerName || "your client"} can send
            their next order request. Each person gets their own email.
          </DialogDescription>
        </DialogHeader>

        {result && result.sent > 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Check className="size-5" />
            </div>
            <p className="mt-4 text-[18px] font-semibold text-[#121a2e]">
              Reminder sent to {result.sent}{" "}
              {result.sent === 1 ? "person" : "people"}
            </p>
            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#5a6478]">
              {result.devMode
                ? "Email isn’t configured on this environment, so nothing was delivered — copy the message below and send it yourself."
                : "Replies come straight to your inbox. New requests will show up in Requests."}
              {result.failed > 0
                ? ` ${result.failed} couldn’t be delivered.`
                : ""}
            </p>
            <div className="mt-6 flex gap-2">
              <Button
                type="button"
                className={dashboardControlClass}
                onClick={() => void copyMessage()}
              >
                <Copy className="size-3.5" />
                {copied ? "Copied" : "Copy message"}
              </Button>
              <Button
                type="button"
                className={dashboardPrimaryButtonClass}
                onClick={() => onOpenChange(false)}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {notPublished ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-950">
                  This store is still a draft. Publish it first so the link in
                  the email opens for your customer.
                </p>
              ) : null}

              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <Label className="text-[13px] font-medium text-[#303030]">
                    Send to
                  </Label>
                  <span className="text-[12px] text-[#8a8a8a]">
                    {chosen.length} selected
                  </span>
                </div>
                {allRecipients.length === 0 ? (
                  <p className="mt-2 rounded-lg border border-dashed border-[#d4d4d8] bg-[#fafafa] px-3 py-3 text-[12px] text-[#8a8a8a]">
                    No saved contacts yet — add an email below.
                  </p>
                ) : (
                  <ul className="mt-2 max-h-[200px] divide-y divide-[#ebebeb] overflow-y-auto rounded-xl border border-[#e3e3e3]">
                    {allRecipients.map((row) => {
                      const checked = selected.has(row.email);
                      return (
                        <li key={row.email}>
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
                            {extraRecipients.some((x) => x.email === row.email) ? (
                              <button
                                type="button"
                                aria-label={`Remove ${row.email}`}
                                className="rounded p-1 text-[#8a8a8a] hover:bg-[#f1f1f1] hover:text-[#303030]"
                                onClick={(event) => {
                                  event.preventDefault();
                                  setExtraRecipients((prev) =>
                                    prev.filter((x) => x.email !== row.email)
                                  );
                                  setSelected((prev) => {
                                    const next = new Set(prev);
                                    next.delete(row.email);
                                    return next;
                                  });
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
                <div className="mt-2 flex gap-2">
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

              <div>
                <Label className="text-[13px] font-medium text-[#303030]">
                  Subject
                </Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1.5 h-9 border-[#e3e3e3] text-[13px]"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <Label className="text-[13px] font-medium text-[#303030]">
                    Message
                  </Label>
                  <span className="text-[11px] text-[#8a8a8a]">
                    {"{name}"} becomes each person’s first name
                  </span>
                </div>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="mt-1.5 min-h-[180px] border-[#e3e3e3] text-[13px] leading-relaxed"
                />
                <p className="mt-1.5 text-[12px] text-[#8a8a8a]">
                  We add a “Start an order request” button that opens{" "}
                  <span className="break-all font-medium text-[#303030]">
                    {shareUrl || "your store link"}
                  </span>
                  .
                </p>
              </div>

              {error ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-800">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#ebebeb] bg-[#fafafa] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                className={dashboardControlClass}
                disabled={!shareUrl}
                onClick={() => void copyMessage()}
              >
                <Copy className="size-3.5" />
                {copied ? "Copied" : "Copy to text instead"}
              </Button>
              <Button
                type="button"
                className={dashboardPrimaryButtonClass}
                disabled={
                  sending || chosen.length === 0 || !message.trim() || notPublished
                }
                onClick={() => void send()}
              >
                {sending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : chosen.length > 1 ? (
                  <Send className="size-3.5" />
                ) : (
                  <Mail className="size-3.5" />
                )}
                {sending
                  ? "Sending…"
                  : `Send to ${chosen.length} ${
                      chosen.length === 1 ? "person" : "people"
                    }`}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
