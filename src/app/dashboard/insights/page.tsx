"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, RefreshCw } from "lucide-react";
import { Badge, Button, Card, PageHeader, Skeleton } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default function AiInsightsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/insights");
    if (r.ok) setData(await r.json());
    setLoading(false);
  };

  useEffect(() => {
    load();
    window.addEventListener("chatkara-branch-change", load);
    return () => window.removeEventListener("chatkara-branch-change", load);
  }, []);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="AI Business Intelligence"
        subtitle="Actionable operational recommendations computed transparently from live SQL order, inventory & customer records."
        actions={
          <Button size="sm" variant="outline" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" /> Re-Analyze
          </Button>
        }
      />

      {loading || !data ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44" />)}
        </div>
      ) : (
        <>
          <Card className="p-4 flex flex-wrap items-center justify-between gap-2 bg-[#FBF6EC] border-[#E8D5B0]">
            <div className="flex items-center gap-2 text-xs text-[#8A6D3B]">
              <Sparkles className="h-4 w-4 text-[#E87932]" />
              <span><strong>Engine:</strong> {data.engine.replace(/_/g, " ")} — {data.note}</span>
            </div>
            <span className="text-[10px] text-[#7D6843]">Updated {formatDateTime(data.generatedAt)}</span>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {data.insights.map((ins: any) => (
              <Card key={ins.id} className="p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="gold">{ins.category}</Badge>
                  <Badge tone={ins.priority === "HIGH" ? "error" : ins.priority === "MEDIUM" ? "warning" : "info"}>
                    {ins.priority} Priority
                  </Badge>
                </div>
                <h3 className="font-serif text-lg font-bold text-[#171717]">{ins.title}</h3>
                <p className="text-xs text-[#525252]">{ins.summary}</p>
                <div className="rounded-lg bg-[#FAF9F5] border border-[#EAEAEA] px-3 py-2 text-[11px] text-[#6B665D]">
                  <strong>Evidence:</strong> {ins.evidence}
                </div>
                <div className="rounded-lg bg-[#FDF7F2] border border-[#F6D3BA] px-3 py-2 text-[11px] text-[#C85A17]">
                  <strong>Recommended Action:</strong> {ins.recommendation}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
