"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export function TableQrCard({
  tableNumber,
  label,
  branchName,
  qrToken,
  capacity,
}: {
  tableNumber: string;
  label: string;
  branchName: string;
  qrToken: string;
  capacity: number;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [fullUrl, setFullUrl] = useState<string>(`/t/${qrToken}`);

  useEffect(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const url = `${origin}/t/${qrToken}`;
    setFullUrl(url);
    QRCode.toDataURL(url, {
      width: 360,
      margin: 2,
      color: { dark: "#171717", light: "#FFFFFF" },
    }).then(setDataUrl).catch(console.error);
  }, [qrToken]);

  const downloadPng = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `Chatkara-Table-${tableNumber}-QR.png`;
    a.click();
  };

  return (
    <div className="flex flex-col items-center rounded-xl border border-[#EAEAEA] bg-white p-5 text-center break-inside-avoid">
      <div className="font-serif text-sm font-bold tracking-[0.14em] text-[#171717]">CHATKARA</div>
      <div className="text-[10px] uppercase tracking-widest text-[#C49A55]">{branchName}</div>
      <div className="mt-3 overflow-hidden rounded-xl border border-[#EAEAEA] bg-white p-2">
        {dataUrl ? (
          <img src={dataUrl} alt={`QR Code for ${label}`} className="h-40 w-40 object-contain" />
        ) : (
          <div className="h-40 w-40 animate-pulse bg-[#F3F1EB]" />
        )}
      </div>
      <div className="mt-3 text-base font-bold text-[#171717]">{label}</div>
      <div className="text-[11px] text-[#6B665D]">Scan to browse menu & order • {capacity} seats</div>
      <div className="no-print mt-3 flex w-full items-center justify-center gap-2">
        <Button size="sm" variant="outline" onClick={downloadPng} disabled={!dataUrl}>
          <Download className="h-3.5 w-3.5" />
          PNG
        </Button>
        <a
          href={fullUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#171717] px-3 text-xs font-medium text-white hover:bg-[#2c2c2c]"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Test QR
        </a>
      </div>
    </div>
  );
}
