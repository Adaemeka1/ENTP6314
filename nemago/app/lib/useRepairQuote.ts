"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type RepairQuote = {
  request_id: string;
  issue_summary: string;
  repair_description: string;
  photo_id: string;
  parts_cents: number;
  labor_cents: number;
  credit_cents: number;
  net_due_cents: number;
  mechanic_payout_cents: number;
  nemago_labor_cut_cents: number;
  repair_date: string;
  window_start: string;
  window_end: string;
  // approved: repair may start; balance_due: repair finished, waiting for payment.
  // paid: only repairs paid up front under the earlier flow.
  // cancelled: the technician couldn't do an approved repair (repair-cancel.sql).
  status: "sent" | "approved" | "balance_due" | "paid" | "completed" | "declined" | "withdrawn" | "cancelled";
  cancel_reason?: string | null;
  payout_status: "none" | "pending" | "paid_out" | "failed";
};

// Looks up the repair quote for a job and keeps it fresh. This reads its own table,
// so if repair.sql hasn't been run yet the quote is simply "none" and the rest of
// the screen is unaffected. Pass null to switch it off.
export function useRepairQuote(requestId: string | null, poll = true) {
  const [quote, setQuote] = useState<RepairQuote | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const reload = useCallback(async () => {
    if (!requestId) return;
    const { data, error } = await createClient()
      .from("repair_quotes")
      .select("*")
      .eq("request_id", requestId)
      .maybeSingle();
    setUnavailable(!!error);
    setQuote(error ? null : ((data as RepairQuote | null) ?? null));
    setLoadedFor(requestId);
  }, [requestId]);

  useEffect(() => {
    if (!requestId) return;
    reload();
    if (!poll) return;
    const timer = setInterval(reload, 5000);
    return () => clearInterval(timer);
  }, [requestId, reload, poll]);

  // Only report a quote that belongs to the request being asked about.
  const mine = requestId && loadedFor === requestId && quote?.request_id === requestId ? quote : null;
  // loaded: we have an answer. unavailable: the table isn't there (repair.sql not run yet).
  return { quote: mine, reload, loaded: !!requestId && loadedFor === requestId, unavailable };
}
