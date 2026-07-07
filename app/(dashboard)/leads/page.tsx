"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { leadsApi } from "@/lib/api";
import { Lead } from "@/types";
import { C, STATUS_CFG, SCORE_CFG, SHADOW } from "@/lib/design";

function Badge({ bg, bd, fg, children }: { bg: string; bd: string; fg: string; children: React.ReactNode }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "4px",
      height: "22px", padding: "0 8px",
      background: bg, border: `1px solid ${bd}`, color: fg,
      borderRadius: "5px", fontSize: "11px", fontWeight: 600,
    }}>
      {children}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const c = STATUS_CFG[status] ?? { bg: C.surface3, bd: C.border, fg: C.text2 };
  return <Badge bg={c.bg} bd={c.bd} fg={c.fg}>{status.replace("_", " ")}</Badge>;
}

function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return <span style={{ color: C.text3, fontSize: "13px" }}>—</span>;
  const c = SCORE_CFG[score];
  if (!c) return null;
  return <Badge bg={c.bg} bd={c.bd} fg={c.fg}>{c.icon} {score}</Badge>;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Quick call & Modal states
  const [callingId, setCallingId] = useState<string | null>(null);
  const [showQuickCall, setShowQuickCall] = useState(false);
  const [quickCallNumber, setQuickCallNumber] = useState("");
  const [quickCallName, setQuickCallName] = useState("");
  const [isSubmittingQuickCall, setIsSubmittingQuickCall] = useState(false);

  const fetchLeads = () => {
    setLoading(true);
    leadsApi.list({ page, status: statusFilter === "all" ? undefined : statusFilter, search: search || undefined })
      .then((r: { leads: Lead[]; page: number }) => {
        setLeads(r.leads);
        // Fallback or calculate pages (the list API doesn't return total count directly, we can assume single page or next pages if length === 50)
        setTotalPages(r.leads.length < 50 ? page : page + 1);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchLeads();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLeads();
  };

  const handleCall = async (id: string) => {
    setCallingId(id);
    await leadsApi.triggerCall(id);
    setCallingId(null);
    fetchLeads();
  };

  const handleQuickCallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCallNumber || !quickCallName) return;
    setIsSubmittingQuickCall(true);
    try {
      await leadsApi.quickCall({ phone: quickCallNumber, business_name: quickCallName });
      setShowQuickCall(false);
      setQuickCallNumber("");
      setQuickCallName("");
      fetchLeads();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmittingQuickCall(false);
    }
  };

  return (
    <div className="animate-fadeIn" style={{ padding: "32px 40px", maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>
      
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <h1 style={{ fontSize: "26px", fontWeight: 700, color: C.text, letterSpacing: "-0.025em", lineHeight: 1.2 }}>Leads</h1>
          <p style={{ fontSize: "13px", color: C.text3, marginTop: "6px" }}>Manage and execute qualification calls</p>
        </div>
        <button onClick={() => setShowQuickCall(true)} className="btn-primary">
          📞 Quick Call Number
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "14px 18px", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", boxShadow: SHADOW }}>
        <form onSubmit={handleSearchSubmit} style={{ flex: 1, display: "flex", gap: "8px", minWidth: "250px" }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search business name or phone..."
            style={{
              flex: 1,
              height: "34px",
              padding: "0 12px",
              background: C.surface3,
              border: `1px solid ${C.border2}`,
              borderRadius: "7px",
              color: C.text,
              fontSize: "13px",
            }}
          />
          <button type="submit" className="btn-ghost" style={{ height: "34px" }}>
            Search
          </button>
        </form>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "12px", color: C.text3 }}>Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            style={{
              height: "34px",
              padding: "0 12px",
              background: C.surface3,
              border: `1px solid ${C.border2}`,
              borderRadius: "7px",
              color: C.text,
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="calling">Calling</option>
            <option value="connected">Connected</option>
            <option value="qualified">Qualified</option>
            <option value="not_interested">Not Interested</option>
            <option value="booked">Booked</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Leads Table */}
      <div style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: "12px", overflow: "hidden", boxShadow: SHADOW }}>
        {loading ? (
          <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {Array(8).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: "44px", borderRadius: "6px" }} />)}
          </div>
        ) : leads.length === 0 ? (
          <div style={{ padding: "80px 40px", textAlign: "center", color: C.text3, fontSize: "14px" }}>
            No leads found.
          </div>
        ) : (
          <table className="vl-table">
            <thead>
              <tr>
                {["Business Name", "Phone", "City", "Status", "Score", "Category", "Actions"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <Link
                      href={`/leads/${lead.id}`}
                      style={{ color: C.text, fontWeight: 600, textDecoration: "none", fontSize: "13px" }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = C.blue; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = C.text; }}
                    >
                      {lead.business_name}
                    </Link>
                  </td>
                  <td style={{ fontFamily: "monospace", fontSize: "12px", color: C.text2 }}>{lead.phone}</td>
                  <td style={{ fontSize: "12px", color: C.text2 }}>{lead.city}</td>
                  <td><StatusBadge status={lead.status} /></td>
                  <td><ScoreBadge score={lead.qualification_score} /></td>
                  <td style={{ fontSize: "12px", color: C.text3 }}>{lead.category || "—"}</td>
                  <td>
                    <button
                      disabled={callingId !== null || lead.status === "calling"}
                      onClick={() => handleCall(lead.id)}
                      style={{
                        height: "26px",
                        padding: "0 10px",
                        fontSize: "11px",
                        fontWeight: 600,
                        background: lead.status === "calling" ? C.amberDim : C.blueDim,
                        border: `1px solid ${lead.status === "calling" ? C.amberRing : C.blueRing}`,
                        color: lead.status === "calling" ? C.amber : C.blue,
                        borderRadius: "6px",
                        cursor: "pointer",
                        transition: "opacity 0.1s",
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.8"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
                    >
                      {callingId === lead.id ? "Queuing..." : lead.status === "calling" ? "Calling..." : "📞 Call"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "12px", marginTop: "8px" }}>
          <button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className="btn-ghost"
            style={{ height: "32px", padding: "0 12px" }}
          >
            Previous
          </button>
          <span style={{ fontSize: "12px", color: C.text2 }}>
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
            className="btn-ghost"
            style={{ height: "32px", padding: "0 12px" }}
          >
            Next
          </button>
        </div>
      )}

      {/* Quick Call Modal */}
      {showQuickCall && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 999, backdropFilter: "blur(4px)"
        }}>
          <div style={{
            background: C.surface2, border: `1px solid ${C.border2}`, borderRadius: "12px",
            padding: "24px", width: "400px", maxWidth: "90%", boxShadow: "0 20px 48px rgba(0,0,0,0.5)"
          }}>
            <h2 style={{ fontSize: "16px", fontWeight: 700, color: C.text, marginBottom: "16px" }}>📞 Quick Call Number</h2>
            <form onSubmit={handleQuickCallSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "11px", fontWeight: 600, color: C.text3, textTransform: "uppercase" }}>Business / Contact Name</label>
                <input
                  required
                  value={quickCallName}
                  onChange={(e) => setQuickCallName(e.target.value)}
                  placeholder="e.g. Zara Boutique"
                  style={{
                    height: "36px", padding: "0 12px",
                    background: C.surface3, border: `1px solid ${C.border2}`, borderRadius: "7px",
                    color: C.text, fontSize: "13px"
                  }}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "11px", fontWeight: 600, color: C.text3, textTransform: "uppercase" }}>Phone Number</label>
                <input
                  required
                  type="tel"
                  value={quickCallNumber}
                  onChange={(e) => setQuickCallNumber(e.target.value)}
                  placeholder="e.g. +919999999999"
                  style={{
                    height: "36px", padding: "0 12px",
                    background: C.surface3, border: `1px solid ${C.border2}`, borderRadius: "7px",
                    color: C.text, fontSize: "13px"
                  }}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                <button type="button" onClick={() => setShowQuickCall(false)} className="btn-ghost" style={{ height: "36px" }}>
                  Cancel
                </button>
                <button type="submit" disabled={isSubmittingQuickCall} className="btn-primary" style={{ height: "36px" }}>
                  {isSubmittingQuickCall ? "Calling..." : "Call Now"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
