/**
 * DestinationsPage - Module 1
 * Browse and filter East African travel destinations.
 */
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Search, SlidersHorizontal, MapPin, Calendar, Star, ChevronDown } from "lucide-react";
import { getDestinations } from "../api/destinations";
import { useAuth } from "../context/AuthContext";
import { formatKSH } from "../utils";

const FILTERS = [
  { label: "All",       value: ""          },
  { label: "Beach",     value: "beach"     },
  { label: "Safari",    value: "safari"    },
  { label: "City",      value: "city"      },
  { label: "Cultural",  value: "cultural"  },
  { label: "Adventure", value: "adventure" },
];

const SORT_OPTIONS = [
  { label: "A - Z",        value: "name"                  },
  { label: "Price: Low",   value: "estimated_total_kes"   },
  { label: "Price: High",  value: "-estimated_total_kes"  },
];

export default function DestinationsPage() {
  const { user }   = useAuth();
  const navigate   = useNavigate();

  const [search, setSearch]           = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [sortBy, setSortBy]           = useState("name");
  const [destinations, setDestinations] = useState([]);
  const [totalCount, setTotalCount]   = useState(0);
  const [isLoading, setIsLoading]     = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const abortRef = useRef(null);

  // Fetch first page whenever filters change
  const fetchFirst = async (filter, q, sort) => {
    setIsLoading(true);
    setDestinations([]);
    setTotalCount(0);
    try {
      const resp = await getDestinations({
        trip_type: filter || undefined,
        search: q || undefined,
        ordering: sort,
        limit: 50,
        offset: 0,
      });
      setDestinations(resp.data?.results ?? []);
      setTotalCount(resp.data?.count ?? 0);
    } catch {}
    setIsLoading(false);
    setInitialLoaded(true);
  };

  // Run on mount and filter changes
  useState(() => {
    fetchFirst(activeFilter, search, sortBy);
  });

  const handleFilter = (val) => {
    setActiveFilter(val);
    fetchFirst(val, search, sortBy);
  };

  const handleSearch = (q) => {
    setSearch(q);
    if (abortRef.current) clearTimeout(abortRef.current);
    abortRef.current = setTimeout(() => {
      fetchFirst(activeFilter, q, sortBy);
    }, 400);
  };

  const handleSort = (val) => {
    setSortBy(val);
    fetchFirst(activeFilter, search, val);
  };

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const resp = await getDestinations({
        trip_type: activeFilter || undefined,
        search: search || undefined,
        ordering: sortBy,
        limit: 50,
        offset: destinations.length,
      });
      const newItems = resp.data?.results ?? [];
      setDestinations(prev => {
        const ids = new Set(prev.map(d => d.id));
        return [...prev, ...newItems.filter(d => !ids.has(d.id))];
      });
      setTotalCount(resp.data?.count ?? totalCount);
    } catch {}
    setLoadingMore(false);
  };

  const hasMore = destinations.length < totalCount;

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={styles.title}>Destinations</h1>
        <p style={styles.subtitle}>
          {totalCount} destinations · prices from {user?.home_city || "Nairobi"}
        </p>
      </div>

      {/* Search + Sort */}
      <div style={styles.searchRow}>
        <div style={styles.searchWrap}>
          <Search size={16} color="#94a3b8" style={{ flexShrink: 0 }} />
          <input
            style={styles.searchInput}
            placeholder="Search destinations, countries..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
        <div style={styles.sortWrap}>
          <SlidersHorizontal size={14} color="#64748b" />
          <select
            style={styles.sortSelect}
            value={sortBy}
            onChange={(e) => handleSort(e.target.value)}
          >
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Filters */}
      <div style={styles.filters}>
        {FILTERS.map(f => (
          <button
            key={f.value}
            style={{ ...styles.filterBtn, ...(activeFilter === f.value ? styles.filterBtnActive : {}) }}
            onClick={() => handleFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Count */}
      <p style={{ fontSize: 13, color: "#64748b", marginBottom: 20 }}>
        Showing {destinations.length} of {totalCount} destinations
      </p>

      {/* Grid */}
      {isLoading ? (
        <div style={styles.grid}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={styles.skeleton} />
          ))}
        </div>
      ) : destinations.length === 0 ? (
        <div style={{ textAlign: "center", padding: 48, color: "#94a3b8" }}>
          <MapPin size={40} style={{ marginBottom: 12 }} />
          <p>No destinations found. Try a different search.</p>
        </div>
      ) : (
        <>
          <div style={styles.grid}>
            {destinations.map(dest => (
              <DestinationCard
                key={dest.id}
                destination={dest}
                onPlan={() => navigate(`/app/planner/${dest.id}`)}
              />
            ))}
          </div>

          {/* Load more */}
          {hasMore && (
            <div style={styles.loadMoreWrap}>
              <button
                style={styles.loadMoreBtn}
                onClick={loadMore}
                disabled={loadingMore}
              >
                <ChevronDown size={16} />
                {loadingMore ? "Loading..." : `Load more destinations (${totalCount - destinations.length} remaining)`}
              </button>
            </div>
          )}

          {!hasMore && destinations.length > 20 && (
            <div style={{ textAlign: "center", padding: 24, fontSize: 13, color: "#94a3b8" }}>
              ✓ All {totalCount} destinations loaded
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DestinationCard({ destination: dest, onPlan }) {
  return (
    <div style={styles.card}>
      {/* Photo */}
      <div style={styles.cardPhoto}>
        {dest.photo_url ? (
          <img src={dest.photo_url} alt={dest.name} style={styles.cardImg} />
        ) : (
          <div style={styles.cardNoPhoto}>
            <MapPin size={28} color="#94a3b8" />
            <span style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>{dest.country}</span>
          </div>
        )}
        <div style={styles.cardBadges}>
          {dest.trip_type && <span style={styles.badge}>{dest.trip_type}</span>}
          {dest.is_international && <span style={{ ...styles.badge, background: "rgba(124,58,237,0.85)" }}>International</span>}
        </div>
      </div>

      {/* Info */}
      <div style={styles.cardBody}>
        <div style={styles.cardTop}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={styles.cardName}>{dest.name}</h3>
            <div style={styles.cardLocation}>
              <MapPin size={11} style={{ marginRight: 3 }} />
              {dest.city ? `${dest.city}, ` : ""}{dest.country}
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div style={styles.cardPrice}>{formatKSH(dest.estimated_total_kes)}</div>
            <div style={{ fontSize: 10, color: "#94a3b8" }}>est. 1 person</div>
          </div>
        </div>

        {dest.best_season && (
          <div style={styles.cardSeason}>
            <Calendar size={11} style={{ marginRight: 4 }} />
            Best: <strong>{dest.best_season}</strong>
          </div>
        )}

        {dest.ai_insight && (
          <div style={styles.cardInsight}>
            <Star size={11} style={{ marginRight: 4, flexShrink: 0, color: "#d97706" }} />
            <span style={{ fontSize: 11, color: "#64748b", lineHeight: 1.4 }}>{dest.ai_insight}</span>
          </div>
        )}

        <button style={styles.planBtn} onClick={onPlan}>
           Plan this trip with AI
        </button>
      </div>
    </div>
  );
}

const styles = {
  page:         { padding: "28px 32px", maxWidth: 1200, margin: "0 auto" },
  title:        { fontFamily: "Fraunces, serif", fontSize: 28, fontWeight: 700, color: "#0f172a" },
  subtitle:     { fontSize: 14, color: "#64748b", marginTop: 4 },
  searchRow:    { display: "flex", gap: 12, marginBottom: 16 },
  searchWrap:   { flex: 1, display: "flex", alignItems: "center", gap: 10, background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", padding: "10px 16px" },
  searchInput:  { flex: 1, border: "none", outline: "none", fontSize: 14, color: "#0f172a", background: "transparent", fontFamily: "DM Sans, sans-serif" },
  sortWrap:     { display: "flex", alignItems: "center", gap: 8, background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", padding: "10px 14px" },
  sortSelect:   { border: "none", outline: "none", fontSize: 13, color: "#0f172a", background: "transparent", fontFamily: "DM Sans, sans-serif", cursor: "pointer" },
  filters:      { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 },
  filterBtn:    { padding: "7px 18px", borderRadius: 20, border: "1px solid #e2e8f0", background: "#fff", fontSize: 13, fontWeight: 500, cursor: "pointer", color: "#64748b", fontFamily: "DM Sans, sans-serif", transition: "all 0.15s" },
  filterBtnActive: { background: "#16a34a", color: "#fff", border: "1px solid #16a34a" },
  grid:         { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 20 },
  skeleton:     { height: 360, background: "linear-gradient(90deg, #f0f4f8 25%, #e2e8f0 50%, #f0f4f8 75%)", borderRadius: 16, animation: "pulse 1.5s infinite" },
  card:         { background: "#fff", borderRadius: 16, overflow: "hidden", border: "1px solid #e2e8f0", transition: "transform 0.15s, box-shadow 0.15s", cursor: "pointer" },
  cardPhoto:    { position: "relative", height: 180, background: "#f0f4f8" },
  cardImg:      { width: "100%", height: "100%", objectFit: "cover" },
  cardNoPhoto:  { width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" },
  cardBadges:   { position: "absolute", top: 10, left: 10, right: 10, display: "flex", justifyContent: "space-between" },
  badge:        { fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: "rgba(100,116,139,0.85)", color: "#fff", textTransform: "capitalize" },
  cardBody:     { padding: 16 },
  cardTop:      { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8, gap: 8 },
  cardName:     { fontFamily: "Fraunces, serif", fontSize: 15, fontWeight: 600, color: "#0f172a", marginBottom: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  cardLocation: { display: "flex", alignItems: "center", fontSize: 11, color: "#64748b" },
  cardPrice:    { fontSize: 14, fontWeight: 700, color: "#16a34a" },
  cardSeason:   { display: "flex", alignItems: "center", fontSize: 12, color: "#64748b", marginBottom: 8 },
  cardInsight:  { display: "flex", alignItems: "flex-start", marginBottom: 12, background: "#fffbeb", borderRadius: 8, padding: "6px 8px" },
  planBtn:      { width: "100%", padding: "10px", borderRadius: 10, border: "none", background: "#16a34a", color: "#fff", fontFamily: "DM Sans, sans-serif", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  loadMoreWrap: { display: "flex", justifyContent: "center", marginTop: 32, marginBottom: 16 },
  loadMoreBtn:  { display: "flex", alignItems: "center", gap: 8, padding: "12px 32px", borderRadius: 12, border: "1px solid #e2e8f0", background: "#fff", color: "#0f172a", fontFamily: "DM Sans, sans-serif", fontWeight: 600, fontSize: 14, cursor: "pointer" },
};
