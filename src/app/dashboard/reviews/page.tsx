"use client";

import React, { useEffect, useState } from "react";
import { Star, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, PageHeader, StatusBadge, Badge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default function ReviewsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [reviews, setReviews] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, avgRating: 0, openComplaints: 0 });

  const load = async () => {
    const r = await fetch("/api/reviews");
    if (r.ok) {
      const d = await r.json();
      setReviews(d.reviews || []);
      setStats(d.stats || { total: 0, avgRating: 0, openComplaints: 0 });
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setComplaintStatus = async (id: string, complaintStatus: "OPEN" | "IN_PROGRESS" | "RESOLVED") => {
    const r = await fetch("/api/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, complaintStatus }),
    });
    if (r.ok) {
      toast.success(`Complaint marked ${complaintStatus.replace("_", " ")}`);
      load();
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Customer Feedback & Complaints"
        subtitle="Order-linked ratings and OPEN → IN PROGRESS → RESOLVED complaint resolution workflow."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4 flex items-center justify-between">
          <div><div className="text-[11px] text-[#6B665D]">Average Rating</div><div className="mt-1 text-2xl font-bold">{stats.avgRating} ★</div></div>
          <Star className="h-6 w-6 fill-[#E87932] text-[#E87932]" />
        </Card>
        <Card className="p-4"><div className="text-[11px] text-[#6B665D]">Total Verified Reviews</div><div className="mt-1 text-2xl font-bold">{stats.total}</div></Card>
        <Card className="p-4 flex items-center justify-between">
          <div><div className="text-[11px] text-[#6B665D]">Open Complaints</div><div className="mt-1 text-2xl font-bold text-red-600">{stats.openComplaints}</div></div>
          <AlertCircle className="h-6 w-6 text-red-500" />
        </Card>
      </div>

      <div className="space-y-3">
        {reviews.map((rev) => (
          <Card key={rev.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-[#171717]">{rev.customer_name}</span>
                  <Badge tone={rev.overall_rating >= 4 ? "success" : rev.overall_rating === 3 ? "warning" : "error"}>
                    {rev.overall_rating} / 5 ★
                  </Badge>
                  {rev.order_number && <span className="font-mono text-[10px] text-[#6B665D]">{rev.order_number}</span>}
                </div>
                <div className="mt-0.5 text-[10px] text-[#8A857C]">
                  {rev.branch_name} • Food: {rev.food_rating ?? "—"}★ • Service: {rev.service_rating ?? "—"}★
                  {rev.delivery_rating ? ` • Delivery: ${rev.delivery_rating}★` : ""} • {formatDateTime(rev.created_at)}
                </div>
              </div>
              {rev.is_complaint === 1 && <StatusBadge status={rev.complaint_status || "OPEN"} />}
            </div>
            {rev.comment && <p className="mt-3 text-sm text-[#171717]">{rev.comment}</p>}
            {rev.suggestion && <p className="mt-1 text-xs italic text-[#6B665D]">Suggestion: {rev.suggestion}</p>}
            {rev.is_complaint === 1 && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#F3F1EB] pt-3">
                <Button size="sm" variant="outline" onClick={() => setComplaintStatus(rev.id, "IN_PROGRESS")}>
                  Mark In Progress
                </Button>
                <Button size="sm" onClick={() => setComplaintStatus(rev.id, "RESOLVED")}>
                  Resolve Complaint
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
