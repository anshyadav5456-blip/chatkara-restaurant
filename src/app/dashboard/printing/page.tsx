"use client";

import React, { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Badge, Button, Card, PageHeader } from "@/components/ui/primitives";
import { KitchenTicketView } from "@/components/print/PrintableDocs";
import { formatDateTime } from "@/lib/utils";

export default function KitchenPrintingPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/print-logs").then((r) => r.json()).then((d) => setLogs(d.logs || []));
  }, []);

  const sampleTicket = {
    order_number: "CHK-TEST-80MM",
    order_type: "DINE_IN",
    table_number: "03",
    created_at: new Date().toISOString(),
    subtotal: 685,
    discount_amount: 0,
    tax_amount: 34.25,
    total_amount: 719.25,
    payment_method: "PAY_AT_COUNTER",
    payment_status: "PENDING",
    notes: "Allergic to peanuts — use clean wok",
    items: [
      { item_name: "Smoked Paneer Tikka", quantity: 1, unit_price: 360, line_total: 360, instructions: "Extra charred" },
      { item_name: "Burnt Garlic Butter Naan", quantity: 2, unit_price: 95, line_total: 190, instructions: "Less butter" },
    ],
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="no-print">
        <PageHeader
          title="Kitchen Printing & Thermal Hub"
          subtitle="80mm browser-formatted Kitchen Order Tickets (KOT), GST receipts & reprint history."
          actions={
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print Test 80mm Ticket
            </Button>
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-5 flex flex-col items-center">
          <div className="no-print mb-3 text-xs font-semibold uppercase tracking-wider text-[#C49A55]">
            80mm Thermal KOT Preview
          </div>
          <KitchenTicketView order={sampleTicket} />
        </Card>

        <div className="no-print space-y-5 lg:col-span-7">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Silent Automatic Thermal Printing Guide</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">
              Browser printing works immediately for any USB/Bluetooth/Wi-Fi 58mm or 80mm ESC/POS printer using the included <code>@media print</code> thermal CSS rules. For unattended <strong>zero-click silent printing</strong> in production kitchens, deploy one of:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[#525252]">
              <li><strong>QZ Tray</strong> local WebSocket bridge sending raw ESC/POS bytes to USB/LAN thermal printers.</li>
              <li><strong>PrintNode</strong> cloud agent polling Chatkara&apos;s order SSE stream.</li>
              <li><strong>Chrome Kiosk Flag</strong> (<code>--kiosk-printing</code>) on a dedicated kitchen station connected to a default thermal printer.</li>
            </ul>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-[#EAEAEA] px-5 py-3 text-sm font-semibold">Print &amp; Reprint Audit History</div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                <tr><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Order</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Printed By</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F3F1EB]">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 text-[#6B665D]">{formatDateTime(l.created_at)}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold">{l.order_number || "—"}</td>
                    <td className="px-4 py-2.5"><Badge tone={l.reprint ? "warning" : "neutral"}>{l.print_type}{l.reprint ? " (REPRINT)" : ""}</Badge></td>
                    <td className="px-4 py-2.5">{l.actor_name || "System"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </div>
  );
}
