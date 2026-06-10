import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Users, Target, TrendingUp, MapPin, DollarSign,
  Shield, ChevronRight, ArrowLeft, Trash2, Edit3,
  Check, X, Eye, ToggleLeft, ToggleRight
} from "lucide-react";
import axios from "axios";
import { formatKSH } from "../utils";

const api = (method, url, data) => axios({ method, url, data,
  headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` }
});

const COLORS = ["#2563eb","#16a34a","#7c3aed","#d97706","#dc2626","#0891b2","#be185d","#059669"];

function Avatar({ initials, index = 0, size = 36 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%",
      background: COLORS[index % COLORS.length], color: "#fff",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontWeight: 700, fontSize: size < 32 ? 11 : 14, flexShrink: 0 }}>
      {initials || "?"}
    </div>
  );
}

function Badge({ type = "gray", children }) {
  const map = {
    green:  { background: "rgba(22,163,74,0.1)",   color: "#15803d" },
    red:    { background: "rgba(220,38,38,0.1)",   color: "#dc2626" },
    blue:   { background: "rgba(37,99,235,0.1)",   color: "#1d4ed8" },
    amber:  { background: "rgba(217,119,6,0.1)",   color: "#92400e" },
    gray:   { background: "#f0f4f8",               color: "#64748b" },
  };
  return (
    <span style={{ display:"inline-block", padding:"2px 8px", borderRadius:6,
      fontSize:11, fontWeight:600, ...map[type] }}>{children}</span>
  );
}

function ProgressBar({ value }) {
  const pct = Math.min(value || 0, 100);
  const color = pct >= 75 ? "#16a34a" : pct >= 40 ? "#d97706" : "#2563eb";
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
      <div style={{ flex:1, height:6, background:"#f0f4f8", borderRadius:3, overflow:"hidden", minWidth:60 }}>
        <div style={{ height:"100%", width:`${pct}%`, background:color, borderRadius:3 }} />
      </div>
      <span style={{ fontSize:12, fontWeight:700, color, minWidth:34 }}>{pct}%</span>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, sub }) {
  return (
    <div style={S.statCard}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
        <div>
          <div style={{ fontSize:11, color:"#64748b", marginBottom:8, textTransform:"uppercase", letterSpacing:"0.06em" }}>{label}</div>
          <div style={{ fontSize:24, fontWeight:700, color }}>{value ?? "—"}</div>
          <div style={{ fontSize:11, color:"#94a3b8", marginTop:4 }}>{sub}</div>
        </div>
        <div style={{ width:40, height:40, borderRadius:12, background:`${color}18`,
          display:"flex", alignItems:"center", justifyContent:"center" }}>
          <Icon size={20} color={color} />
        </div>
      </div>
    </div>
  );
}

/* ─── USER DETAIL MODAL ─── */
function UserDetail({ userId, onBack }) {
  const qc = useQueryClient();
  const { data: u, isLoading } = useQuery({
    queryKey: ["admin-user", userId],
    queryFn: () => api("get", `/api/v1/admin/users/${userId}/`).then(r => r.data),
  });

  const toggleActive = useMutation({
    mutationFn: () => api("patch", `/api/v1/admin/users/${userId}/`, { is_active: !u.is_active }),
    onSuccess: () => qc.invalidateQueries(["admin-user", userId]),
  });

  const deleteUser = useMutation({
    mutationFn: () => api("delete", `/api/v1/admin/users/${userId}/`),
    onSuccess: () => { qc.invalidateQueries(["admin-users"]); onBack(); },
  });

  if (isLoading) return <div style={S.loading}>Loading user profile...</div>;
  if (!u) return null;

  return (
    <div>
      <button onClick={onBack} style={{ ...S.backBtn }}>
        <ArrowLeft size={15} /> Back to Users
      </button>

      {/* Profile header */}
      <div style={{ ...S.section, display:"flex", alignItems:"center", gap:20, marginBottom:16 }}>
        <Avatar initials={u.initials} index={u.id} size={64} />
        <div style={{ flex:1 }}>
          <div style={{ fontSize:20, fontWeight:700, color:"#0f172a" }}>{u.name}</div>
          <div style={{ fontSize:13, color:"#64748b", marginTop:2 }}>{u.email}</div>
          <div style={{ display:"flex", gap:8, marginTop:8, flexWrap:"wrap" }}>
            <Badge type={u.is_active ? "green" : "red"}>{u.is_active ? "Active" : "Suspended"}</Badge>
            <Badge type={u.is_email_verified ? "blue" : "amber"}>{u.is_email_verified ? "Email Verified" : "Unverified"}</Badge>
            <Badge type="gray">Joined {u.date_joined}</Badge>
            {u.home_city !== "—" && <Badge type="gray">{u.home_city}</Badge>}
          </div>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button onClick={() => toggleActive.mutate()} style={{ ...S.actionBtn, color: u.is_active ? "#dc2626" : "#16a34a", borderColor: u.is_active ? "#dc2626" : "#16a34a" }}>
            {u.is_active ? <><ToggleRight size={14}/> Suspend</> : <><ToggleLeft size={14}/> Activate</>}
          </button>
          <button onClick={() => { if (window.confirm(`Delete ${u.name}? This cannot be undone.`)) deleteUser.mutate(); }}
            style={{ ...S.actionBtn, color:"#dc2626", borderColor:"#dc2626" }}>
            <Trash2 size={14}/> Delete
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:16 }}>
        {[
          { label:"Total Saved",    value: formatKSH(u.total_saved),    color:"#16a34a" },
          { label:"Total Goal",     value: formatKSH(u.total_goal),     color:"#d97706" },
          { label:"Goals",          value: u.goal_count,                color:"#2563eb" },
          { label:"Contributions",  value: u.contribution_count,        color:"#7c3aed" },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ ...S.section, padding:"14px 16px" }}>
            <div style={{ fontSize:11, color:"#94a3b8", textTransform:"uppercase", letterSpacing:"0.06em" }}>{label}</div>
            <div style={{ fontSize:20, fontWeight:700, color, marginTop:4 }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Goals */}
      <div style={S.section}>
        <div style={S.sectionTitle}><Target size={15} color="#16a34a" /> Savings Goals</div>
        {u.goals?.length ? (
          <table style={S.table}>
            <thead><tr>
              {["Destination","Status","Progress","Saved","Goal","Frequency","Target Date"].map(h =>
                <th key={h} style={S.th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {u.goals.map((g, i) => (
                <tr key={g.id} style={{ background: i%2===0?"#f8fafc":"#fff" }}>
                  <td style={S.td}><div style={{fontWeight:600}}>{g.destination}</div><div style={{fontSize:11,color:"#64748b"}}>{g.city}, {g.country}</div></td>
                  <td style={S.td}><Badge type={g.status==="active"?"green":g.status==="completed"?"blue":"gray"}>{g.status}</Badge></td>
                  <td style={{ ...S.td, minWidth:120 }}><ProgressBar value={g.progress} /></td>
                  <td style={{ ...S.td, color:"#16a34a", fontWeight:700 }}>{formatKSH(g.amount_saved)}</td>
                  <td style={S.td}>{formatKSH(g.total_goal_kes)}</td>
                  <td style={S.td}><Badge type="gray">{g.save_frequency}</Badge></td>
                  <td style={{ ...S.td, fontSize:12, color:"#64748b" }}>{g.target_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div style={{ color:"#94a3b8", fontSize:13, padding:"12px 0" }}>No goals yet.</div>}
      </div>

      {/* Contributions */}
      <div style={S.section}>
        <div style={S.sectionTitle}><DollarSign size={15} color="#16a34a" /> Contribution History</div>
        {u.contributions?.length ? (
          <table style={S.table}>
            <thead><tr>
              {["Destination","Amount","Method","Date"].map(h => <th key={h} style={S.th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {u.contributions.map((c, i) => (
                <tr key={c.id} style={{ background: i%2===0?"#f8fafc":"#fff" }}>
                  <td style={S.td}>{c.destination}</td>
                  <td style={{ ...S.td, color:"#16a34a", fontWeight:700 }}>{formatKSH(c.amount)}</td>
                  <td style={S.td}><Badge type="gray">{c.method}</Badge></td>
                  <td style={{ ...S.td, fontSize:12, color:"#64748b" }}>{c.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div style={{ color:"#94a3b8", fontSize:13, padding:"12px 0" }}>No contributions yet.</div>}
      </div>
    </div>
  );
}

/* ─── EDIT DESTINATION MODAL ─── */
function EditDestModal({ dest, onClose, onSave }) {
  const [form, setForm] = useState({ name: dest.name, country: dest.country, city: dest.city, best_season: dest.best_season });
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.4)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000 }}>
      <div style={{ background:"#fff", borderRadius:16, padding:28, width:420, boxShadow:"0 8px 32px rgba(0,0,0,0.18)" }}>
        <div style={{ fontSize:16, fontWeight:700, marginBottom:20 }}>Edit Destination</div>
        {[["name","Name"],["country","Country"],["city","City"],["best_season","Best Season"]].map(([k,l]) => (
          <div key={k} style={{ marginBottom:14 }}>
            <label style={{ fontSize:12, color:"#64748b", display:"block", marginBottom:4 }}>{l}</label>
            <input value={form[k]} onChange={e => setForm(f => ({...f,[k]:e.target.value}))}
              style={{ width:"100%", padding:"8px 12px", border:"1px solid #e2e8f0", borderRadius:8, fontSize:14 }} />
          </div>
        ))}
        <div style={{ display:"flex", gap:8, justifyContent:"flex-end", marginTop:8 }}>
          <button onClick={onClose} style={S.cancelBtn}>Cancel</button>
          <button onClick={() => onSave(form)} style={S.saveBtn}>Save Changes</button>
        </div>
      </div>
    </div>
  );
}

/* ─── MAIN COMPONENT ─── */
export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedUser, setSelectedUser] = useState(null);
  const [editingDest, setEditingDest] = useState(null);
  const [destSearch, setDestSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const qc = useQueryClient();

  const { data: dashData, isLoading: dashLoading } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => api("get", "/api/v1/admin/overview/").then(r => r.data),
  });

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => api("get", "/api/v1/admin/users/").then(r => r.data),
    enabled: activeTab === "users",
  });

  const { data: goalsData, isLoading: goalsLoading } = useQuery({
    queryKey: ["admin-goals"],
    queryFn: () => api("get", "/api/v1/admin/goals/").then(r => r.data),
    enabled: activeTab === "goals",
  });

  const { data: destsData, isLoading: destsLoading } = useQuery({
    queryKey: ["admin-destinations"],
    queryFn: () => api("get", "/api/v1/admin/destinations/").then(r => r.data),
    enabled: activeTab === "destinations",
  });

  const saveDest = useMutation({
    mutationFn: ({ id, form }) => api("patch", `/api/v1/admin/destinations/${id}/`, form),
    onSuccess: () => { qc.invalidateQueries(["admin-destinations"]); setEditingDest(null); },
  });

  const deleteDest = useMutation({
    mutationFn: (id) => api("delete", `/api/v1/admin/destinations/${id}/`),
    onSuccess: () => qc.invalidateQueries(["admin-destinations"]),
  });

  const deleteGoal = useMutation({
    mutationFn: (id) => api("delete", `/api/v1/admin/goals/${id}/`),
    onSuccess: () => qc.invalidateQueries(["admin-goals"]),
  });

  const stats = dashData?.stats || {};

  if (selectedUser) return (
    <div style={S.page}>
      <UserDetail userId={selectedUser} onBack={() => setSelectedUser(null)} />
    </div>
  );

  const filteredUsers = (usersData?.users || []).filter(u =>
    u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredDests = (destsData?.destinations || []).filter(d =>
    d.name.toLowerCase().includes(destSearch.toLowerCase()) ||
    d.country.toLowerCase().includes(destSearch.toLowerCase())
  );

  return (
    <div style={S.page}>
      {editingDest && (
        <EditDestModal
          dest={editingDest}
          onClose={() => setEditingDest(null)}
          onSave={(form) => saveDest.mutate({ id: editingDest.id, form })}
        />
      )}

      {/* Header */}
      <div style={S.header}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={S.adminBadge}><Shield size={18} color="#fff" /></div>
          <div>
            <h1 style={S.title}>Admin Dashboard</h1>
            <p style={S.subtitle}>Save to Travel — Platform Overview</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={S.tabs}>
        {[["overview","Overview"],["users","Users"],["goals","Goals"],["destinations","Destinations"]].map(([id,label]) => (
          <button key={id}
            style={{ ...S.tab, ...(activeTab===id ? S.tabActive : {}) }}
            onClick={() => setActiveTab(id)}>{label}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ── */}
      {activeTab === "overview" && (
        <div>
          {dashLoading ? <div style={S.loading}>Loading...</div> : <>
            <div style={S.statsGrid}>
              <StatCard label="Total Users"   value={stats.total_users}        icon={Users}       color="#2563eb" sub={`+${stats.new_users_week ?? 0} this week`} />
              <StatCard label="Active Goals"  value={stats.active_goals}       icon={Target}      color="#16a34a" sub={`${stats.completed_goals ?? 0} completed`} />
              <StatCard label="Total Saved"   value={formatKSH(stats.total_saved)} icon={TrendingUp} color="#d97706" sub="across all goals" />
              <StatCard label="Contributions" value={stats.total_contributions} icon={DollarSign}  color="#7c3aed" sub={`+${stats.new_contributions_week ?? 0} this week`} />
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:20 }}>
              <div style={S.section}>
                <div style={S.sectionTitle}><MapPin size={15} color="#16a34a" /> Top Destinations</div>
                <div style={{ display:"flex", flexDirection:"column", gap:8, marginTop:14 }}>
                  {dashData?.top_destinations?.map((d, i) => (
                    <div key={d.id} style={S.destRow}>
                      <div style={S.destRank}>{i+1}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{d.name}</div>
                        <div style={{ fontSize:11, color:"#64748b" }}>{d.city}, {d.country}</div>
                      </div>
                      <div style={{ fontSize:13, fontWeight:700, color:"#16a34a", flexShrink:0 }}>{d.goal_count} goal{d.goal_count!==1?"s":""}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={S.section}>
                <div style={S.sectionTitle}><Users size={15} color="#16a34a" /> Recently Joined</div>
                <div style={{ display:"flex", flexDirection:"column", gap:2, marginTop:14 }}>
                  {dashData?.recent_users?.map((u, i) => (
                    <div key={u.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 0", borderBottom:"1px solid #f1f5f9", cursor:"pointer" }}
                      onClick={() => { setSelectedUser(u.id); setActiveTab("users"); }}>
                      <Avatar initials={u.initials} index={i} size={32} />
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:600 }}>{u.name}</div>
                        <div style={{ fontSize:11, color:"#64748b", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{u.email}</div>
                      </div>
                      <div style={{ textAlign:"right", flexShrink:0 }}>
                        <div style={{ fontSize:11, color:"#16a34a", fontWeight:600 }}>{u.goal_count} goal{u.goal_count!==1?"s":""}</div>
                        <Badge type={u.is_active?"green":"red"}>{u.is_active?"Active":"Inactive"}</Badge>
                      </div>
                      <ChevronRight size={14} color="#94a3b8" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={S.section}>
              <div style={S.sectionTitle}><DollarSign size={15} color="#16a34a" /> Recent Contributions</div>
              {dashData?.recent_contributions?.length ? (
                <table style={S.table}>
                  <thead><tr>{["User","Destination","Amount","Method","Date"].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {dashData.recent_contributions.map((c,i) => (
                      <tr key={c.id} style={{ background:i%2===0?"#f8fafc":"#fff" }}>
                        <td style={S.td}>
                          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                            <Avatar initials={c.user_initials} index={i} size={28} />
                            <div>
                              <div style={{ fontWeight:600, fontSize:13 }}>{c.user_name}</div>
                              <div style={{ fontSize:11, color:"#94a3b8" }}>{c.user_email}</div>
                            </div>
                          </div>
                        </td>
                        <td style={S.td}>{c.destination}</td>
                        <td style={{ ...S.td, color:"#16a34a", fontWeight:700 }}>{formatKSH(c.amount)}</td>
                        <td style={S.td}><Badge type="gray">{c.method}</Badge></td>
                        <td style={{ ...S.td, color:"#94a3b8", fontSize:12 }}>{c.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <div style={{ color:"#94a3b8", fontSize:13, padding:"16px 0" }}>No contributions yet.</div>}
            </div>
          </>}
        </div>
      )}

      {/* ── USERS ── */}
      {activeTab === "users" && (
        <div style={S.section}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
            <div style={S.sectionTitle}><Users size={15} color="#16a34a" /> All Travellers ({usersData?.total || 0})</div>
            <input placeholder="Search name or email..." value={userSearch} onChange={e=>setUserSearch(e.target.value)}
              style={{ padding:"7px 14px", border:"1px solid #e2e8f0", borderRadius:8, fontSize:13, width:220 }} />
          </div>
          {usersLoading ? <div style={S.loading}>Loading users...</div> : (
            <table style={S.table}>
              <thead><tr>{["User","Email","City","Goals","Saved","Destinations","Status","Joined",""].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
              <tbody>
                {filteredUsers.map((u,i) => (
                  <tr key={u.id} style={{ background:i%2===0?"#f8fafc":"#fff" }}>
                    <td style={S.td}>
                      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <Avatar initials={u.initials} index={i} size={28} />
                        <span style={{ fontWeight:600, fontSize:13 }}>{u.name}</span>
                      </div>
                    </td>
                    <td style={{ ...S.td, fontSize:12, color:"#64748b" }}>{u.email}</td>
                    <td style={S.td}>{u.home_city}</td>
                    <td style={{ ...S.td, textAlign:"center" }}><Badge type="blue">{u.goal_count}</Badge></td>
                    <td style={{ ...S.td, color:"#16a34a", fontWeight:700 }}>{formatKSH(u.total_saved)}</td>
                    <td style={S.td}>
                      <div style={{ display:"flex", flexWrap:"wrap", gap:4 }}>
                        {u.destinations?.slice(0,2).map((d,j)=><Badge key={j} type="gray">{d}</Badge>)}
                        {u.destinations?.length>2 && <span style={{ fontSize:11, color:"#94a3b8" }}>+{u.destinations.length-2}</span>}
                      </div>
                    </td>
                    <td style={S.td}><Badge type={u.is_active?"green":"red"}>{u.is_active?"Active":"Suspended"}</Badge></td>
                    <td style={{ ...S.td, fontSize:12, color:"#94a3b8" }}>{u.date_joined}</td>
                    <td style={S.td}>
                      <button onClick={() => setSelectedUser(u.id)}
                        style={{ display:"flex", alignItems:"center", gap:4, padding:"4px 10px", borderRadius:6, border:"1px solid #e2e8f0", background:"#fff", cursor:"pointer", fontSize:12, color:"#2563eb" }}>
                        <Eye size={13}/> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── GOALS ── */}
      {activeTab === "goals" && (
        <div style={S.section}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
            <div style={S.sectionTitle}><Target size={15} color="#16a34a" /> All Goals ({goalsData?.total || 0})</div>
          </div>
          {goalsLoading ? <div style={S.loading}>Loading goals...</div> : (
            <table style={S.table}>
              <thead><tr>{["Traveller","Destination","Progress","Saved","Goal","Frequency","Target Date","Days Left",""].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
              <tbody>
                {goalsData?.goals?.map((g,i) => (
                  <tr key={g.id} style={{ background:i%2===0?"#f8fafc":"#fff" }}>
                    <td style={S.td}><div style={{fontWeight:600,fontSize:13}}>{g.user_name}</div><div style={{fontSize:11,color:"#94a3b8"}}>{g.user_email}</div></td>
                    <td style={S.td}><div style={{fontWeight:600}}>{g.destination}</div><div style={{fontSize:11,color:"#64748b"}}>{g.country}</div></td>
                    <td style={{ ...S.td, minWidth:130 }}><ProgressBar value={g.progress} /></td>
                    <td style={{ ...S.td, color:"#16a34a", fontWeight:700 }}>{formatKSH(g.amount_saved)}</td>
                    <td style={S.td}>{formatKSH(g.total_goal)}</td>
                    <td style={S.td}><Badge type="gray">{g.frequency}</Badge></td>
                    <td style={{ ...S.td, fontSize:12 }}>{g.target_date}</td>
                    <td style={{ ...S.td, color:(g.days_remaining||0)<30?"#dc2626":"#64748b", fontWeight:(g.days_remaining||0)<30?700:400 }}>
                      {g.days_remaining != null ? `${g.days_remaining}d` : "—"}
                    </td>
                    <td style={S.td}>
                      <button onClick={() => { if(window.confirm("Delete this goal?")) deleteGoal.mutate(g.id); }}
                        style={{ background:"none", border:"none", cursor:"pointer", color:"#dc2626", padding:"4px" }}>
                        <Trash2 size={15}/>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── DESTINATIONS ── */}
      {activeTab === "destinations" && (
        <div style={S.section}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
            <div style={S.sectionTitle}><MapPin size={15} color="#16a34a" /> All Destinations ({destsData?.total || 0})</div>
            <input placeholder="Search name or country..." value={destSearch} onChange={e=>setDestSearch(e.target.value)}
              style={{ padding:"7px 14px", border:"1px solid #e2e8f0", borderRadius:8, fontSize:13, width:220 }} />
          </div>
          {destsLoading ? <div style={S.loading}>Loading destinations...</div> : (
            <table style={S.table}>
              <thead><tr>{["Destination","Country/City","Type","Goals","Total Saved","Season","Status",""].map(h=><th key={h} style={S.th}>{h}</th>)}</tr></thead>
              <tbody>
                {filteredDests.map((d,i) => (
                  <tr key={d.id} style={{ background:i%2===0?"#f8fafc":"#fff" }}>
                    <td style={S.td}><div style={{fontWeight:600,fontSize:13}}>{d.name}</div></td>
                    <td style={S.td}><div style={{fontSize:13}}>{d.city}</div><div style={{fontSize:11,color:"#64748b"}}>{d.country}</div></td>
                    <td style={S.td}><Badge type={d.is_international?"blue":"green"}>{d.is_international?"International":"Local"}</Badge></td>
                    <td style={{ ...S.td, textAlign:"center" }}><Badge type="gray">{d.goal_count}</Badge></td>
                    <td style={{ ...S.td, color:"#16a34a", fontWeight:700 }}>{formatKSH(d.total_saved)}</td>
                    <td style={{ ...S.td, fontSize:12, color:"#64748b" }}>{d.best_season}</td>
                    <td style={S.td}><Badge type={d.is_active?"green":"red"}>{d.is_active?"Active":"Inactive"}</Badge></td>
                    <td style={S.td}>
                      <div style={{ display:"flex", gap:6 }}>
                        <button onClick={() => setEditingDest(d)}
                          style={{ background:"none", border:"none", cursor:"pointer", color:"#2563eb", padding:"4px" }}>
                          <Edit3 size={15}/>
                        </button>
                        <button onClick={() => { if(window.confirm(`Delete ${d.name}?`)) deleteDest.mutate(d.id); }}
                          style={{ background:"none", border:"none", cursor:"pointer", color:"#dc2626", padding:"4px" }}>
                          <Trash2 size={15}/>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

const S = {
  page:        { padding:"28px 32px", maxWidth:1200, margin:"0 auto" },
  header:      { display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 },
  adminBadge:  { width:44, height:44, borderRadius:12, background:"#1e293b", display:"flex", alignItems:"center", justifyContent:"center" },
  title:       { fontSize:24, fontWeight:700, color:"#0f172a", margin:0 },
  subtitle:    { fontSize:13, color:"#64748b", marginTop:2 },
  tabs:        { display:"flex", gap:4, background:"#f0f4f8", borderRadius:12, padding:4, marginBottom:24, width:"fit-content" },
  tab:         { padding:"8px 20px", borderRadius:9, border:"none", background:"transparent", cursor:"pointer", fontSize:13, fontWeight:500, color:"#64748b", transition:"all 0.15s" },
  tabActive:   { background:"#fff", color:"#0f172a", boxShadow:"0 1px 4px rgba(0,0,0,0.08)" },
  statsGrid:   { display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:20 },
  statCard:    { background:"#fff", borderRadius:16, padding:20, border:"1px solid #e2e8f0" },
  section:     { background:"#fff", borderRadius:16, padding:20, marginBottom:20, border:"1px solid #e2e8f0" },
  sectionTitle:{ display:"flex", alignItems:"center", gap:8, fontSize:12, fontWeight:700, color:"#0f172a", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:4 },
  table:       { width:"100%", borderCollapse:"collapse", marginTop:12, fontSize:13 },
  th:          { textAlign:"left", padding:"10px 12px", fontSize:11, fontWeight:700, color:"#64748b", textTransform:"uppercase", letterSpacing:"0.05em", borderBottom:"2px solid #f0f4f8" },
  td:          { padding:"12px", borderBottom:"1px solid #f8fafc", fontSize:13, color:"#0f172a" },
  destRow:     { display:"flex", alignItems:"center", gap:12, padding:"10px 12px", borderRadius:10, background:"#f8fafc" },
  destRank:    { width:26, height:26, borderRadius:"50%", background:"#16a34a", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:700, flexShrink:0 },
  loading:     { textAlign:"center", padding:40, color:"#94a3b8" },
  backBtn:     { display:"flex", alignItems:"center", gap:6, background:"none", border:"1px solid #e2e8f0", borderRadius:8, padding:"7px 14px", cursor:"pointer", fontSize:13, color:"#64748b", marginBottom:20 },
  actionBtn:   { display:"flex", alignItems:"center", gap:5, background:"none", borderRadius:8, padding:"7px 14px", cursor:"pointer", fontSize:13, fontWeight:500, border:"1px solid" },
  cancelBtn:   { padding:"8px 18px", borderRadius:8, border:"1px solid #e2e8f0", background:"#fff", cursor:"pointer", fontSize:13 },
  saveBtn:     { padding:"8px 18px", borderRadius:8, border:"none", background:"#16a34a", color:"#fff", cursor:"pointer", fontSize:13, fontWeight:600 },
};
