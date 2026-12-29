"use client";

import React, { useEffect, useState } from "react";
import { Plus, Clock, LogIn, LogOut } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/ui/primitives";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function StaffAttendancePage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>({ staff: [], attendance: [], shifts: [], leaves: [] });
  const [tab, setTab] = useState<"TEAM" | "ATTENDANCE" | "SHIFTS" | "LEAVES">("TEAM");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", role: "CASHIER", designation: "", hourlyRate: 200 });

  const load = async () => {
    const r = await fetch("/api/staff");
    if (r.ok) setData(await r.json());
  };

  useEffect(() => {
    load();
    window.addEventListener("chatkara-branch-change", load);
    return () => window.removeEventListener("chatkara-branch-change", load);
  }, []);

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Could not create staff");
    toast.success("Staff account created");
    setAddOpen(false);
    load();
  };

  const toggleActive = async (staffId: string, current: number) => {
    await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffId, isActive: current === 0 }),
    });
    toast.success("Staff status updated");
    load();
  };

  const clock = async (action: "CLOCK_IN" | "CLOCK_OUT", userId?: string) => {
    const r = await fetch("/api/staff/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId }),
    });
    const d = await r.json();
    if (!r.ok) return toast.error(d.error || "Clock action failed");
    toast.success(action === "CLOCK_IN" ? "Clocked in!" : `Clocked out (${d.totalHours}h logged)`);
    load();
  };

  const decideLeave = async (id: string, status: "APPROVED" | "REJECTED") => {
    await fetch("/api/staff/leaves", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    toast.success(`Leave ${status.toLowerCase()}`);
    load();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Staff, Attendance & Shifts"
        subtitle="Manage team accounts, roles, clock-in/out hours, weekly shifts & leave approvals."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => clock("CLOCK_IN")}>
              <LogIn className="h-3.5 w-3.5 text-emerald-600" /> Clock In
            </Button>
            <Button size="sm" variant="outline" onClick={() => clock("CLOCK_OUT")}>
              <LogOut className="h-3.5 w-3.5 text-amber-600" /> Clock Out
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Staff
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#EAEAEA] bg-white p-1 w-fit">
        {(["TEAM", "ATTENDANCE", "SHIFTS", "LEAVES"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${tab === t ? "bg-[#171717] text-white" : "text-[#525252]"}`}>
            {t === "TEAM" ? "Staff Directory" : t === "ATTENDANCE" ? "Attendance Log" : t === "SHIFTS" ? "Weekly Shifts" : "Leave Requests"}
          </button>
        ))}
      </div>

      {tab === "TEAM" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Hourly Rate</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-[#F3F1EB]">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {data.staff.map((s: any) => (
                  <tr key={s.id} className="hover:bg-[#FAF9F5]">
                    <td className="px-4 py-3"><div className="font-semibold">{s.full_name}</div><div className="text-[10px] text-[#6B665D]">{s.email}</div></td>
                    <td className="px-4 py-3"><Badge tone="gold">{ROLE_LABELS[s.role as Role] || s.role}</Badge></td>
                    <td className="px-4 py-3 text-[#6B665D]">{s.branch_name || "All Branches"}</td>
                    <td className="px-4 py-3">₹{s.hourly_rate}/hr</td>
                    <td className="px-4 py-3"><Badge tone={s.is_active ? "success" : "error"}>{s.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {s.role !== "OWNER" && (
                        <Button size="sm" variant="outline" onClick={() => toggleActive(s.id, s.is_active)}>
                          {s.is_active ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "ATTENDANCE" && (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Staff</th><th className="px-4 py-3">Clock In</th><th className="px-4 py-3">Clock Out</th><th className="px-4 py-3">Hours</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {data.attendance.map((a: any) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5">{a.work_date}</td>
                  <td className="px-4 py-2.5 font-semibold">{a.full_name}</td>
                  <td className="px-4 py-2.5">{formatDateTime(a.clock_in)}</td>
                  <td className="px-4 py-2.5">{a.clock_out ? formatDateTime(a.clock_out) : <Badge tone="success">On Duty</Badge>}</td>
                  <td className="px-4 py-2.5 font-mono">{a.total_hours ? `${a.total_hours}h` : "—"}</td>
                  <td className="px-4 py-2.5"><Badge tone={a.status === "LATE" ? "warning" : "success"}>{a.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === "SHIFTS" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {data.shifts.slice(0, 18).map((sh: any) => (
            <Card key={sh.id} className="p-4 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold">{sh.full_name}</div>
                <div className="text-[#6B665D]">{DAYS[sh.day_of_week]} • {sh.role_label}</div>
              </div>
              <Badge tone="neutral"><Clock className="h-3 w-3" /> {sh.start_time}–{sh.end_time}</Badge>
            </Card>
          ))}
        </div>
      )}

      {tab === "LEAVES" && (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] text-[10px] uppercase text-[#6B665D]">
              <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Dates</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EB]">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {data.leaves.map((l: any) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 font-semibold">{l.full_name}</td>
                  <td className="px-4 py-3">{l.start_date} → {l.end_date}</td>
                  <td className="px-4 py-3 text-[#6B665D]">{l.reason}</td>
                  <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                  <td className="px-4 py-3 text-right space-x-1">
                    {l.status === "PENDING" && (
                      <>
                        <Button size="sm" onClick={() => decideLeave(l.id, "APPROVED")}>Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => decideLeave(l.id, "REJECTED")}>Reject</Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Create Staff Account">
        <form onSubmit={addStaff} className="space-y-3">
          <div><Label>Full Name *</Label><Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Email *</Label><Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label>Password *</Label><Input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Role</Label>
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="MANAGER">Manager</option>
                <option value="CASHIER">Cashier</option>
                <option value="KITCHEN">Kitchen Staff</option>
                <option value="DELIVERY">Delivery Partner</option>
              </Select>
            </div>
            <div><Label>Hourly Rate (₹)</Label><Input type="number" value={form.hourlyRate} onChange={(e) => setForm({ ...form, hourlyRate: Number(e.target.value) })} /></div>
          </div>
          <Button type="submit" className="w-full">Create Account</Button>
        </form>
      </Modal>
    </div>
  );
}
