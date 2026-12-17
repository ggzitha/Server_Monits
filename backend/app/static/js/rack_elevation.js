/**
 * rack_elevation.js — Step 4 Unified Rack Management, Table View, Elevation & Docked Inspector
 *
 * - Unified Design System components (ms-card, ms-btn, ms-input, ms-select, ms-tabs, ms-badge, DataTable, MonitsUI.toast/confirm).
 * - Dual workspace views inside the single shell:
 *     1) Elevation View: Brand/Category/A–Z device catalog with photorealistic WebP photos,
 *        Front & Rear unstretched (`object-fit: contain`) elevation, multi-U drag-and-drop ghost,
 *        half-depth opposite-face hatching, Zoom / Image / Image+T / Label toolbar, Undo/Redo.
 *     2) Racks Table: searchable, filterable (by floor), sortable, paginated DataTable with
 *        bulk select & bulk delete, live utilization bars, Edit & Focus-in-3D actions.
 * - Tabbed Docked Inspectors inside `#monitsDock` (no inline form crammed below the cabinet):
 *     - Rack Inspector (Create / Edit): General | Activity
 *     - Device Inspector: General | Images & Style | Cables & Trace (NetBox-style SVG Cable Trace)
 * - Full CRUD with RBAC, AuditLog, Undo toasts, EN + ID i18n, Dark (neon) & Light themes.
 */
(function () {
  "use strict";

  const RACK_TEMPLATES_U = [4, 6, 9, 12, 18, 24, 36, 42, 48, 52, 60, 70];
  const DEVICE_TYPES = [
    { value: "server", en: "Server", id: "Server", icon: "🖥️", color: "#0284c7" },
    { value: "switch", en: "Network / Switch", id: "Jaringan / Switch", icon: "🔀", color: "#059669" },
    { value: "storage", en: "Storage", id: "Penyimpanan", icon: "💾", color: "#7c3aed" },
    { value: "ups", en: "UPS", id: "UPS", icon: "🔋", color: "#dc2626" },
    { value: "pdu", en: "PDU / Power", id: "PDU / Daya", icon: "⚡", color: "#d97706" },
    { value: "patch_panel", en: "Patch Panel", id: "Patch Panel", icon: "🔌", color: "#475569" },
    { value: "blank_panel", en: "Blank Panel", id: "Panel Kosong", icon: "▬", color: "#64748b" },
    { value: "custom", en: "Custom / Appliance", id: "Kustom / Perangkat", icon: "📦", color: "#db2777" },
  ];

  let _sharedCatalogPromise = null;
  async function fetchSharedCatalog(force = false) {
    if (!force && _sharedCatalogPromise) return _sharedCatalogPromise;
    _sharedCatalogPromise = fetch("/api/v1/racks/library/catalog")
      .then((r) => (r.ok ? r.json() : { brands: [], devices: [] }))
      .catch(() => ({ brands: [], devices: [] }));
    return _sharedCatalogPromise;
  }

  function getCsrf() {
    if (window.MonitsUI?.getCsrfToken) return window.MonitsUI.getCsrfToken();
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && meta.content) return meta.content;
    const m = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function typeMeta(t) {
    return DEVICE_TYPES.find((x) => x.value === t) || DEVICE_TYPES[DEVICE_TYPES.length - 1];
  }

  function statusColor(st) {
    if (st === "active") return "var(--accent-green)";
    if (st === "planned") return "var(--accent-cyan)";
    if (st === "maintenance") return "var(--accent-amber)";
    return "var(--accent-danger)";
  }

  function facesConflict(a, b) {
    if (a === "both" || b === "both") return true;
    return a === b;
  }

  function slotsConflict(hA, sA, hB, sB) {
    if (!hA || !hB) return true;
    if (sA === "full" || sB === "full") return true;
    return sA === sB;
  }

  function checkLocalOverlap(rack, cand, ignoreId = null) {
    const topU = cand.u_position + cand.u_height - 1;
    if (cand.u_position < 1 || topU > rack.u_height) {
      return `Out of range: U${cand.u_position}–U${topU} exceeds 1–${rack.u_height}U`;
    }
    for (const d of rack.devices || []) {
      if (ignoreId && d.id === ignoreId) continue;
      const dTop = d.u_position + d.u_height - 1;
      if (cand.u_position <= dTop && d.u_position <= topU) {
        if (facesConflict(cand.face, d.face)) {
          if (slotsConflict(cand.half_width, cand.half_slot, d.half_width, d.half_slot)) {
            return `Overlap with ${d.name} (U${d.u_position}–U${dTop})`;
          }
        }
      }
    }
    return null;
  }

  function injectStyles() {
    if (document.getElementById("monits-rack-elevation-css")) return;
    const style = document.createElement("style");
    style.id = "monits-rack-elevation-css";
    style.textContent = `
      /* Rack Elevation Domain Layout (styled from shared design-system.css tokens) */
      .rk-shell {
        display: grid;
        grid-template-columns: 310px 1fr;
        gap: 14px;
        align-items: start;
        color: var(--text-main);
        font-family: var(--font-sans);
      }
      @media (max-width: 960px) {
        .rk-shell { grid-template-columns: 1fr; }
      }
      .rk-rack-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 9px 10px;
        border-radius: var(--radius-md);
        border: 1px solid var(--border-subtle);
        background: var(--bg-app);
        margin-bottom: 6px;
        cursor: pointer;
        transition: border-color var(--motion-fast) var(--ease-out), background var(--motion-fast) var(--ease-out);
      }
      .rk-rack-item:hover, .rk-rack-item.active {
        border-color: var(--accent-cyan);
        background: var(--accent-cyan-soft);
      }
      .rk-stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 10px;
        margin-bottom: 12px;
      }
      .rk-stat-box {
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: 10px 12px;
      }
      .rk-bar {
        height: 6px;
        border-radius: var(--radius-pill);
        background: var(--bg-surface-elevated);
        overflow: hidden;
        margin-top: 6px;
      }
      .rk-bar > span {
        display: block;
        height: 100%;
        border-radius: var(--radius-pill);
        background: var(--accent-cyan);
        transition: width var(--motion-normal) var(--ease-out);
      }
      .rk-stage {
        display: flex;
        flex-direction: column;
        align-items: center;
        overflow-x: auto;
        padding: 6px 0 12px 0;
      }
      .rk-elev-grid {
        display: grid;
        grid-template-columns: minmax(280px, 370px) minmax(280px, 370px);
        gap: 22px;
        transform-origin: top center;
        transition: transform var(--motion-fast) var(--ease-out);
      }
      @media (max-width: 720px) {
        .rk-elev-grid { grid-template-columns: minmax(260px, 1fr); }
      }
      .rk-cabinet {
        background: var(--bg-surface-elevated);
        border: 8px solid var(--bg-header);
        outline: 1px solid var(--border-color);
        border-radius: var(--radius-sm);
        overflow: hidden;
        box-shadow: var(--card-shadow);
      }
      .rk-cabinet-head {
        background: var(--bg-header);
        color: var(--text-muted);
        font-size: 12px;
        font-weight: 600;
        padding: 7px 10px;
        border-bottom: 1px solid var(--border-subtle);
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .rk-u-grid {
        display: grid;
        grid-template-columns: 30px 1fr 1fr;
        grid-auto-rows: var(--rk-u-px, 28px);
        position: relative;
        background: var(--bg-app);
      }
      .rk-u-num {
        grid-column: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-family: var(--font-mono);
        color: var(--text-muted);
        border-right: 2px dotted var(--border-subtle);
        border-bottom: 1px solid var(--border-subtle);
        background: var(--bg-card-inner);
        user-select: none;
      }
      .rk-u-num.major {
        color: var(--text-main);
        font-weight: 700;
      }
      .rk-u-slot {
        border-bottom: 1px solid rgba(148, 163, 184, 0.12);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10.5px;
        color: transparent;
        transition: background var(--motion-fast);
        cursor: pointer;
      }
      .rk-u-slot:hover {
        background: var(--accent-cyan-soft);
        color: var(--accent-cyan);
      }
      .rk-u-slot.drop-ok { background: rgba(34, 197, 94, 0.22) !important; }
      .rk-u-slot.drop-bad { background: rgba(239, 68, 68, 0.25) !important; }
      .rk-drop-ghost {
        z-index: 6;
        pointer-events: none;
        margin: 1px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 2px 8px;
        font-size: 11.5px;
        font-weight: 700;
        backdrop-filter: blur(2px);
      }
      .rk-drop-ghost.ok {
        background: rgba(34, 197, 94, 0.34);
        border: 2px dashed var(--accent-green);
        color: #fff;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
      }
      .rk-drop-ghost.bad {
        background: rgba(239, 68, 68, 0.36);
        border: 2px dashed var(--accent-danger);
        color: #fff;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
      }
      .rk-dev-block {
        z-index: 3;
        position: relative;
        margin: 0.5px 1px;
        border-radius: 3px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        overflow: hidden;
        cursor: grab;
        user-select: none;
        box-shadow: inset 0 0 0 1px rgba(255,255,255,0.16);
      }
      .rk-dev-block:active { cursor: grabbing; }
      .rk-dev-block.selected {
        outline: 2px solid var(--accent-cyan);
        z-index: 5;
      }
      .rk-dev-img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center;
        background: #0b1120;
        display: block;
        pointer-events: none;
      }
      .rk-dev-overlay {
        position: relative;
        z-index: 2;
        width: 100%;
        height: 100%;
        padding: 2px 7px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 11.5px;
        font-weight: 600;
        color: #ffffff;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92), 0 0 6px rgba(0, 0, 0, 0.8);
      }
      .rk-dev-overlay.img-only {
        background: transparent;
        opacity: 0;
        transition: opacity var(--motion-fast);
      }
      .rk-dev-block:hover .rk-dev-overlay.img-only {
        opacity: 1;
        background: rgba(5, 10, 22, 0.62);
      }
      .rk-dev-overlay.img-label {
        background: linear-gradient(90deg, rgba(5,10,22,0.72) 0%, rgba(5,10,22,0.22) 60%, rgba(5,10,22,0.68) 100%);
      }
      .rk-dev-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex-shrink: 0;
        box-shadow: 0 0 6px currentColor;
      }
      .rk-dev-halfdepth {
        z-index: 2;
        margin: 0.5px 1px;
        border-radius: 2px;
        background: repeating-linear-gradient(
          -45deg,
          rgba(148, 163, 184, 0.14),
          rgba(148, 163, 184, 0.14) 6px,
          rgba(15, 23, 42, 0.18) 6px,
          rgba(15, 23, 42, 0.18) 12px
        );
        border: 1px dashed var(--border-subtle);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 600;
        color: var(--text-muted);
        pointer-events: none;
        padding: 0 6px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .rk-brand-group {
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        margin-bottom: 6px;
        overflow: hidden;
        background: var(--bg-app);
      }
      .rk-brand-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 7px 10px;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--text-main);
        cursor: pointer;
        user-select: none;
        background: var(--bg-surface-elevated);
      }
      .rk-brand-head:hover { color: var(--accent-cyan); }
      .rk-tpl-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 7px;
        padding: 6px 8px;
        border-top: 1px solid var(--border-subtle);
        font-size: 12px;
        cursor: grab;
        background: var(--bg-card-inner);
      }
      .rk-tpl-item:hover { background: var(--accent-cyan-soft); }
      .rk-tpl-thumb {
        width: 52px;
        height: 18px;
        border-radius: 3px;
        object-fit: contain;
        background: #0b1120;
        border: 1px solid var(--border-subtle);
        flex-shrink: 0;
      }
      .rk-toolbar {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 12px;
        padding: 6px 12px;
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-pill);
      }
      @media (prefers-reduced-motion: reduce) {
        .rk-rack-item, .rk-bar > span, .rk-elev-grid, .rk-u-slot, .rk-dev-overlay.img-only {
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  class RackElevationController {
    constructor(container, opts = {}) {
      this.container = container;
      this.lang = (opts.lang || document.documentElement.lang || "en").startsWith("id") ? "id" : "en";
      this.isId = this.lang === "id";
      this.canWrite = opts.canWrite !== false;
      this.dock = opts.dock || window.MonitsShell?.dock || null;
      this.router = opts.router || window.MonitsRouter || null;
      this.UI = window.MonitsUI;

      this.mainView = "elevation"; // "elevation" | "table"
      this.racks = [];
      this.cables = [];
      this.catalog = [];
      this.selectedRackId = opts.rackId || null;
      this.selectedDeviceId = null;
      this.dragPayload = null;

      // Sidebar state
      this.sidebarMode = "devices"; // "racks" | "devices"
      this.deviceSortTab = "brand"; // "brand" | "category" | "az"
      this.libFilter = "";
      this.expandedGroups = new Set(["MikroTik", "Sangfor", "Dell", "HPE", "Supermicro", "Ubiquiti", "Generic"]);
      this.displayMode = "image"; // "image" | "image-label" | "label"
      this.zoomPct = 100;

      // Table state
      this.tableState = {
        searchQuery: "",
        floorFilter: "",
        sortKey: "name",
        sortDir: "asc",
        page: 1,
        selectedIds: new Set(),
      };

      // Inspector state (rendered inside #monitsDock)
      this.inspectorKind = null; // null | "rack" | "device" | "template" | "netbox"
      this.inspectorTab = "general";
      this.inspectorIsNew = false;
      this.inspectorDraft = null;
      this.inspectorDirty = false;
      this.rackActivity = null;

      this.undoStack = [];
      this.redoStack = [];
      injectStyles();

      this._onExternalRackUpdate = () => {
        if (!this.inspectorDirty) this.loadAll(this.selectedRackId);
      };
      window.addEventListener("monits-racks-changed", this._onExternalRackUpdate);
    }

    destroy() {
      window.removeEventListener("monits-racks-changed", this._onExternalRackUpdate);
      if (this.dock?.isOpen?.()) {
        this.dock.close();
      }
    }

    t(en, id) {
      return this.isId ? id : en;
    }

    toast(msg, type = "info", extra = {}) {
      if (this.UI?.toast) this.UI.toast(msg, { type, ...extra });
    }

    getFloors() {
      return window.monitsApi?.getBuilding?.()?.floors || [{ id: "ground", name: "Ground Floor" }];
    }

    get activeRack() {
      return this.racks.find((r) => r.id === this.selectedRackId) || null;
    }

    get activeDevice() {
      const r = this.activeRack;
      if (!r || !this.selectedDeviceId) return null;
      return (r.devices || []).find((d) => d.id === this.selectedDeviceId) || null;
    }

    async loadAll(selectRackId = null, forceCatalog = false) {
      try {
        const [rRes, cRes, catData] = await Promise.all([
          fetch("/api/v1/racks"),
          fetch("/api/v1/racks/cables"),
          fetchSharedCatalog(forceCatalog),
        ]);
        if (rRes.ok) {
          const data = await rRes.json();
          this.racks = data.racks || [];
        }
        if (cRes.ok) {
          const cData = await cRes.json();
          this.cables = cData.cables || [];
        }
        this.catalog = catData.devices || [];

        if (selectRackId) {
          const found = this.racks.find((r) => r.id === selectRackId || r.furniture_id === selectRackId);
          if (found) this.selectedRackId = found.id;
        }
        if (!this.selectedRackId || !this.racks.some((r) => r.id === this.selectedRackId)) {
          this.selectedRackId = this.racks[0]?.id || null;
        }
        this.render();
        if (this.inspectorKind === "device" && this.activeDevice) {
          this.renderDeviceInspector();
        }
      } catch (err) {
        this.toast(`Failed to load racks: ${err.message}`, "error");
      }
    }

    async notifyPlanSync() {
      try {
        await window.monitsApi?.refreshRacksFromDb?.();
      } catch (_) {}
    }

    focusRackIn3D(rack) {
      if (!rack) return;
      if (this.dock?.isOpen?.()) this.dock.close();
      this.router?.navigate("/");
      setTimeout(() => {
        const v3d = document.querySelector("neonplan3d-panel")?.shadowRoot?.querySelector("fp3d-view3d, nf-view3d");
        if (v3d?.viewer) {
          if (rack.floor_id && typeof v3d.viewer.setFloor === "function") {
            v3d.viewer.setFloor(rack.floor_id);
          }
          if (typeof v3d.viewer.fit === "function") v3d.viewer.fit(0);
        }
        if (rack.furniture_id || rack.id) {
          window.openRackWallPopup?.(rack.furniture_id || rack.id);
        }
      }, 280);
    }

    // ── CRUD Actions ────────────────────────────────────────────────────────

    async uploadCustomImage(file, side) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("side", side);
      const res = await fetch("/api/v1/racks/library/upload-image", {
        method: "POST",
        headers: { "X-CSRF-Token": getCsrf() },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Image upload failed", "error");
        return "";
      }
      return data.url || "";
    }

    async createRack(payload) {
      const res = await fetch("/api/v1/racks", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Failed to create rack", "error");
        return null;
      }
      this.inspectorKind = null;
      this.inspectorDirty = false;
      this.dock?.close?.();
      await this.loadAll(data.id);
      this.toast(this.t(`Created rack "${data.name}" (${data.u_height}U)`, `Rak "${data.name}" (${data.u_height}U) dibuat`), "ok");
      await this.notifyPlanSync();
      return data;
    }

    async updateRack(rackId, payload) {
      const res = await fetch(`/api/v1/racks/${encodeURIComponent(rackId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Failed to update rack", "error");
        return null;
      }
      this.inspectorKind = null;
      this.inspectorDirty = false;
      this.dock?.close?.();
      await this.loadAll(data.id);
      this.toast(this.t(`Saved rack "${data.name}"`, `Rak "${data.name}" disimpan`), "ok");
      await this.notifyPlanSync();
      return data;
    }

    async deleteRack(rackId) {
      const r = this.racks.find((x) => x.id === rackId);
      if (!r) return;
      const ok = await this.UI.confirm({
        title: this.t("Delete Rack", "Hapus Rak"),
        message: this.t(
          `Delete rack "${r.name}" and all ${r.devices?.length || 0} mounted device(s)? This also removes it from the 3D floor plan.`,
          `Hapus rak "${r.name}" beserta ${r.devices?.length || 0} perangkat terpasang? Ini juga menghapusnya dari denah 3D.`
        ),
        confirmLabel: this.t("Delete Rack", "Hapus Rak"),
        danger: true,
      });
      if (!ok) return;
      const snapshot = { ...r };
      const res = await fetch(`/api/v1/racks/${encodeURIComponent(rackId)}`, {
        method: "DELETE",
        headers: { "X-CSRF-Token": getCsrf() },
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        this.toast(d.detail || "Delete failed", "error");
        return;
      }
      this.selectedDeviceId = null;
      this.inspectorKind = null;
      this.dock?.close?.();
      this.tableState.selectedIds.delete(rackId);
      await this.loadAll();
      await this.notifyPlanSync();
      this.toast(this.t(`Deleted rack "${snapshot.name}"`, `Rak "${snapshot.name}" dihapus`), "ok", {
        undoLabel: this.t("Undo", "Urungkan"),
        onUndo: async () => {
          await this.createRack({
            name: snapshot.name,
            floor_id: snapshot.floor_id || "ground",
            u_height: snapshot.u_height || 42,
            width_in: snapshot.width_in || 19,
            depth_mm: snapshot.depth_mm || 1000,
            max_power_w: snapshot.max_power_w || 5000,
            color: snapshot.color || "#1e293b",
            pos_x: snapshot.pos_x ?? 2.5,
            pos_z: snapshot.pos_z ?? 2.0,
            rotation: snapshot.rotation ?? 0,
            notes: snapshot.notes || "",
          });
        },
      });
    }

    async bulkDeleteRacks(ids) {
      if (!ids.length) return;
      const ok = await this.UI.confirm({
        title: this.t("Bulk Delete Racks", "Hapus Rak Massal"),
        message: this.t(
          `Delete ${ids.length} selected rack(s) and their mounted devices from DB and 3D floor plan?`,
          `Hapus ${ids.length} rak terpilih beserta perangkatnya dari DB dan denah 3D?`
        ),
        confirmLabel: this.t("Delete Selected", "Hapus Terpilih"),
        danger: true,
      });
      if (!ok) return;
      const res = await fetch("/api/v1/racks/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify({ rack_ids: ids }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Bulk delete failed", "error");
        return;
      }
      this.tableState.selectedIds.clear();
      this.dock?.close?.();
      await this.loadAll();
      await this.notifyPlanSync();
      this.toast(this.t(`Deleted ${data.deleted || ids.length} rack(s)`, `${data.deleted || ids.length} rak dihapus`), "ok");
    }

    async mountDevice(rackId, payload, pushUndo = true) {
      const res = await fetch(`/api/v1/racks/${encodeURIComponent(rackId)}/devices`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Placement rejected (overlap or out of range)", "error");
        return null;
      }
      if (pushUndo) {
        this.undoStack.push({ type: "add", rackId, device: data });
        this.redoStack = [];
      }
      this.selectedDeviceId = data.id;
      await this.loadAll(rackId);
      this.toast(this.t(`Mounted "${data.name}" at U${data.u_position}`, `"${data.name}" dipasang di U${data.u_position}`), "ok");
      await this.notifyPlanSync();
      return data;
    }

    async updateDevice(rackId, deviceId, patch, pushUndo = true) {
      const prev = this.activeRack?.devices?.find((d) => d.id === deviceId);
      const res = await fetch(`/api/v1/racks/${encodeURIComponent(rackId)}/devices/${encodeURIComponent(deviceId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Update rejected (overlap or out of range)", "error");
        return null;
      }
      if (pushUndo && prev) {
        this.undoStack.push({ type: "update", rackId, deviceId, before: { ...prev }, after: { ...data } });
        this.redoStack = [];
      }
      this.selectedDeviceId = data.id;
      this.inspectorDirty = false;
      await this.loadAll(rackId);
      this.toast(this.t(`Updated "${data.name}" @ U${data.u_position}`, `"${data.name}" diperbarui di U${data.u_position}`), "ok");
      await this.notifyPlanSync();
      return data;
    }

    async deleteDevice(rackId, deviceId, pushUndo = true) {
      const prev = this.activeRack?.devices?.find((d) => d.id === deviceId);
      if (pushUndo && prev) {
        const ok = await this.UI.confirm({
          title: this.t("Remove Mounted Device", "Hapus Perangkat Terpasang"),
          message: this.t(`Remove "${prev.name}" (U${prev.u_position}) from rack?`, `Hapus "${prev.name}" (U${prev.u_position}) dari rak?`),
          confirmLabel: this.t("Remove", "Hapus"),
          danger: true,
        });
        if (!ok) return;
      }
      const res = await fetch(`/api/v1/racks/${encodeURIComponent(rackId)}/devices/${encodeURIComponent(deviceId)}`, {
        method: "DELETE",
        headers: { "X-CSRF-Token": getCsrf() },
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        this.toast(d.detail || "Failed to remove device", "error");
        return;
      }
      if (pushUndo && prev) {
        this.undoStack.push({ type: "delete", rackId, device: { ...prev } });
        this.redoStack = [];
      }
      if (this.selectedDeviceId === deviceId) {
        this.selectedDeviceId = null;
        this.inspectorKind = null;
        this.dock?.close?.();
      }
      await this.loadAll(rackId);
      await this.notifyPlanSync();
      if (pushUndo && prev) {
        this.toast(this.t(`Removed "${prev.name}"`, `"${prev.name}" dihapus`), "ok", {
          undoLabel: this.t("Undo", "Urungkan"),
          onUndo: () => this.undo(),
        });
      }
    }

    async createCable(payload) {
      const res = await fetch("/api/v1/racks/cables", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Failed to connect cable", "error");
        return null;
      }
      this.toast(this.t(`Connected ${data.label} (${data.length_m ?? "auto"}m)`, `Terhubung ${data.label}`), "ok");
      await this.loadAll(this.selectedRackId);
      return data;
    }

    async deleteCable(cableId) {
      const res = await fetch(`/api/v1/racks/cables/${encodeURIComponent(cableId)}`, {
        method: "DELETE",
        headers: { "X-CSRF-Token": getCsrf() },
      });
      if (!res.ok) {
        this.toast("Failed to disconnect cable", "error");
        return;
      }
      this.toast(this.t("Cable disconnected", "Kabel diputuskan"), "ok");
      await this.loadAll(this.selectedRackId);
    }

    async undo() {
      const act = this.undoStack.pop();
      if (!act) return;
      if (act.type === "add") {
        await this.deleteDevice(act.rackId, act.device.id, false);
        this.redoStack.push(act);
      } else if (act.type === "update") {
        await this.updateDevice(act.rackId, act.deviceId, act.before, false);
        this.redoStack.push(act);
      } else if (act.type === "delete") {
        const created = await this.mountDevice(act.rackId, act.device, false);
        if (created) this.redoStack.push({ ...act, device: created });
      }
    }

    async redo() {
      const act = this.redoStack.pop();
      if (!act) return;
      if (act.type === "add") {
        const created = await this.mountDevice(act.rackId, act.device, false);
        if (created) this.undoStack.push({ ...act, device: created });
      } else if (act.type === "update") {
        await this.updateDevice(act.rackId, act.deviceId, act.after, false);
        this.undoStack.push(act);
      } else if (act.type === "delete") {
        await this.deleteDevice(act.rackId, act.device.id, false);
        this.undoStack.push(act);
      }
    }

    async createTemplate(payload) {
      const res = await fetch("/api/v1/racks/library/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "Failed to save custom device", "error");
        return;
      }
      this.inspectorKind = null;
      this.dock?.close?.();
      this.expandedGroups.add(data.manufacturer || "Custom");
      await this.loadAll(this.selectedRackId, true);
      this.toast(this.t(`Added "${data.name}" to device library`, `"${data.name}" ditambahkan ke pustaka`), "ok");
    }

    async importNetbox(rawText) {
      const res = await fetch("/api/v1/racks/library/import-netbox", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getCsrf() },
        body: JSON.stringify({ data: rawText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.toast(data.detail || "NetBox import failed", "error");
        return;
      }
      this.inspectorKind = null;
      this.dock?.close?.();
      await this.loadAll(this.selectedRackId, true);
      this.toast(this.t(`Imported ${data.imported} NetBox device type(s)`, `Berhasil impor ${data.imported} tipe perangkat`), "ok");
    }

    // ── Docked Inspectors (inside unified #monitsDock) ──────────────────────

    async openRackInspector(rack = null) {
      if (!this.dock) return;
      this.inspectorKind = "rack";
      this.inspectorTab = "general";
      this.inspectorIsNew = !rack;
      this.inspectorDirty = false;
      this.rackActivity = null;
      const floors = this.getFloors();
      this.inspectorDraft = rack
        ? { ...rack }
        : {
            id: "",
            name: `Rack-${String(this.racks.length + 1).padStart(2, "0")}`,
            floor_id: floors[0]?.id || "ground",
            u_height: 42,
            width_in: 19,
            depth_mm: 1000,
            max_power_w: 5000,
            color: "#1e293b",
            pos_x: 2.5,
            pos_z: 2.0,
            rotation: 0,
            notes: "",
          };
      this.renderRackInspector();
    }

    async loadRackActivity(rackId) {
      try {
        const res = await fetch(`/api/v1/racks/${encodeURIComponent(rackId)}/activity`);
        if (res.ok) {
          const j = await res.json();
          this.rackActivity = j.events || [];
        } else {
          this.rackActivity = [];
        }
      } catch (_) {
        this.rackActivity = [];
      }
      if (this.inspectorKind === "rack") this.renderRackInspector();
    }

    renderRackInspector() {
      if (!this.dock || !this.inspectorDraft) return;
      const d = this.inspectorDraft;
      const floors = this.getFloors();
      const tabs = [
        { id: "general", label: this.t("General", "Umum") },
        ...(!this.inspectorIsNew ? [{ id: "activity", label: this.t("Activity", "Aktivitas") }] : []),
      ];

      let bodyHtml = "";
      if (this.inspectorTab === "general") {
        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${this.inspectorDirty ? `<span class="ms-badge ms-badge-amber" style="align-self:flex-start;">${this.t("Unsaved changes", "Belum disimpan")}</span>` : ""}
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Rack Name", "Nama Rak")}</label>
              <input id="rkNewName" class="ms-input" data-rkf="name" value="${esc(d.name)}" ${!this.canWrite ? "disabled" : ""}>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Template (4U–70U)", "Templat (4U–70U)")}</label>
                <select id="rkNewPreset" class="ms-select" ${!this.canWrite ? "disabled" : ""}>
                  ${RACK_TEMPLATES_U.map((u) => `<option value="${u}" ${Number(d.u_height) === u ? "selected" : ""}>${u}U</option>`).join("")}
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Height (4–70U)", "Tinggi (4–70U)")}</label>
                <input id="rkNewU" type="number" min="4" max="70" class="ms-input" data-rkf="u_height" value="${esc(d.u_height)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Width (in)", "Lebar (inci)")}</label>
                <input id="rkNewWidth" type="number" step="0.5" min="10" max="30" class="ms-input" data-rkf="width_in" value="${esc(d.width_in)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Depth (mm)", "Kedalaman (mm)")}</label>
                <input id="rkNewDepth" type="number" step="50" min="300" max="1600" class="ms-input" data-rkf="depth_mm" value="${esc(d.depth_mm)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Max Power (W)", "Daya Maks (W)")}</label>
                <input id="rkNewPower" type="number" step="100" min="100" class="ms-input" data-rkf="max_power_w" value="${esc(d.max_power_w)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Cabinet Color", "Warna Kabinet")}</label>
                <input id="rkNewColor" type="color" class="ms-input" data-rkf="color" value="${esc(d.color || "#1e293b")}" style="padding:3px;height:36px;" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Floor", "Lantai")}</label>
                <select id="rkNewFloor" class="ms-select" data-rkf="floor_id" ${!this.canWrite ? "disabled" : ""}>
                  ${floors.map((f) => `<option value="${esc(f.id)}" ${d.floor_id === f.id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Rotation (°)", "Rotasi (°)")}</label>
                <input id="rkNewRot" type="number" step="15" class="ms-input" data-rkf="rotation" value="${esc(d.rotation ?? 0)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">X (m)</label>
                <input id="rkNewX" type="number" step="0.1" class="ms-input" data-rkf="pos_x" value="${esc(d.pos_x)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">Z (m)</label>
                <input id="rkNewZ" type="number" step="0.1" class="ms-input" data-rkf="pos_z" value="${esc(d.pos_z)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Notes", "Catatan")}</label>
              <textarea id="rkNewNotes" rows="3" class="ms-textarea" data-rkf="notes" ${!this.canWrite ? "disabled" : ""}>${esc(d.notes)}</textarea>
            </div>
          </div>
        `;
      } else {
        if (this.rackActivity === null) {
          bodyHtml = `<div class="ms-skeleton" style="height:100px;"></div>`;
        } else if (!this.rackActivity.length) {
          bodyHtml = `<div class="ms-empty">${this.t("No audit activity recorded for this rack yet.", "Belum ada aktivitas audit untuk rak ini.")}</div>`;
        } else {
          bodyHtml = `<div style="display:flex;flex-direction:column;gap:8px;">
            ${this.rackActivity
              .map(
                (ev) => `
              <div style="padding:8px 10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);font-size:12.5px;">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
                  <span class="ms-badge ms-badge-cyan">${esc(ev.action)}</span>
                  <span class="ms-code" style="font-size:11px;color:var(--text-dim);">${ev.timestamp ? esc(new Date(ev.timestamp).toLocaleString()) : "—"}</span>
                </div>
                <div style="color:var(--text-muted);">${esc(ev.username)} · ${esc(ev.details?.name || ev.resource_id || "")}</div>
              </div>`
              )
              .join("")}
          </div>`;
        }
      }

      this.dock.open({
        id: "racks_inspector",
        title: this.inspectorIsNew ? this.t("New Server Rack", "Rak Server Baru") : d.name,
        icon: "🗄️",
        tabsHtml: tabs.map((tb) => `<button type="button" class="ms-tab ${this.inspectorTab === tb.id ? "active" : ""}" data-rktab="${tb.id}">${esc(tb.label)}</button>`).join(""),
        contentHtml: bodyHtml,
        footerHtml: `
          ${!this.inspectorIsNew && this.canWrite ? `<button type="button" class="ms-btn ms-btn-danger" id="rkDockDelRack" style="margin-right:auto;">🗑️ ${this.t("Delete", "Hapus")}</button>` : ""}
          <button type="button" class="ms-btn" id="rkCancelNew">${this.t("Cancel", "Batal")}</button>
          ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="rkSubmitNew">💾 ${this.inspectorIsNew ? this.t("Create & Place", "Buat & Tempatkan") : this.t("Save Rack", "Simpan Rak")}</button>` : ""}
        `,
        onClose: () => {
          this.inspectorKind = null;
          this.inspectorDirty = false;
        },
      });

      this.dock.tabsEl.querySelectorAll("[data-rktab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.inspectorTab = btn.dataset.rktab;
          if (this.inspectorTab === "activity" && this.rackActivity === null && d.id) {
            this.loadRackActivity(d.id);
          }
          this.renderRackInspector();
        });
      });

      this.dock.bodyEl.querySelector("#rkNewPreset")?.addEventListener("change", (ev) => {
        const uVal = Number(ev.target.value);
        this.inspectorDraft.u_height = uVal;
        this.inspectorDirty = true;
        const uIn = this.dock.bodyEl.querySelector("#rkNewU");
        if (uIn) uIn.value = uVal;
      });
      this.dock.bodyEl.querySelectorAll("[data-rkf]").forEach((inp) => {
        const sync = () => {
          this.inspectorDraft[inp.dataset.rkf] = inp.value;
          this.inspectorDirty = true;
        };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });

      this.dock.footEl.querySelector("#rkCancelNew")?.addEventListener("click", () => this.dock.close());
      this.dock.footEl.querySelector("#rkDockDelRack")?.addEventListener("click", () => this.deleteRack(d.id));
      this.dock.footEl.querySelector("#rkSubmitNew")?.addEventListener("click", () => {
        const payload = {
          name: String(this.inspectorDraft.name || "").trim() || "Server Rack",
          floor_id: this.inspectorDraft.floor_id || "ground",
          u_height: Number(this.inspectorDraft.u_height || 42),
          width_in: Number(this.inspectorDraft.width_in || 19),
          depth_mm: Number(this.inspectorDraft.depth_mm || 1000),
          max_power_w: Number(this.inspectorDraft.max_power_w || 5000),
          color: this.inspectorDraft.color || "#1e293b",
          pos_x: Number(this.inspectorDraft.pos_x ?? 2.5),
          pos_z: Number(this.inspectorDraft.pos_z ?? 2.0),
          rotation: Number(this.inspectorDraft.rotation ?? 0),
          notes: this.inspectorDraft.notes || "",
        };
        if (this.inspectorIsNew) this.createRack(payload);
        else this.updateRack(d.id, payload);
      });
    }

    openDeviceInspector(device, initialTab = "general") {
      if (!this.dock || !device) return;
      this.selectedDeviceId = device.id;
      this.inspectorKind = "device";
      this.inspectorTab = initialTab;
      this.inspectorDirty = false;
      this.inspectorDraft = { ...device };
      this.renderDeviceInspector();
    }

    renderDeviceInspector() {
      const rack = this.activeRack;
      const dev = this.activeDevice;
      if (!this.dock || !rack || !dev) return;
      const d = this.inspectorDraft && this.inspectorDraft.id === dev.id ? this.inspectorDraft : { ...dev };
      this.inspectorDraft = d;

      const devCables = (this.cables || []).filter((c) => c.a_device_id === dev.id || c.b_device_id === dev.id);
      const allDevicesFlat = [];
      for (const rk of this.racks) {
        for (const item of rk.devices || []) {
          allDevicesFlat.push({ rackId: rk.id, rackName: rk.name, dev: item });
        }
      }

      const tabs = [
        { id: "general", label: this.t("General", "Umum") },
        { id: "media", label: this.t("Images & Style", "Foto & Gaya") },
        { id: "cables", label: `${this.t("Cables & Trace", "Kabel & Lacak")} (${devCables.length})` },
      ];

      let bodyHtml = "";
      if (this.inspectorTab === "general") {
        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field" style="grid-column:span 2;">
                <label class="ms-field-label">${this.t("Device Name", "Nama Perangkat")}</label>
                <input id="edDevName" class="ms-input" data-df="name" value="${esc(d.name)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Category", "Kategori")}</label>
                <select id="edDevType" class="ms-select" data-df="device_type" ${!this.canWrite ? "disabled" : ""}>
                  ${DEVICE_TYPES.map((dt) => `<option value="${dt.value}" ${dt.value === d.device_type ? "selected" : ""}>${dt.icon} ${this.t(dt.en, dt.id)}</option>`).join("")}
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Status", "Status")}</label>
                <select id="edDevStatus" class="ms-select" data-df="status" ${!this.canWrite ? "disabled" : ""}>
                  ${["active", "planned", "maintenance", "offline", "decommissioned"].map((st) => `<option value="${st}" ${st === d.status ? "selected" : ""}>${st}</option>`).join("")}
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Manufacturer", "Pabrikan")}</label>
                <input id="edDevMfr" class="ms-input" data-df="manufacturer" value="${esc(d.manufacturer)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Model", "Model")}</label>
                <input id="edDevModel" class="ms-input" data-df="model" value="${esc(d.model)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Bottom U", "Posisi U Bawah")}</label>
                <input id="edDevPos" type="number" min="1" max="${rack.u_height}" class="ms-input" data-df="u_position" value="${d.u_position}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Height (U)", "Tinggi (U)")}</label>
                <input id="edDevH" type="number" min="1" max="${rack.u_height}" class="ms-input" data-df="u_height" value="${d.u_height}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Face / Depth", "Sisi / Kedalaman")}</label>
                <select id="edDevFace" class="ms-select" data-df="face" ${!this.canWrite ? "disabled" : ""}>
                  <option value="both" ${d.face === "both" ? "selected" : ""}>${this.t("Full Depth (Front + Rear)", "Penuh (Depan + Belakang)")}</option>
                  <option value="front" ${d.face === "front" ? "selected" : ""}>${this.t("Front (Half Depth)", "Depan (Setengah)")}</option>
                  <option value="rear" ${d.face === "rear" ? "selected" : ""}>${this.t("Rear (Half Depth)", "Belakang (Setengah)")}</option>
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Width Slot", "Slot Lebar")}</label>
                <select id="edDevSlot" class="ms-select" data-df="half_slot" ${!this.canWrite ? "disabled" : ""}>
                  <option value="full" ${!d.half_width ? "selected" : ""}>${this.t('Full Width (19")', 'Lebar Penuh (19")')}</option>
                  <option value="left" ${d.half_width && d.half_slot === "left" ? "selected" : ""}>${this.t("Half-Width (Left)", "Setengah (Kiri)")}</option>
                  <option value="right" ${d.half_width && d.half_slot === "right" ? "selected" : ""}>${this.t("Half-Width (Right)", "Setengah (Kanan)")}</option>
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Power Draw (W)", "Daya (W)")}</label>
                <input id="edDevPower" type="number" step="5" min="0" class="ms-input" data-df="power_w" value="${d.power_w}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Serial Number", "Nomor Seri")}</label>
                <input id="edDevSerial" class="ms-input" data-df="serial" value="${esc(d.serial)}" ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field" style="grid-column:span 2;">
                <label class="ms-field-label">${this.t("Notes", "Catatan")}</label>
                <textarea id="edDevNotes" rows="2" class="ms-textarea" data-df="notes" ${!this.canWrite ? "disabled" : ""}>${esc(d.notes)}</textarea>
              </div>
            </div>
          </div>
        `;
      } else if (this.inspectorTab === "media") {
        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Front Image URL", "URL Foto Depan")}</label>
              <input id="edDevFrontImg" class="ms-input" data-df="front_image" value="${esc(d.front_image)}" placeholder="/static/rack_assets/..." ${!this.canWrite ? "disabled" : ""}>
              ${d.front_image ? `<img src="${esc(d.front_image)}" alt="Front preview" style="margin-top:6px;max-height:64px;object-fit:contain;background:#0b1120;border-radius:var(--radius-sm);border:1px solid var(--border-subtle);padding:4px;">` : ""}
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Rear Image URL", "URL Foto Belakang")}</label>
              <input id="edDevRearImg" class="ms-input" data-df="rear_image" value="${esc(d.rear_image)}" placeholder="/static/rack_assets/..." ${!this.canWrite ? "disabled" : ""}>
              ${d.rear_image ? `<img src="${esc(d.rear_image)}" alt="Rear preview" style="margin-top:6px;max-height:64px;object-fit:contain;background:#0b1120;border-radius:var(--radius-sm);border:1px solid var(--border-subtle);padding:4px;">` : ""}
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Fallback Color", "Warna Cadangan")}</label>
              <input id="edDevColor" type="color" class="ms-input" data-df="color" value="${esc(d.color || "#0284c7")}" style="padding:3px;height:36px;" ${!this.canWrite ? "disabled" : ""}>
            </div>
          </div>
        `;
      } else {
        const rowsHtml = devCables.length
          ? devCables
              .map((c) => {
                const isA = c.a_device_id === dev.id;
                const localPort = isA ? c.a_port : c.b_port;
                const localSide = isA ? c.a_port_side : c.b_port_side;
                const remRack = isA ? c.b_rack_name : c.a_rack_name;
                const remDev = isA ? c.b_device_name : c.a_device_name;
                const remPort = isA ? c.b_port : c.a_port;
                const remSide = isA ? c.b_port_side : c.a_port_side;
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);font-size:12.5px;">
                    <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                      <span style="width:10px;height:10px;border-radius:999px;background:${esc(c.color || "#22c55e")};flex-shrink:0;"></span>
                      <div style="min-width:0;">
                        <div><strong>${esc(localPort)}</strong>${localSide === "rear" ? " [rear]" : ""} → <span class="ms-code">${esc(c.label)}</span></div>
                        <div style="font-size:11.5px;color:var(--text-muted);">${esc(remDev || "Device")} · <span style="color:var(--accent-cyan);">${esc(remPort)}${remSide === "rear" ? " [rear]" : ""}</span>${remRack ? ` (${esc(remRack)})` : ""}</div>
                      </div>
                    </div>
                    <div style="display:flex;gap:4px;flex-shrink:0;">
                      <button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-trace-port="${esc(localPort)}">🔍 ${this.t("Trace", "Lacak")}</button>
                      ${this.canWrite && !c.from_3d_plan ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-del-cable="${esc(c.id)}" title="${this.t("Disconnect", "Putuskan")}">🗑️</button>` : ""}
                    </div>
                  </div>
                `;
              })
              .join("")
          : `<div class="ms-empty" style="padding:14px;">${this.t("No cables connected to this device yet.", "Belum ada kabel terhubung ke perangkat ini.")}</div>`;

        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:13px;">${this.t("Connected Ports", "Port Terhubung")} (${devCables.length})</strong>
              ${devCables.length ? `<button type="button" class="ms-btn ms-btn-sm" id="rkBtnTraceAll">🔍 ${this.t("Full SVG Trace", "Jejak SVG")}</button>` : ""}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">${rowsHtml}</div>
            ${
              this.canWrite
                ? `
              <div style="padding:12px;border:1px dashed var(--border-color);border-radius:var(--radius-md);background:var(--bg-app);display:flex;flex-direction:column;gap:10px;">
                <div style="font-size:12.5px;font-weight:600;color:var(--accent-cyan);">+ ${this.t("Connect Port to Another Device / Patch Panel", "Hubungkan Port ke Perangkat / Patch Panel")}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div class="ms-field"><label class="ms-field-label">${this.t("Local Port (A)", "Port Lokal (A)")}</label><input id="cabAPort" class="ms-input" value="ge-0/0/0" placeholder="ge-0/0/0 / Port 1"></div>
                  <div class="ms-field"><label class="ms-field-label">${this.t("Local Side", "Sisi Lokal")}</label>
                    <select id="cabASide" class="ms-select"><option value="front">Front</option><option value="rear">Rear</option></select>
                  </div>
                  <div class="ms-field" style="grid-column:span 2;"><label class="ms-field-label">${this.t("Target Device (B)", "Perangkat Tujuan (B)")}</label>
                    <select id="cabBDev" class="ms-select">
                      ${allDevicesFlat.map((x) => `<option value="${esc(x.dev.id)}">${esc(x.rackName)} · U${x.dev.u_position} — ${esc(x.dev.name)} (${esc(x.dev.device_type)})</option>`).join("")}
                    </select>
                  </div>
                  <div class="ms-field"><label class="ms-field-label">${this.t("Target Port (B)", "Port Tujuan (B)")}</label><input id="cabBPort" class="ms-input" value="Port 1" placeholder="Port 1 / ge-0/0/1"></div>
                  <div class="ms-field"><label class="ms-field-label">${this.t("Target Side", "Sisi Tujuan")}</label>
                    <select id="cabBSide" class="ms-select"><option value="front">Front</option><option value="rear">Rear</option></select>
                  </div>
                  <div class="ms-field"><label class="ms-field-label">${this.t("Cable Label", "Label Kabel")}</label><input id="cabLabel" class="ms-input" placeholder="Cable #101"></div>
                  <div class="ms-field"><label class="ms-field-label">${this.t("Type & Color", "Tipe & Warna")}</label>
                    <div style="display:flex;gap:6px;">
                      <select id="cabType" class="ms-select" style="flex:1;">
                        <option value="fiber">Fiber</option><option value="ethernet">Ethernet</option><option value="dac">DAC</option><option value="power">Power</option><option value="console">Console</option>
                      </select>
                      <input id="cabColor" type="color" value="#22c55e" class="ms-input" style="width:40px;padding:3px;height:36px;">
                    </div>
                  </div>
                </div>
                <button type="button" class="ms-btn ms-btn-primary" id="rkBtnAddCable" style="align-self:flex-end;">🔗 ${this.t("Connect Cable", "Hubungkan Kabel")}</button>
              </div>
            `
                : ""
            }
          </div>
        `;
      }

      this.dock.open({
        id: "racks_device_inspector",
        title: `${dev.name} (U${dev.u_position})`,
        icon: typeMeta(dev.device_type).icon,
        tabsHtml: tabs.map((tb) => `<button type="button" class="ms-tab ${this.inspectorTab === tb.id ? "active" : ""}" data-devtab="${tb.id}">${esc(tb.label)}</button>`).join(""),
        contentHtml: bodyHtml,
        footerHtml: `
          <button type="button" class="ms-btn ms-btn-sm" id="rkBtnTraceDev" title="Open NetBox SVG Cable Trace">🔗 ${this.t("Trace", "Lacak")}</button>
          ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="rkBtnDelDev" style="margin-right:auto;">🗑️ ${this.t("Remove", "Hapus")}</button>` : ""}
          <button type="button" class="ms-btn" id="rkBtnCloseDev">${this.t("Close", "Tutup")}</button>
          ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="rkBtnSaveDev">💾 ${this.t("Save", "Simpan")}</button>` : ""}
        `,
        onClose: () => {
          this.inspectorKind = null;
          this.selectedDeviceId = null;
          this.render();
        },
      });

      this.dock.tabsEl.querySelectorAll("[data-devtab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.inspectorTab = btn.dataset.devtab;
          this.renderDeviceInspector();
        });
      });

      this.dock.bodyEl.querySelectorAll("[data-df]").forEach((inp) => {
        const sync = () => {
          const k = inp.dataset.df;
          if (k === "half_slot") {
            this.inspectorDraft.half_width = inp.value !== "full";
            this.inspectorDraft.half_slot = inp.value;
          } else if (k === "face") {
            this.inspectorDraft.face = inp.value;
            this.inspectorDraft.is_full_depth = inp.value === "both";
          } else {
            this.inspectorDraft[k] = inp.value;
          }
          this.inspectorDirty = true;
        };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });

      this.dock.bodyEl.querySelector("#rkBtnTraceAll")?.addEventListener("click", () => {
        window.RackCableTraceUI?.open(dev.id, null, { lang: this.lang });
      });
      this.dock.bodyEl.querySelectorAll("[data-trace-port]").forEach((btn) => {
        btn.addEventListener("click", () => {
          window.RackCableTraceUI?.open(dev.id, btn.dataset.tracePort || null, { lang: this.lang });
        });
      });
      this.dock.bodyEl.querySelectorAll("[data-del-cable]").forEach((btn) => {
        btn.addEventListener("click", () => this.deleteCable(btn.dataset.delCable));
      });
      this.dock.bodyEl.querySelector("#rkBtnAddCable")?.addEventListener("click", () => {
        const bDevId = this.dock.bodyEl.querySelector("#cabBDev")?.value;
        if (!bDevId) return;
        this.createCable({
          label: this.dock.bodyEl.querySelector("#cabLabel")?.value?.trim() || "",
          cable_type: this.dock.bodyEl.querySelector("#cabType")?.value || "fiber",
          color: this.dock.bodyEl.querySelector("#cabColor")?.value || "#22c55e",
          status: "connected",
          a_device_id: dev.id,
          a_port: this.dock.bodyEl.querySelector("#cabAPort")?.value?.trim() || "eth0",
          a_port_side: this.dock.bodyEl.querySelector("#cabASide")?.value || "front",
          b_device_id: bDevId,
          b_port: this.dock.bodyEl.querySelector("#cabBPort")?.value?.trim() || "Port 1",
          b_port_side: this.dock.bodyEl.querySelector("#cabBSide")?.value || "front",
        });
      });

      this.dock.footEl.querySelector("#rkBtnTraceDev")?.addEventListener("click", () => {
        window.RackCableTraceUI?.open(dev.id, null, { lang: this.lang });
      });
      this.dock.footEl.querySelector("#rkBtnDelDev")?.addEventListener("click", () => {
        this.deleteDevice(rack.id, dev.id);
      });
      this.dock.footEl.querySelector("#rkBtnCloseDev")?.addEventListener("click", () => {
        this.dock.close();
      });
      this.dock.footEl.querySelector("#rkBtnSaveDev")?.addEventListener("click", () => {
        const cur = this.inspectorDraft;
        this.updateDevice(rack.id, dev.id, {
          name: String(cur.name || "").trim(),
          device_type: cur.device_type,
          status: cur.status,
          manufacturer: String(cur.manufacturer || "").trim(),
          model: String(cur.model || "").trim(),
          u_position: Number(cur.u_position || 1),
          u_height: Number(cur.u_height || 1),
          face: cur.face || "both",
          is_full_depth: (cur.face || "both") === "both",
          half_width: Boolean(cur.half_width),
          half_slot: cur.half_width ? (cur.half_slot || "left") : "full",
          power_w: Number(cur.power_w || 0),
          color: cur.color || "#0284c7",
          front_image: String(cur.front_image || "").trim(),
          rear_image: String(cur.rear_image || "").trim(),
          serial: String(cur.serial || "").trim(),
          notes: cur.notes || "",
        });
      });
    }

    openCustomTemplateDock() {
      if (!this.dock) return;
      this.inspectorKind = "template";
      this.dock.open({
        id: "racks_template_dock",
        title: this.t("Add Custom Hardware Device", "Tambah Perangkat Kustom"),
        icon: "📦",
        contentHtml: `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="ms-field" style="grid-column:span 2;">
              <label class="ms-field-label">${this.t("Device Model / Name", "Nama / Model Perangkat")}</label>
              <input id="tplName" class="ms-input" placeholder="e.g. Sangfor NGAF M5600">
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Brand / Manufacturer", "Merek / Pabrikan")}</label>
              <input id="tplMfr" class="ms-input" placeholder="e.g. Sangfor, MikroTik">
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Category", "Kategori")}</label>
              <select id="tplType" class="ms-select">${DEVICE_TYPES.map((dt) => `<option value="${dt.value}">${dt.icon} ${this.t(dt.en, dt.id)}</option>`).join("")}</select>
            </div>
            <div class="ms-field"><label class="ms-field-label">${this.t("Height (U)", "Tinggi (U)")}</label><input id="tplU" type="number" min="1" max="70" value="1" class="ms-input"></div>
            <div class="ms-field"><label class="ms-field-label">${this.t("Power (W)", "Daya (W)")}</label><input id="tplPower" type="number" min="0" value="150" class="ms-input"></div>
            <div class="ms-field" style="grid-column:span 2;"><label class="ms-field-label">${this.t("Front Photo (PNG/JPG/WebP)", "Foto Depan")}</label><input id="tplFrontFile" type="file" accept=".png,.jpg,.jpeg,.webp" class="ms-input"></div>
            <div class="ms-field" style="grid-column:span 2;"><label class="ms-field-label">${this.t("Rear Photo (Optional)", "Foto Belakang (Opsional)")}</label><input id="tplRearFile" type="file" accept=".png,.jpg,.jpeg,.webp" class="ms-input"></div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="ms-btn" id="tplCancel">${this.t("Cancel", "Batal")}</button>
          <button type="button" class="ms-btn ms-btn-primary" id="tplSave">💾 ${this.t("Save to Library", "Simpan ke Pustaka")}</button>
        `,
        onClose: () => { this.inspectorKind = null; },
      });
      this.dock.footEl.querySelector("#tplCancel")?.addEventListener("click", () => this.dock.close());
      this.dock.footEl.querySelector("#tplSave")?.addEventListener("click", async () => {
        const name = this.dock.bodyEl.querySelector("#tplName")?.value?.trim();
        if (!name) { this.toast("Device name is required", "error"); return; }
        const device_type = this.dock.bodyEl.querySelector("#tplType")?.value || "custom";
        const u_height = Number(this.dock.bodyEl.querySelector("#tplU")?.value || 1);
        const manufacturer = this.dock.bodyEl.querySelector("#tplMfr")?.value?.trim() || "Custom";
        const power_w = Number(this.dock.bodyEl.querySelector("#tplPower")?.value || 0);
        const fFile = this.dock.bodyEl.querySelector("#tplFrontFile")?.files?.[0];
        const rFile = this.dock.bodyEl.querySelector("#tplRearFile")?.files?.[0];
        const front_image = fFile ? await this.uploadCustomImage(fFile, "front") : "";
        const rear_image = rFile ? await this.uploadCustomImage(rFile, "rear") : "";
        await this.createTemplate({ name, device_type, u_height, manufacturer, model: name, power_w, color: typeMeta(device_type).color, front_image, rear_image });
      });
    }

    openNetboxImportDock() {
      if (!this.dock) return;
      this.inspectorKind = "netbox";
      this.dock.open({
        id: "racks_netbox_dock",
        title: this.t("Import NetBox Device Types", "Impor Tipe Perangkat NetBox"),
        icon: "⬆",
        contentHtml: `
          <div class="ms-field">
            <label class="ms-field-label">${this.t("NetBox Device-Type YAML or JSON", "YAML atau JSON Tipe Perangkat NetBox")}</label>
            <textarea id="nbRawData" rows="10" class="ms-textarea ms-code" placeholder="manufacturer: Cisco&#10;model: Catalyst 9300-48P&#10;u_height: 1&#10;is_full_depth: false"></textarea>
          </div>
        `,
        footerHtml: `
          <button type="button" class="ms-btn" id="nbCancel">${this.t("Cancel", "Batal")}</button>
          <button type="button" class="ms-btn ms-btn-primary" id="nbSubmit">⬆ ${this.t("Import", "Impor")}</button>
        `,
        onClose: () => { this.inspectorKind = null; },
      });
      this.dock.footEl.querySelector("#nbCancel")?.addEventListener("click", () => this.dock.close());
      this.dock.footEl.querySelector("#nbSubmit")?.addEventListener("click", () => {
        const txt = this.dock.bodyEl.querySelector("#nbRawData")?.value?.trim();
        if (txt) this.importNetbox(txt);
      });
    }

    // ── Elevation Rendering ─────────────────────────────────────────────────

    renderElevationFace(rack, face) {
      const uMax = rack.u_height;
      const faceTitle = face === "front" ? this.t("Front", "Depan") : this.t("Rear", "Belakang");
      const allDevs = rack.devices || [];

      let cells = "";
      for (let u = uMax; u >= 1; u--) {
        const row = uMax - u + 1;
        const isMajor = u % 5 === 0 || u === 1 || u === uMax;
        cells += `<div class="rk-u-num ${isMajor ? "major" : ""}" style="grid-row:${row};">${u}</div>`;
        cells += `<div class="rk-u-slot" data-face="${face}" data-u="${u}" data-slot="left" style="grid-row:${row}; grid-column:2;">+ U${u}</div>`;
        cells += `<div class="rk-u-slot" data-face="${face}" data-u="${u}" data-slot="right" style="grid-row:${row}; grid-column:3;">+ U${u}</div>`;
      }

      for (const d of allDevs) {
        const topU = Math.min(uMax, d.u_position + d.u_height - 1);
        const startRow = uMax - topU + 1;
        const endRow = startRow + d.u_height;
        const colSpec = d.half_width ? (d.half_slot === "right" ? "3 / 4" : "2 / 3") : "2 / 4";

        const isShownHere = d.face === face || d.face === "both";
        const isOppositeHalfDepth = !isShownHere && d.face !== "both" && !d.is_full_depth;

        if (isOppositeHalfDepth) {
          const sideLbl = d.face === "front" ? this.t("front, half depth", "depan, setengah") : this.t("rear, half depth", "belakang, setengah");
          cells += `<div class="rk-dev-halfdepth" style="grid-row:${startRow} / ${endRow}; grid-column:${colSpec};" title="${esc(d.name)} (${sideLbl})">${esc(d.name)} (${sideLbl})</div>`;
          continue;
        }
        if (!isShownHere) continue;

        const meta = typeMeta(d.device_type);
        const isSel = this.selectedDeviceId === d.id;
        const imgUrl = face === "rear" ? (d.rear_image || (d.face === "rear" ? d.front_image : "")) : (d.front_image || "");
        const showImg = this.displayMode !== "label" && Boolean(imgUrl);
        const overlayClass = showImg ? (this.displayMode === "image" ? "img-only" : "img-label") : "";

        cells += `
          <div class="rk-dev-block ${isSel ? "selected" : ""}"
               draggable="${this.canWrite ? "true" : "false"}"
               data-dev-id="${esc(d.id)}"
               style="grid-row:${startRow} / ${endRow}; grid-column:${colSpec}; background:${esc(d.color || meta.color)};"
               title="${esc(d.name)} · ${esc(d.manufacturer)} ${esc(d.model)} · ${d.u_height}U (U${d.u_position}–U${topU}) · ${d.power_w}W · ${d.status}">
            ${showImg ? `<img class="rk-dev-img" src="${esc(imgUrl)}" alt="${esc(d.name)}" loading="lazy" />` : ""}
            <div class="rk-dev-overlay ${overlayClass}">
              <span style="display:flex;align-items:center;gap:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                <span class="rk-dev-dot" style="background:${statusColor(d.status)};color:${statusColor(d.status)};"></span>
                <span style="overflow:hidden;text-overflow:ellipsis;">${esc(d.name)}</span>
              </span>
              <span style="font-size:10.5px;opacity:0.92;white-space:nowrap;flex-shrink:0;">
                ${d.u_height}U${d.power_w > 0 ? ` · ${Math.round(d.power_w)}W` : ""}
              </span>
            </div>
          </div>
        `;
      }

      const emptyHint = allDevs.length === 0 && face === "front"
        ? `<div style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;color:var(--text-muted);font-size:12.5px;text-align:center;padding:12px;">${this.t("Empty rack. Drag a device in from the library or click +.", "Rak kosong. Seret perangkat dari pustaka atau klik +.")}</div>`
        : "";

      return `
        <div class="rk-cabinet">
          <div class="rk-cabinet-head">
            <span>${faceTitle}</span>
            <span class="ms-code" style="font-size:11px;">${uMax}U · ${rack.width_in}"</span>
          </div>
          <div class="rk-u-grid" style="--rk-u-px:${uMax > 48 ? 22 : 28}px;">
            ${cells}
            ${emptyHint}
          </div>
        </div>
      `;
    }

    renderDeviceCatalogList(rack) {
      const q = this.libFilter.trim().toLowerCase();
      let items = this.catalog;
      if (q) {
        items = items.filter(
          (d) =>
            (d.brand || "").toLowerCase().includes(q) ||
            (d.model || "").toLowerCase().includes(q) ||
            (d.name || "").toLowerCase().includes(q) ||
            (d.device_type || "").toLowerCase().includes(q) ||
            (d.slug || "").toLowerCase().includes(q)
        );
      }

      const renderRow = (d) => {
        const displayName = d.name || d.model || d.slug;
        const depthTag = d.is_full_depth ? "" : " ½D";
        const widthTag = d.half_width ? " ½W" : "";
        return `
          <div class="rk-tpl-item" draggable="${this.canWrite ? "true" : "false"}" data-cat-slug="${esc(d.slug)}">
            ${d.front_image ? `<img class="rk-tpl-thumb" src="${esc(d.front_image)}" alt="" loading="lazy" />` : `<span class="rk-tpl-thumb" style="background:${esc(d.color)};"></span>`}
            <div style="flex:1;min-width:0;">
              <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(d.brand)} ${esc(displayName)}">${esc(displayName)}</div>
              <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                ${esc(d.brand)}${d.rear_image ? " · Front+Rear" : ""}${depthTag}${widthTag}
              </div>
            </div>
            <span class="ms-badge ms-badge-muted">${d.u_height}U</span>
            ${this.canWrite && rack ? `<button type="button" class="ms-btn ms-btn-sm" style="padding:2px 8px;" data-quick-mount-slug="${esc(d.slug)}" title="${this.t("Mount at first free U", "Pasang di U kosong pertama")}">+</button>` : ""}
          </div>
        `;
      };

      if (this.deviceSortTab === "az") {
        const sorted = [...items].sort((a, b) => (a.model || a.name || "").localeCompare(b.model || b.name || "")).slice(0, 120);
        return sorted.length
          ? `<div class="rk-brand-group">${sorted.map(renderRow).join("")}</div>`
          : `<div class="ms-empty">${this.t("No matching devices.", "Tidak ada perangkat yang cocok.")}</div>`;
      }

      const groups = new Map();
      for (const d of items) {
        const key = this.deviceSortTab === "category"
          ? this.t(typeMeta(d.device_type).en, typeMeta(d.device_type).id)
          : (d.brand || "Generic");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(d);
      }

      const priority = ["MikroTik", "Sangfor", "Supermicro", "Dell", "HPE", "Juniper", "Ubiquiti", "Cisco", "Fortinet", "Palo Alto", "Arista", "APC", "Eaton", "Synology", "QNAP", "Generic"];
      const keys = [...groups.keys()].sort((a, b) => {
        if (this.deviceSortTab === "brand") {
          const ia = priority.indexOf(a), ib = priority.indexOf(b);
          if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        }
        return a.localeCompare(b);
      });

      if (!keys.length) {
        return `<div class="ms-empty">${this.t("No matching devices.", "Tidak ada perangkat yang cocok.")}</div>`;
      }

      return keys
        .map((k) => {
          const arr = groups.get(k);
          const isOpen = Boolean(q) || this.expandedGroups.has(k);
          const ordered = [...arr].sort((a, b) => Number(!!b.rear_image) - Number(!!a.rear_image) || Number(!!b.has_real_image) - Number(!!a.has_real_image) || (a.model || "").localeCompare(b.model || ""));
          return `
            <div class="rk-brand-group">
              <div class="rk-brand-head" data-toggle-group="${esc(k)}">
                <span>${isOpen ? "▾" : "▸"} ${esc(k)}</span>
                <span style="font-size:11.5px;color:var(--text-muted);">(${arr.length})</span>
              </div>
              ${isOpen ? `<div>${ordered.slice(0, 60).map(renderRow).join("")}</div>` : ""}
            </div>
          `;
        })
        .join("");
    }

    renderTableView(hostEl) {
      const floors = this.getFloors();
      const filtered = this.racks.filter((r) => !this.tableState.floorFilter || (r.floor_id || "ground") === this.tableState.floorFilter);
      const bulkHtml =
        this.canWrite && this.tableState.selectedIds.size > 0
          ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="rkBulkDelBtn">🗑️ ${this.t("Delete", "Hapus")} (${this.tableState.selectedIds.size})</button>`
          : "";

      this.UI.renderDataTable(hostEl, {
        rows: filtered,
        rowKey: (r) => r.id,
        selectable: this.canWrite,
        selectedIds: this.tableState.selectedIds,
        activeRowId: this.selectedRackId,
        searchQuery: this.tableState.searchQuery,
        sortKey: this.tableState.sortKey,
        sortDir: this.tableState.sortDir,
        page: this.tableState.page,
        pageSize: 20,
        searchPlaceholder: this.t("Search racks by name, floor, notes...", "Cari rak berdasarkan nama, lantai, catatan..."),
        toolbarExtraHtml: `
          ${bulkHtml}
          <select class="ms-select" id="rkFloorFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12.5px;">
            <option value="">${this.t("Floor: All", "Lantai: Semua")}</option>
            ${floors.map((f) => `<option value="${esc(f.id)}" ${this.tableState.floorFilter === f.id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
          </select>
        `,
        columns: [
          {
            key: "name",
            label: this.t("Rack", "Rak"),
            sortable: true,
            searchValue: (r) => `${r.name} ${r.floor_id || ""} ${r.notes || ""}`,
            render: (r) => `
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:10px;height:18px;border-radius:3px;background:${esc(r.color || "#1e293b")};border:1px solid var(--border-color);flex-shrink:0;"></span>
                <div>
                  <strong>${esc(r.name)}</strong>
                  <div style="font-size:11.5px;color:var(--text-muted);">${esc(r.floor_id || "ground")} · ${r.width_in}" × ${r.depth_mm}mm</div>
                </div>
              </div>`,
          },
          {
            key: "u_height",
            label: this.t("U-Space", "Ruang U"),
            sortable: true,
            sortValue: (r) => r.utilization?.u_percent ?? 0,
            render: (r) => {
              const u = r.utilization || {};
              return `
                <div><strong>${u.u_used || 0}/${r.u_height}U</strong> <span class="ms-badge ${u.u_percent > 85 ? "ms-badge-red" : "ms-badge-cyan"}">${u.u_percent || 0}%</span></div>
                <div class="rk-bar" style="max-width:120px;"><span style="width:${Math.min(100, u.u_percent || 0)}%;"></span></div>
              `;
            },
          },
          {
            key: "power",
            label: this.t("Power", "Daya"),
            sortable: true,
            sortValue: (r) => r.utilization?.total_power_w ?? 0,
            render: (r) => {
              const u = r.utilization || {};
              return `<span class="ms-code">${Math.round(u.total_power_w || 0)}W</span> <span style="color:var(--text-muted);font-size:11.5px;">/ ${Math.round(r.max_power_w || 5000)}W</span>`;
            },
          },
          {
            key: "devices",
            label: this.t("Devices", "Perangkat"),
            sortable: true,
            sortValue: (r) => (r.devices || []).length,
            render: (r) => `<span class="ms-badge ms-badge-muted">${(r.devices || []).length}</span>`,
          },
          {
            key: "pos_x",
            label: this.t("3D Pos", "Posisi 3D"),
            render: (r) => `<span class="ms-code" style="font-size:11.5px;">(${Number(r.pos_x || 0).toFixed(1)}, ${Number(r.pos_z || 0).toFixed(1)})</span>`,
          },
          {
            key: "_act",
            label: "",
            render: (r) => `
              <div style="display:flex;gap:5px;justify-content:flex-end;">
                <button type="button" class="ms-btn ms-btn-sm" data-tbl-elev="${esc(r.id)}">🗄️ ${this.t("Elevation", "Elevasi")}</button>
                <button type="button" class="ms-btn ms-btn-sm" data-tbl-edit="${esc(r.id)}">${this.canWrite ? this.t("Edit", "Ubah") : this.t("Inspect", "Detail")}</button>
                <button type="button" class="ms-btn ms-btn-sm" data-tbl-3d="${esc(r.id)}" title="Focus in 3D Scene">🎯 3D</button>
              </div>`,
          },
        ],
        onRowClick: (r) => {
          this.selectedRackId = r.id;
          this.openRackInspector(r);
        },
        onStateChange: (patch) => {
          const wasSearchFocused = document.activeElement?.matches?.("[data-ms-table-search]");
          const caret = wasSearchFocused ? document.activeElement.selectionStart : null;
          Object.assign(this.tableState, patch);
          this.render();
          if (wasSearchFocused) {
            const inp = this.container.querySelector("[data-ms-table-search]");
            if (inp) {
              inp.focus();
              if (caret != null) inp.setSelectionRange(caret, caret);
            }
          }
        },
      });

      hostEl.querySelector("#rkFloorFilter")?.addEventListener("change", (e) => {
        this.tableState.floorFilter = e.target.value;
        this.tableState.page = 1;
        this.render();
      });
      hostEl.querySelector("#rkBulkDelBtn")?.addEventListener("click", () => {
        this.bulkDeleteRacks([...this.tableState.selectedIds]);
      });
      hostEl.querySelectorAll("[data-tbl-elev]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.selectedRackId = btn.dataset.tblElev;
          this.mainView = "elevation";
          this.dock?.close?.();
          this.render();
        });
      });
      hostEl.querySelectorAll("[data-tbl-edit]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const rk = this.racks.find((x) => x.id === btn.dataset.tblEdit);
          if (rk) {
            this.selectedRackId = rk.id;
            this.openRackInspector(rk);
          }
        });
      });
      hostEl.querySelectorAll("[data-tbl-3d]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const rk = this.racks.find((x) => x.id === btn.dataset.tbl3d);
          if (rk) this.focusRackIn3D(rk);
        });
      });
    }

    render() {
      const rack = this.activeRack;

      const headerHtml = `
        <div class="ms-page-head">
          <div>
            <h2 class="ms-page-title">🗄️ ${this.t("Racks", "Rak Server")}</h2>
            <p class="ms-page-sub">${this.t("Manage 4U–70U racks, front & rear elevation, mounted hardware, power draw, and NetBox-style cable traces.", "Kelola rak 4U–70U, elevasi depan & belakang, perangkat, daya, dan jejak kabel ala NetBox.")}</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <a href="/api/v1/racks/export" download="racks_export.json" class="ms-btn ms-btn-sm" style="text-decoration:none;">⬇ ${this.t("Export JSON", "Ekspor JSON")}</a>
            ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="rkNewRackTopBtn">+ ${this.t("New Rack", "Rak Baru")}</button>` : ""}
          </div>
        </div>
        <div class="ms-tabs" style="margin-bottom:14px;">
          <button type="button" class="ms-tab ${this.mainView === "elevation" ? "active" : ""}" data-rk-view="elevation">🗄️ ${this.t("Elevation View", "Tampilan Elevasi")}</button>
          <button type="button" class="ms-tab ${this.mainView === "table" ? "active" : ""}" data-rk-view="table">📋 ${this.t("Racks Table", "Tabel Rak")} (${this.racks.length})</button>
        </div>
      `;

      if (this.mainView === "table") {
        this.container.innerHTML = `${headerHtml}<div class="ms-card" id="rkTableHost"></div>`;
        this.renderTableView(this.container.querySelector("#rkTableHost"));
        this.bindTopEvents();
        return;
      }

      const racksListHtml = this.racks.length
        ? this.racks
            .map((r) => {
              const u = r.utilization || {};
              return `
                <div class="rk-rack-item ${r.id === this.selectedRackId ? "active" : ""}" data-select-rack="${esc(r.id)}">
                  <div style="overflow:hidden;min-width:0;flex:1;">
                    <div style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">🗄️ ${esc(r.name)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">${r.u_height}U · ${u.u_used || 0}/${r.u_height}U · ${Math.round(u.total_power_w || 0)}W</div>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-sm" style="padding:3px 7px;" data-edit-rack="${esc(r.id)}" title="${this.t("Edit Rack", "Ubah Rak")}">✏️</button>` : ""}
                    ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" style="padding:3px 7px;" data-del-rack="${esc(r.id)}" title="${this.t("Delete Rack", "Hapus Rak")}">🗑️</button>` : ""}
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="ms-empty">${this.t("No racks yet. Create a 4U–70U rack above.", "Belum ada rak. Buat rak 4U–70U di atas.")}</div>`;

      const sidebarHtml = `
        <div class="ms-card" style="display:flex;flex-direction:column;max-height:calc(100vh - 180px);padding:12px;">
          <div class="ms-tabs" style="margin-bottom:10px;">
            <button type="button" class="ms-tab ${this.sidebarMode === "racks" ? "active" : ""}" data-sb-mode="racks" style="flex:1;">🗄️ ${this.t("Racks", "Rak")} (${this.racks.length})</button>
            <button type="button" class="ms-tab ${this.sidebarMode === "devices" ? "active" : ""}" data-sb-mode="devices" style="flex:1;">📦 ${this.t("Devices", "Perangkat")} (${this.catalog.length})</button>
          </div>
          ${
            this.sidebarMode === "racks"
              ? `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span style="font-size:12px;color:var(--text-muted);">${this.t("4U–70U Rack Cabinets", "Kabinet Rak 4U–70U")}</span>
              ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="rkToggleNew">+ ${this.t("New Rack", "Rak Baru")}</button>` : ""}
            </div>
            <div style="overflow-y:auto;flex:1;">${racksListHtml}</div>
          `
              : `
            <div class="ms-tabs" style="margin-bottom:8px;">
              <button type="button" class="ms-tab ${this.deviceSortTab === "brand" ? "active" : ""}" data-sort-tab="brand" style="flex:1;padding:6px 4px;font-size:12px;">${this.t("Brand", "Merek")}</button>
              <button type="button" class="ms-tab ${this.deviceSortTab === "category" ? "active" : ""}" data-sort-tab="category" style="flex:1;padding:6px 4px;font-size:12px;">${this.t("Category", "Kategori")}</button>
              <button type="button" class="ms-tab ${this.deviceSortTab === "az" ? "active" : ""}" data-sort-tab="az" style="flex:1;padding:6px 4px;font-size:12px;">A–Z</button>
            </div>
            <input id="rkLibSearch" type="search" class="ms-input" style="margin-bottom:8px;" placeholder="${this.t("Search MikroTik, Sangfor, Dell, HPE...", "Cari MikroTik, Sangfor, Dell, HPE...")}" value="${esc(this.libFilter)}" />
            <div style="overflow-y:auto;flex:1;padding-right:2px;">
              ${this.renderDeviceCatalogList(rack)}
            </div>
            ${
              this.canWrite
                ? `
              <div style="display:flex;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid var(--border-subtle);">
                <button type="button" class="ms-btn ms-btn-sm ms-btn-primary" style="flex:1;" id="rkToggleNewTpl">+ ${this.t("Custom Device", "Kustom")}</button>
                <button type="button" class="ms-btn ms-btn-sm" id="rkToggleNetbox">⬆ NetBox</button>
              </div>
            `
                : ""
            }
          `
          }
        </div>
      `;

      let centerHtml = `<div class="ms-card"><div class="ms-empty">${this.t("Select or create a rack to view its front & rear hardware elevation.", "Pilih atau buat rak untuk melihat elevasi perangkat depan & belakang.")}</div></div>`;
      if (rack) {
        const u = rack.utilization || {};
        centerHtml = `
          <div class="ms-card">
            <div class="ms-section-title" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">
              <span style="display:flex;align-items:center;gap:8px;">
                <span>🗄️ ${esc(rack.name)}</span>
                <span class="ms-badge ms-badge-muted">${rack.u_height}U · ${rack.width_in}" · ${rack.depth_mm}mm</span>
              </span>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <button type="button" class="ms-btn ms-btn-sm" id="rkFocus3dBtn" title="Jump to Rack in 3D Scene">🎯 ${this.t("Focus 3D", "Fokus 3D")}</button>
                <button type="button" class="ms-btn ms-btn-sm" id="rkEditRackBtn">⚙️ ${this.canWrite ? this.t("Edit Rack", "Ubah Rak") : this.t("Rack Info", "Info Rak")}</button>
                <button type="button" class="ms-btn ms-btn-sm" id="rkUndoBtn" ${this.undoStack.length ? "" : "disabled"} title="Undo">↶</button>
                <button type="button" class="ms-btn ms-btn-sm" id="rkRedoBtn" ${this.redoStack.length ? "" : "disabled"} title="Redo">↷</button>
              </div>
            </div>

            <div class="rk-stats">
              <div class="rk-stat-box">
                <div style="display:flex;justify-content:space-between;font-size:12.5px;">
                  <span style="color:var(--text-muted);">${this.t("U-Space Utilization", "Penggunaan Ruang U")}</span>
                  <strong>${u.u_used || 0} / ${u.u_total || rack.u_height}U (${u.u_percent || 0}%)</strong>
                </div>
                <div class="rk-bar"><span style="width:${Math.min(100, u.u_percent || 0)}%;"></span></div>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${u.u_free ?? rack.u_height}U ${this.t("free", "tersedia")} · ${u.device_count || 0} ${this.t("devices", "perangkat")}</div>
              </div>
              <div class="rk-stat-box">
                <div style="display:flex;justify-content:space-between;font-size:12.5px;">
                  <span style="color:var(--text-muted);">${this.t("Total Power Draw", "Total Konsumsi Daya")}</span>
                  <strong>${Math.round(u.total_power_w || 0)}W / ${Math.round(u.max_power_w || rack.max_power_w)}W</strong>
                </div>
                <div class="rk-bar"><span style="width:${Math.min(100, u.power_percent || 0)}%;background:${(u.power_percent || 0) > 85 ? "var(--accent-danger)" : "var(--accent-amber)"};"></span></div>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${u.power_percent || 0}% ${this.t("of rack budget", "dari kapasitas rak")}</div>
              </div>
            </div>

            <div class="rk-stage">
              <div class="rk-elev-grid" style="transform:scale(${this.zoomPct / 100});">
                ${this.renderElevationFace(rack, "front")}
                ${this.renderElevationFace(rack, "rear")}
              </div>
              <div class="rk-toolbar">
                <button type="button" class="ms-btn ms-btn-sm" id="rkZoomOut" title="Zoom Out">−</button>
                <span class="ms-code" style="font-size:12px;font-weight:600;min-width:44px;text-align:center;">${this.zoomPct}%</span>
                <button type="button" class="ms-btn ms-btn-sm" id="rkZoomIn" title="Zoom In">+</button>
                <span style="width:1px;height:16px;background:var(--border-subtle);margin:0 2px;"></span>
                <button type="button" class="ms-btn ms-btn-sm ${this.displayMode === "image" ? "ms-btn-primary" : ""}" data-disp-mode="image">🖼️ ${this.t("Image", "Gambar")}</button>
                <button type="button" class="ms-btn ms-btn-sm ${this.displayMode === "image-label" ? "ms-btn-primary" : ""}" data-disp-mode="image-label">🖼️+T</button>
                <button type="button" class="ms-btn ms-btn-sm ${this.displayMode === "label" ? "ms-btn-primary" : ""}" data-disp-mode="label">T</button>
              </div>
            </div>
          </div>
        `;
      }

      this.container.innerHTML = `
        ${headerHtml}
        <div class="rk-shell">
          ${sidebarHtml}
          <div>${centerHtml}</div>
        </div>
      `;

      this.bindTopEvents();
      this.bindElevationEvents();
    }

    bindTopEvents() {
      const root = this.container;
      root.querySelectorAll("[data-rk-view]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.mainView = btn.dataset.rkView;
          this.render();
        });
      });
      root.querySelector("#rkNewRackTopBtn")?.addEventListener("click", () => this.openRackInspector(null));
    }

    findFirstFreeSlot(rack, uHeight, face = "front", halfWidth = false) {
      for (let u = 1; u <= rack.u_height - uHeight + 1; u++) {
        if (!checkLocalOverlap(rack, { u_position: u, u_height: uHeight, face, half_width: halfWidth, half_slot: halfWidth ? "left" : "full" })) {
          return { u, half_slot: halfWidth ? "left" : "full" };
        }
        if (halfWidth && !checkLocalOverlap(rack, { u_position: u, u_height: uHeight, face, half_width: true, half_slot: "right" })) {
          return { u, half_slot: "right" };
        }
      }
      return null;
    }

    buildMountPayloadFromCatalog(item, uPos, face, halfSlot) {
      const displayName = item.name || `${item.brand && item.brand !== "Generic" ? item.brand + " " : ""}${item.model}`;
      const isFull = item.is_full_depth !== false;
      return {
        name: displayName.slice(0, 120),
        device_type: item.device_type || "server",
        manufacturer: item.brand || item.manufacturer || "",
        model: item.model || displayName,
        slug: item.slug || "",
        u_height: item.u_height || 1,
        u_position: uPos,
        face: isFull ? "both" : face,
        is_full_depth: isFull,
        half_width: Boolean(item.half_width),
        half_slot: item.half_width ? (halfSlot || "left") : "full",
        power_w: Number(item.power_w || 0),
        status: "active",
        color: item.color || typeMeta(item.device_type).color,
        front_image: item.front_image || "",
        rear_image: item.rear_image || "",
      };
    }

    bindElevationEvents() {
      const root = this.container;
      const rack = this.activeRack;

      root.querySelectorAll("[data-sb-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sidebarMode = btn.dataset.sbMode;
          this.render();
        });
      });

      root.querySelectorAll("[data-sort-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.deviceSortTab = btn.dataset.sortTab;
          this.render();
        });
      });

      root.querySelectorAll("[data-toggle-group]").forEach((hdr) => {
        hdr.addEventListener("click", () => {
          const g = hdr.dataset.toggleGroup;
          if (this.expandedGroups.has(g)) this.expandedGroups.delete(g);
          else this.expandedGroups.add(g);
          this.render();
        });
      });

      root.querySelector("#rkZoomOut")?.addEventListener("click", () => {
        this.zoomPct = Math.max(70, this.zoomPct - 10);
        this.render();
      });
      root.querySelector("#rkZoomIn")?.addEventListener("click", () => {
        this.zoomPct = Math.min(140, this.zoomPct + 10);
        this.render();
      });
      root.querySelectorAll("[data-disp-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.displayMode = btn.dataset.dispMode;
          this.render();
        });
      });

      root.querySelector("#rkEditRackBtn")?.addEventListener("click", () => {
        if (rack) this.openRackInspector(rack);
      });
      root.querySelector("#rkFocus3dBtn")?.addEventListener("click", () => {
        if (rack) this.focusRackIn3D(rack);
      });
      root.querySelector("#rkToggleNew")?.addEventListener("click", () => this.openRackInspector(null));
      root.querySelector("#rkToggleNewTpl")?.addEventListener("click", () => this.openCustomTemplateDock());
      root.querySelector("#rkToggleNetbox")?.addEventListener("click", () => this.openNetboxImportDock());
      root.querySelector("#rkUndoBtn")?.addEventListener("click", () => this.undo());
      root.querySelector("#rkRedoBtn")?.addEventListener("click", () => this.redo());

      root.querySelectorAll("[data-select-rack]").forEach((el) => {
        el.addEventListener("click", (ev) => {
          if (ev.target.closest("[data-del-rack], [data-edit-rack]")) return;
          this.selectedRackId = el.dataset.selectRack;
          this.selectedDeviceId = null;
          this.dock?.close?.();
          this.render();
        });
      });
      root.querySelectorAll("[data-edit-rack]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const rk = this.racks.find((x) => x.id === btn.dataset.editRack);
          if (rk) {
            this.selectedRackId = rk.id;
            this.openRackInspector(rk);
          }
        });
      });
      root.querySelectorAll("[data-del-rack]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.deleteRack(btn.dataset.delRack);
        });
      });

      root.querySelector("#rkLibSearch")?.addEventListener("input", (ev) => {
        this.libFilter = ev.target.value;
        this.render();
        const inp = root.querySelector("#rkLibSearch");
        if (inp) { inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; }
      });

      root.querySelectorAll("[data-quick-mount-slug]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (!rack) return;
          const item = this.catalog.find((x) => x.slug === btn.dataset.quickMountSlug);
          if (!item) return;
          const face = item.is_full_depth !== false ? "both" : "front";
          const slot = this.findFirstFreeSlot(rack, item.u_height, face, item.half_width);
          if (!slot) {
            this.toast(this.t(`No free ${item.u_height}U space available in "${rack.name}"`, `Tidak ada ruang kosong ${item.u_height}U di "${rack.name}"`), "error");
            return;
          }
          this.mountDevice(rack.id, this.buildMountPayloadFromCatalog(item, slot.u, face, slot.half_slot));
        });
      });

      root.querySelectorAll("[data-cat-slug]").forEach((el) => {
        el.addEventListener("dragstart", (ev) => {
          const item = this.catalog.find((x) => x.slug === el.dataset.catSlug);
          if (!item) return;
          this.dragPayload = { kind: "catalog", item };
          ev.dataTransfer?.setData("text/plain", item.slug);
        });
      });

      root.querySelectorAll("[data-dev-id]").forEach((el) => {
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const d = (rack?.devices || []).find((x) => x.id === el.dataset.devId);
          if (d) {
            this.selectedDeviceId = d.id;
            this.render();
            this.openDeviceInspector(d, "general");
          }
        });
        el.addEventListener("dragstart", (ev) => {
          if (!rack) return;
          const d = (rack.devices || []).find((x) => x.id === el.dataset.devId);
          if (!d) return;
          this.dragPayload = { kind: "device", dev: d };
          ev.dataTransfer?.setData("text/plain", d.id);
        });
      });

      const clearDropPreview = () => {
        root.querySelectorAll(".rk-u-slot.drop-ok, .rk-u-slot.drop-bad").forEach((el) => el.classList.remove("drop-ok", "drop-bad"));
        root.querySelectorAll(".rk-drop-ghost").forEach((el) => el.remove());
      };

      root.querySelectorAll("[data-cat-slug], [data-dev-id]").forEach((el) => el.addEventListener("dragend", clearDropPreview));
      root.querySelectorAll(".rk-u-grid").forEach((gridEl) => {
        gridEl.addEventListener("dragleave", (ev) => {
          if (!gridEl.contains(ev.relatedTarget)) clearDropPreview();
        });
      });

      root.querySelectorAll(".rk-u-slot").forEach((slotEl) => {
        slotEl.addEventListener("dragover", (ev) => {
          if (!this.canWrite || !rack || !this.dragPayload) return;
          ev.preventDefault();
          const targetU = Number(slotEl.dataset.u);
          const targetFace = slotEl.dataset.face;
          const targetHalfSlot = slotEl.dataset.slot;
          const isCat = this.dragPayload.kind === "catalog";
          const uH = Math.max(1, Number((isCat ? this.dragPayload.item.u_height : this.dragPayload.dev.u_height) || 1));
          const devName = isCat ? (this.dragPayload.item.model || this.dragPayload.item.name) : this.dragPayload.dev.name;
          const cand = isCat
            ? {
                u_position: targetU,
                u_height: uH,
                face: this.dragPayload.item.is_full_depth !== false ? "both" : targetFace,
                half_width: Boolean(this.dragPayload.item.half_width),
                half_slot: this.dragPayload.item.half_width ? targetHalfSlot : "full",
              }
            : {
                u_position: targetU,
                u_height: uH,
                face: this.dragPayload.dev.face === "both" ? "both" : targetFace,
                half_width: this.dragPayload.dev.half_width,
                half_slot: this.dragPayload.dev.half_width ? targetHalfSlot : "full",
              };
          const err = checkLocalOverlap(rack, cand, isCat ? null : this.dragPayload.dev.id);
          const ok = !err;

          clearDropPreview();
          const uMax = rack.u_height;
          const topU = targetU + uH - 1;
          const clampedTop = Math.min(uMax, topU);
          const spanRows = Math.max(1, clampedTop - targetU + 1);
          const startRow = uMax - clampedTop + 1;
          const gridEl = slotEl.closest(".rk-u-grid");

          if (gridEl) {
            for (let u = targetU; u <= clampedTop; u++) {
              const slotsToMark = cand.half_width ? [cand.half_slot] : ["left", "right"];
              for (const sl of slotsToMark) {
                const cell = gridEl.querySelector(`.rk-u-slot[data-face="${targetFace}"][data-u="${u}"][data-slot="${sl}"]`);
                if (cell) cell.classList.add(ok ? "drop-ok" : "drop-bad");
              }
            }
            const ghost = document.createElement("div");
            ghost.className = `rk-drop-ghost ${ok ? "ok" : "bad"}`;
            ghost.style.gridRow = `${startRow} / span ${spanRows}`;
            ghost.style.gridColumn = cand.half_width ? (cand.half_slot === "right" ? "3 / 4" : "2 / 3") : "2 / 4";
            const rangeLbl = uH > 1 ? `U${targetU}–U${topU}` : `U${targetU}`;
            ghost.textContent = ok ? `${devName} · ${uH}U (${rangeLbl})` : `⚠ ${uH}U (${rangeLbl}) — ${err}`;
            gridEl.appendChild(ghost);
          }
        });

        slotEl.addEventListener("drop", (ev) => {
          ev.preventDefault();
          clearDropPreview();
          if (!this.canWrite || !rack || !this.dragPayload) return;
          const targetU = Number(slotEl.dataset.u);
          const targetFace = slotEl.dataset.face;
          const targetHalfSlot = slotEl.dataset.slot;
          const payload = this.dragPayload;
          this.dragPayload = null;

          if (payload.kind === "catalog") {
            this.mountDevice(rack.id, this.buildMountPayloadFromCatalog(payload.item, targetU, targetFace, targetHalfSlot));
          } else if (payload.kind === "device") {
            const d = payload.dev;
            this.updateDevice(rack.id, d.id, {
              u_position: targetU,
              face: d.face === "both" ? "both" : targetFace,
              half_slot: d.half_width ? targetHalfSlot : "full",
            });
          }
        });
      });
    }
  }

  window.RackElevationUI = {
    mount(container, opts) {
      const ctrl = new RackElevationController(container, opts);
      ctrl.loadAll(opts?.rackId || null);
      return ctrl;
    },
  };
})();
