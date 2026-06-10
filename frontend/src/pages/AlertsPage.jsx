/**
 * AlertsPage - Module 4
 * Beautiful notification feed with AI-generated messages.
 */
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell, CheckCheck, BellOff, Clock,
  Target, ChevronRight, Sparkles
} from "lucide-react";
import { getAlerts, markRead, markAllRead } from "../api/alerts";
import { Button, Card, PageHeader } from "../components/ui";
import { timeAgo } from "../utils";

// Map alert types to emoji and colors
const ALERT_META = {
  goal_created:  { emoji: "", color: "#16a34a", bg: "rgba(22,163,74,0.08)",   label: "New Goal"     },
  reminder:      { emoji: "", color: "#2563eb", bg: "rgba(37,99,235,0.08)",   label: "Reminder"     },
  milestone_25:  { emoji: "", color: "#16a34a", bg: "rgba(22,163,74,0.08)",   label: "Milestone"    },
  milestone_50:  { emoji: "", color: "#7c3aed", bg: "rgba(124,58,237,0.08)",  label: "Milestone"    },
  milestone_75:  { emoji: "", color: "#d97706", bg: "rgba(217,119,6,0.08)",   label: "Milestone"    },
  almost_there:  { emoji: "", color: "#16a34a", bg: "rgba(22,163,74,0.08)",   label: "Almost There" },
  goal_complete: { emoji: "", color: "#d97706", bg: "rgba(217,119,6,0.08)",   label: "Complete!"    },
  pace_warning:  { emoji: "", color: "#dc2626", bg: "rgba(220,38,38,0.08)",   label: "Warning"      },
  deadline_30:   { emoji: "", color: "#d97706", bg: "rgba(217,119,6,0.08)",   label: "30 Days"      },
  deadline_7:    { emoji: "", color: "#16a34a", bg: "rgba(22,163,74,0.08)",   label: "7 Days"       },
};

const DEFAULT_META = { emoji: "📢", color: "#64748b", bg: "rgba(100,116,139,0.08)", label: "Update" };

export default function AlertsPage() {
  const qc = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["alerts", { unreadOnly }],
    queryFn: () => getAlerts(unreadOnly),
    select: (res) => res.data?.results ?? res.data ?? [],
    refetchInterval: 30_000,
  });

  const alerts = data ?? [];
  const unreadCount = alerts.filter((a) => !a.is_read).length;

  const markReadMutation = useMutation({
    mutationFn: markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const markAllMutation = useMutation({
    mutationFn: markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts"] }),
  });

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Alerts</h1>
          <p style={styles.subtitle}>
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}`
              : "All caught up"}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            loading={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            <CheckCheck size={14} />
            Mark all read
          </Button>
        )}
      </div>

      {/* Filter tabs */}
      <div style={styles.tabs}>
        <button
          style={{ ...styles.tab, ...(unreadOnly === false ? styles.tabActive : {}) }}
          onClick={() => setUnreadOnly(false)}
        >
          All
          {alerts.length > 0 && (
            <span style={styles.tabCount}>{alerts.length}</span>
          )}
        </button>
        <button
          style={{ ...styles.tab, ...(unreadOnly === true ? styles.tabActive : {}) }}
          onClick={() => setUnreadOnly(true)}
        >
          Unread
          {unreadCount > 0 && (
            <span style={{ ...styles.tabCount, background: "#16a34a", color: "#fff" }}>
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} style={styles.skeleton} />
          ))}
        </div>
      ) : alerts.length === 0 ? (
        <div style={styles.emptyWrap}>
          <div style={styles.emptyIcon}>
            <BellOff size={32} color="#94a3b8" />
          </div>
          <h3 style={styles.emptyTitle}>
            {unreadOnly ? "No unread alerts" : "No alerts yet"}
          </h3>
          <p style={styles.emptyText}>
            {unreadOnly
              ? "You are all caught up! Switch to All to see your history."
              : "Create a saving goal and we will send you AI-powered alerts about your progress, milestones and reminders."}
          </p>
          {unreadOnly && (
            <button style={styles.switchBtn} onClick={() => setUnreadOnly(false)}>
              View all alerts
            </button>
          )}

          {/* Feature preview */}
          {!unreadOnly && (
            <div style={styles.previewWrap}>
              <div style={styles.previewTitle}>
                <Sparkles size={14} color="#d97706" />
                What to expect
              </div>
              {[
                { emoji: "", text: "Welcome message when you create a goal" },
                { emoji: "", text: "Celebrations at 25%, 50%, 75% milestones" },
                { emoji: "", text: "Saving reminders when you fall behind" },
                { emoji: "", text: "Countdown alerts as your trip date approaches" },
                { emoji: "", text: "Congratulations when your goal is complete" },
              ].map((item, i) => (
                <div key={i} style={styles.previewItem}>
                  <span style={{ fontSize: 18 }}>{item.emoji}</span>
                  <span style={styles.previewText}>{item.text}</span>
                </div>
              ))}
              <p style={styles.previewNote}>
                All messages are AI-generated and personalised to your destination
              </p>
            </div>
          )}
        </div>
      ) : (
        <div style={styles.feed}>
          {alerts.map((alert, index) => {
            const meta = ALERT_META[alert.alert_type] ?? DEFAULT_META;
            const isFirst = index === 0;
            const showDate = isFirst || (
              new Date(alert.created_at).toDateString() !==
              new Date(alerts[index - 1]?.created_at).toDateString()
            );

            return (
              <div key={alert.id}>
                {/* Date separator */}
                {showDate && (
                  <div style={styles.dateSep}>
                    <div style={styles.dateLine} />
                    <span style={styles.dateLabel}>
                      {new Date(alert.created_at).toLocaleDateString("en-KE", {
                        weekday: "long", month: "short", day: "numeric"
                      })}
                    </span>
                    <div style={styles.dateLine} />
                  </div>
                )}

                {/* Alert card */}
                <div
                  style={{
                    ...styles.alertCard,
                    background: alert.is_read ? "#fff" : meta.bg,
                    borderLeft: `3px solid ${alert.is_read ? "#e2e8f0" : meta.color}`,
                  }}
                  onClick={() => !alert.is_read && markReadMutation.mutate(alert.id)}
                >
                  {/* Left: emoji */}
                  <div style={{ ...styles.alertEmoji, background: meta.bg }}>
                    {meta.emoji}
                  </div>

                  {/* Center: content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={styles.alertTop}>
                      <span style={{ ...styles.alertLabel, color: meta.color, background: meta.bg }}>
                        {meta.label}
                      </span>
                      {!alert.is_read && <div style={styles.unreadDot} />}
                    </div>
                    <p style={{
                      ...styles.alertMessage,
                      fontWeight: alert.is_read ? 400 : 500,
                    }}>
                      {alert.message}
                    </p>
                    <div style={styles.alertFooter}>
                      {alert.goal_name && (
                        <span style={styles.goalTag}>
                          <Target size={10} style={{ marginRight: 3 }} />
                          {alert.goal_name}
                        </span>
                      )}
                      <span style={styles.timeTag}>
                        <Clock size={10} style={{ marginRight: 3 }} />
                        {timeAgo(alert.created_at)}
                      </span>
                    </div>
                  </div>

                  {/* Right: mark read */}
                  {!alert.is_read && (
                    <button
                      style={styles.markReadBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        markReadMutation.mutate(alert.id);
                      }}
                      title="Mark as read"
                    >
                      <CheckCheck size={14} color="#64748b" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles = {
  page:     { padding: "28px 32px", maxWidth: 720, margin: "0 auto" },
  header:   { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  title:    { fontFamily: "Fraunces, serif", fontSize: 28, fontWeight: 700, color: "#0f172a" },
  subtitle: { fontSize: 14, color: "#64748b", marginTop: 4 },
  tabs:     { display: "flex", gap: 4, background: "#f0f4f8", borderRadius: 12, padding: 4, marginBottom: 20, width: "fit-content" },
  tab:      { display: "flex", alignItems: "center", gap: 6, padding: "7px 20px", borderRadius: 9, border: "none", background: "transparent", cursor: "pointer", fontSize: 13, fontWeight: 500, color: "#64748b", fontFamily: "DM Sans, sans-serif", transition: "all 0.15s" },
  tabActive:{ background: "#fff", color: "#0f172a", boxShadow: "0 1px 4px rgba(0,0,0,0.08)" },
  tabCount: { background: "#f0f4f8", color: "#64748b", borderRadius: 10, fontSize: 11, fontWeight: 700, padding: "1px 7px" },
  skeleton: { height: 80, background: "linear-gradient(90deg, #f0f4f8 25%, #e2e8f0 50%, #f0f4f8 75%)", borderRadius: 14, marginBottom: 8 },
  // Empty state
  emptyWrap:   { textAlign: "center", padding: "40px 24px" },
  emptyIcon:   { width: 72, height: 72, borderRadius: "50%", background: "#f0f4f8", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" },
  emptyTitle:  { fontFamily: "Fraunces, serif", fontSize: 20, fontWeight: 700, marginBottom: 8 },
  emptyText:   { color: "#64748b", fontSize: 14, lineHeight: 1.6, maxWidth: 340, margin: "0 auto" },
  switchBtn:   { marginTop: 16, padding: "8px 20px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#fff", cursor: "pointer", fontSize: 13, fontFamily: "DM Sans, sans-serif" },
  // Feature preview
  previewWrap:  { marginTop: 32, background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 24, textAlign: "left", maxWidth: 400, margin: "32px auto 0" },
  previewTitle: { display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#d97706", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 16 },
  previewItem:  { display: "flex", alignItems: "center", gap: 12, padding: "8px 0", borderBottom: "1px solid #f0f4f8" },
  previewText:  { fontSize: 13, color: "#64748b" },
  previewNote:  { fontSize: 11, color: "#94a3b8", marginTop: 14, textAlign: "center", fontStyle: "italic" },
  // Feed
  feed:       { display: "flex", flexDirection: "column", gap: 8 },
  dateSep:    { display: "flex", alignItems: "center", gap: 12, margin: "16px 0 8px" },
  dateLine:   { flex: 1, height: 1, background: "#e2e8f0" },
  dateLabel:  { fontSize: 12, color: "#94a3b8", fontWeight: 600, whiteSpace: "nowrap" },
  // Alert card
  alertCard:    { display: "flex", alignItems: "flex-start", gap: 14, padding: "14px 16px", borderRadius: 14, border: "1px solid #e2e8f0", cursor: "pointer", transition: "all 0.15s", marginBottom: 2 },
  alertEmoji:   { width: 40, height: 40, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 },
  alertTop:     { display: "flex", alignItems: "center", gap: 8, marginBottom: 4 },
  alertLabel:   { fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 6, textTransform: "uppercase", letterSpacing: "0.05em" },
  unreadDot:    { width: 7, height: 7, borderRadius: "50%", background: "#16a34a", flexShrink: 0 },
  alertMessage: { fontSize: 14, color: "#0f172a", lineHeight: 1.55, margin: 0 },
  alertFooter:  { display: "flex", alignItems: "center", gap: 10, marginTop: 6, flexWrap: "wrap" },
  goalTag:      { display: "flex", alignItems: "center", fontSize: 11, color: "#64748b", background: "#f0f4f8", padding: "2px 8px", borderRadius: 6 },
  timeTag:      { display: "flex", alignItems: "center", fontSize: 11, color: "#94a3b8" },
  markReadBtn:  { background: "none", border: "none", cursor: "pointer", padding: "6px", borderRadius: 8, display: "flex", alignItems: "center", flexShrink: 0, opacity: 0.6 },
};
