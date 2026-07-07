"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function getToken() {
  const { createClientComponentClient } = await import("@supabase/auth-helpers-nextjs");
  const supabase = createClientComponentClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

const STATUS_COLORS: Record<string, string> = {
  scheduled:   "bg-[#0075DE]/10 text-[#0075DE] border-[#0075DE]/20",
  completed:   "bg-[#1AAE39]/10 text-[#1AAE39] border-[#1AAE39]/20",
  cancelled:   "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/20",
  rescheduled: "bg-[#DD5B00]/10 text-[#DD5B00] border-[#DD5B00]/20",
};

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("scheduled");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const token = await getToken();
      const q = new URLSearchParams({ status: statusFilter, limit: "50" });
      const res = await fetch(`${BASE}/api/meetings?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMeetings(data.meetings ?? []);
      }
      setLoading(false);
    })();
  }, [statusFilter]);

  const handleCancel = async (id: string) => {
    if (!confirm("Cancel this meeting?")) return;
    const token = await getToken();
    await fetch(`${BASE}/api/meetings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: "cancelled" }),
    });
    setMeetings((prev) => prev.map((m) => m.id === id ? { ...m, status: "cancelled" } : m));
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  };

  // Group by date
  const grouped: Record<string, any[]> = {};
  for (const m of meetings) {
    const key = formatDate(m.scheduled_at);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(m);
  }

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[32px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-1 leading-none font-sans">
            Meetings
          </h1>
          <p className="text-[14px] text-[#615D59]">{meetings.length} scheduled meetings listed</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex p-0.5 rounded-full border border-[#E6E6E6] bg-[#F6F5F4] w-max shadow-notion-1">
        {["scheduled", "completed", "cancelled"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`h-9 px-5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
              statusFilter === s
                ? "bg-white text-[rgba(0,0,0,0.95)] border border-[#E6E6E6] shadow-notion-1"
                : "text-[#615D59] hover:text-[rgba(0,0,0,0.95)]"
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array(3).fill(0).map((_, i) => (
            <div key={i} className="h-24 bg-white border border-[#E6E6E6] rounded-[12px] animate-pulse" />
          ))}
        </div>
      ) : meetings.length === 0 ? (
        <div className="text-center py-20 bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1">
          <p className="text-[#615D59] text-sm">No {statusFilter} meetings found.</p>
          {statusFilter === "scheduled" && (
            <p className="text-xs text-[#A39E98] mt-1">Meetings get booked automatically when a prospect agrees during a call.</p>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([date, dayMeetings]) => (
            <div key={date} className="space-y-3">
              <p className="text-xs font-semibold text-[#615D59] uppercase tracking-wider pl-1">{date}</p>
              <div className="space-y-3">
                {dayMeetings.map((meeting) => (
                  <div
                    key={meeting.id}
                    className="bg-white border border-[#E6E6E6] hover:border-[#DDDDDD] rounded-[12px] p-5 flex flex-wrap items-center justify-between gap-4 transition-all duration-100 shadow-notion-1"
                  >
                    <div className="flex items-center gap-5">
                      {/* Time block */}
                      <div className="text-center w-16 shrink-0">
                        <p className="text-sm font-bold text-[rgba(0,0,0,0.95)] font-sans">
                          {formatTime(meeting.scheduled_at)}
                        </p>
                        <p className="text-xs text-[#615D59] font-mono mt-0.5">{meeting.duration_min}m</p>
                      </div>
                      <div className="w-px h-8 bg-[#E6E6E6] shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[rgba(0,0,0,0.95)]">{meeting.attendee_name}</p>
                        <p className="text-xs font-mono text-[#615D59] mt-0.5">{meeting.attendee_phone}</p>
                        {meeting.attendee_email && (
                          <p className="text-xs text-[#A39E98] mt-0.5">{meeting.attendee_email}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className={`inline-flex items-center h-6 px-2.5 rounded-[5px] border text-xs font-semibold ${STATUS_COLORS[meeting.status] ?? "bg-white border-[#E6E6E6] text-[#615D59]"}`}>
                        {meeting.status}
                      </span>
                      {meeting.lead_id && (
                        <Link
                          href={`/leads/${meeting.lead_id}`}
                          className="h-8 px-3 inline-flex items-center text-xs font-semibold bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] rounded-[8px] transition-all active:scale-[0.96]"
                        >
                          View Lead
                        </Link>
                      )}
                      {meeting.status === "scheduled" && (
                        <button
                          onClick={() => handleCancel(meeting.id)}
                          className="h-8 px-3 text-xs font-semibold bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/20 text-[#EF4444] rounded-[8px] transition-all active:scale-[0.96] cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
