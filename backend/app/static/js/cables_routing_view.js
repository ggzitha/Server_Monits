/**
 * cables_routing_view.js — Step 5 Unified 3D Cables & Cable Routing Docked Module
 *
 * Replaces the legacy #drawerCables overlay & inline form with:
 * - Three unified sub-tabs inside #monitsDock:
 *     1) 3D Runs: DataTable of 3D floor-plan cable runs & trays (search, type filter, sort, bulk delete)
 *     2) Port Cables: DataTable of structured RackCable connections + NetBox SVG Cable Trace
 *     3) Layers: 3D cable layer visibility toggles (Power, Fiber, Ethernet, Cable Trays)
 * - 3-Tab 3D Cable Run & Routing Inspector:
 *     General | Routing & Waypoints (Auto-Route L-Bend, Via Overhead Tray, interactive Pick on Plan) | Endpoints
 * - Port-to-Port Cable Inspector (Create / Edit / Delete / Trace)
 * - Undo toasts, confirm dialogs, dirty-state badge, live 2D/3D sync, EN + ID, Dark + Light themes.
 */
(function () {
  "use strict";

  const RUN_TYPES = [
    { value: "power", en: "Electric / Power Cable", id: "Kabel Listrik / Power", icon: "⚡", color: "#ef4444" },
    { value: "fiber", en: "Fiber Optic (FO) Cable", id: "Kabel Fiber Optik (FO)", icon: "💎", color: "#00e5ff" },
    { value: "ethernet", en: "Ethernet (LAN Cat6A)", id: "Kabel Ethernet (LAN Cat6A)", icon: "🌐", color: "#3b82f6" },
    { value: "tray", en: "Cable Tray / Ladder Frame", id: "Tray Kabel / Ladder Frame", icon: "🪜", color: "#94a3b8" },
  ];

  const PORT_CABLE_TYPES = [
    { value: "fiber", label: "Fiber", color: "#22c55e" },
    { value: "ethernet", label: "Ethernet", color: "#3b82f6" },
    { value: "dac", label: "DAC", color: "#a855f7" },
    { value: "power", label: "Power", color: "#ef4444" },
    { value: "console", label: "Console", color: "#f59e0b" },
  ];

  const ZONE_HEIGHTS = { below_floor: -0.22, wall: 1.25, ceiling: 2.88 };

  function zoneFromMountY(y) {
    const num = Number(y);
    if (Math.abs(num - -0.22) < 0.02) return "below_floor";
    if (Math.abs(num - 1.25) < 0.02) return "wall";
    if (Math.abs(num - 2.88) < 0.02) return "ceiling";
    return "custom";
  }

  function normTypeKey(raw) {
    return String(raw || "power").replace(/^pack:[^:]+:/, "").replace(/^cable_/, "");
  }

  function estimatePathLength(pts, mountY, fromEp, toEp) {
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      total += Math.max(0.2, Math.hypot(Number(pts[i + 1][0]) - Number(pts[i][0]), Number(pts[i + 1][1]) - Number(pts[i][1])));
    }
    if (fromEp?.u_position) total += Math.abs(Number(mountY) - (0.1 + Number(fromEp.u_position) * 0.04445));
    if (toEp?.u_position) total += Math.abs(Number(mountY) - (0.1 + Number(toEp.u_position) * 0.04445));
    return Math.round(total * 100) / 100;
  }

  function mount(dock, opts = {}) {
    const lang = (opts.lang || "en").startsWith("id") ? "id" : "en";
    const isId = lang === "id";
    const t = (en, id) => (isId ? id : en);
    const canWrite = Boolean(opts.canWrite);
    const UI = window.MonitsUI;
    const esc = UI.esc;

    const state = {
      subTab: "runs",            // runs | port_cables | layers
      view: "list",              // list | run_inspector | port_inspector
      inspectorTab: "general",   // general | routing | endpoints
      runs: [],
      portCables: [],
      racks: [],
      searchQuery: "",
      typeFilter: "",
      sortKey: "name",
      sortDir: "asc",
      page: 1,
      selectedIds: new Set(),
      editingRun: null,
      isNewRun: false,
      editingPortCable: null,
      isNewPortCable: false,
      draft: null,
      dirty: false,
      pickingWaypoints: false,
    };

    let pickCleanup = null;

    function stopWaypointPicker() {
      state.pickingWaypoints = false;
      if (pickCleanup) {
        pickCleanup();
        pickCleanup = null;
      }
      document.getElementById("msCablePickBanner")?.remove();
    }

    function startWaypointPicker(onPicked) {
      stopWaypointPicker();
      state.pickingWaypoints = true;

      const banner = document.createElement("div");
      banner.id = "msCablePickBanner";
      banner.style.cssText =
        "position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:2600;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:999px;background:var(--bg-surface);border:1px solid var(--accent-cyan);box-shadow:var(--card-shadow);color:var(--text-main);font-size:13px;font-weight:500;";
      banner.innerHTML = `
        <span>📍 ${t("Click on the 2D/3D floor plan to add cable turning points (Esc when done)", "Klik pada denah 2D/3D untuk menambahkan titik belok kabel (Esc selesai)")}</span>
        <button type="button" class="ms-btn ms-btn-sm" id="msStopCablePickBtn">${t("Done", "Selesai")}</button>
      `;
      document.body.appendChild(banner);
      banner.querySelector("#msStopCablePickBtn")?.addEventListener("click", () => {
        stopWaypointPicker();
        render();
      });

      const handleClick = (ev) => {
        if (ev.target.closest?.("#monitsTopbar, #monitsDock, #msCablePickBanner")) return;
        const panel = document.getElementById("monitPanel");
        if (!panel) return;
        const ed = panel.shadowRoot?.querySelector("fp3d-editor, nf-editor");
        const svg = ed?.shadowRoot?.querySelector("svg.fp3d-plan");
        if (svg) {
          const rect = svg.getBoundingClientRect();
          if (ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
            const vb = svg.viewBox?.baseVal;
            if (vb && vb.width > 0) {
              const mx = Math.round((vb.x + ((ev.clientX - rect.left) / rect.width) * vb.width) * 10) / 10;
              const mz = Math.round((vb.y + ((ev.clientY - rect.top) / rect.height) * vb.height) * 10) / 10;
              onPicked(mx, mz);
              return;
            }
          }
        }
        const stage = document.querySelector(".ms-stage");
        if (stage) {
          const r = stage.getBoundingClientRect();
          if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
            const b = window.monitsApi?.getBuilding?.();
            const fl = (b?.floors || []).find((f) => f.id === state.draft?.floor_id) || (b?.floors || [])[0];
            const pts = (fl?.rooms || []).flatMap((rm) => rm.points || rm.poly || []);
            const minX = pts.length ? Math.min(...pts.map((p) => p[0])) : 0;
            const maxX = pts.length ? Math.max(...pts.map((p) => p[0])) : 12;
            const minZ = pts.length ? Math.min(...pts.map((p) => p[1])) : 0;
            const maxZ = pts.length ? Math.max(...pts.map((p) => p[1])) : 8;
            const fx = (ev.clientX - r.left) / Math.max(1, r.width);
            const fz = (ev.clientY - r.top) / Math.max(1, r.height);
            const mx = Math.round((minX + fx * Math.max(1, maxX - minX)) * 10) / 10;
            const mz = Math.round((minZ + fz * Math.max(1, maxZ - minZ)) * 10) / 10;
            onPicked(mx, mz);
          }
        }
      };

      const onKey = (ev) => {
        if (ev.key === "Escape") {
          ev.stopPropagation();
          ev.preventDefault();
          stopWaypointPicker();
          render();
        }
      };
      window.addEventListener("click", handleClick, true);
      window.addEventListener("keydown", onKey, true);
      pickCleanup = () => {
        window.removeEventListener("click", handleClick, true);
        window.removeEventListener("keydown", onKey, true);
      };
      render();
    }

    function getFloors() {
      return window.monitsApi?.getBuilding?.()?.floors || [{ id: "ground", name: "Ground Floor" }];
    }

    function getAllDevicesFlat() {
      const out = [];
      for (const rk of state.racks) {
        for (const d of rk.devices || []) {
          out.push({ rackId: rk.id, rackName: rk.name, dev: d });
        }
      }
      return out;
    }

    async function loadData() {
      state.runs = window.monitsApi?.getCableRuns?.() || [];
      try {
        const [rRes, cRes] = await Promise.all([
          UI.apiFetch("/api/v1/racks").catch(() => ({ racks: [] })),
          UI.apiFetch("/api/v1/racks/cables").catch(() => ({ cables: [] })),
        ]);
        state.racks = rRes.racks || window.monitsApi?.getRacks?.() || [];
        state.portCables = cRes.cables || [];
      } catch (_) {}
      render();
    }

    // ── 3D Cable Run Inspector ──────────────────────────────────────────────

    function openRunInspector(run = null) {
      stopWaypointPicker();
      const floors = getFloors();
      state.view = "run_inspector";
      state.inspectorTab = "general";
      state.editingRun = run;
      state.isNewRun = !run;
      state.dirty = false;

      if (run) {
        const pts = Array.isArray(run.points) && run.points.length >= 2 ? run.points : [[2.2, 2.2], [9.0, 5.2]];
        const zone = zoneFromMountY(run.mount_y);
        state.draft = {
          id: run.id,
          name: run.name || "",
          cableType: normTypeKey(run.type),
          color: run.color || "#00e5ff",
          floor_id: run.floorId || floors[0]?.id || "ground",
          placementZone: zone,
          customMountY: Number(run.mount_y ?? -0.22),
          snapToTray: Boolean(run.snapped_tray),
          x1: pts[0][0],
          z1: pts[0][1],
          x2: pts[pts.length - 1][0],
          z2: pts[pts.length - 1][1],
          waypoints: pts.slice(1, -1).map((p) => [Number(p[0]), Number(p[1])]),
          from_rack_id: run.from_endpoint?.rack_id || "",
          from_device_id: run.from_endpoint?.device_id || "",
          from_port: run.from_endpoint?.port || "",
          to_rack_id: run.to_endpoint?.rack_id || "",
          to_device_id: run.to_endpoint?.device_id || "",
          to_port: run.to_endpoint?.port || "",
          createPortLink: false,
        };
      } else {
        state.draft = {
          id: "",
          name: "",
          cableType: "fiber",
          color: "#00e5ff",
          floor_id: floors[0]?.id || "ground",
          placementZone: "ceiling",
          customMountY: 2.88,
          snapToTray: true,
          x1: 2.2,
          z1: 2.2,
          x2: 9.0,
          z2: 5.2,
          waypoints: [],
          from_rack_id: "",
          from_device_id: "",
          from_port: "",
          to_rack_id: "",
          to_device_id: "",
          to_port: "",
          createPortLink: true,
        };
      }
      render();
    }

    function buildEndpointObj(which, d) {
      const rId = which === "from" ? d.from_rack_id : d.to_rack_id;
      if (!rId) return null;
      const rk = state.racks.find((r) => r.id === rId);
      const dId = which === "from" ? d.from_device_id : d.to_device_id;
      const dev = (rk?.devices || []).find((x) => x.id === dId);
      const port = (which === "from" ? d.from_port : d.to_port || "").trim();
      return {
        rack_id: rId,
        rack_name: rk?.name || rId,
        device_id: dId || null,
        device_name: dev?.name || "",
        u_position: dev?.u_position || null,
        port,
      };
    }

    function autoRouteOrthogonal() {
      const d = state.draft;
      if (!d) return;
      const x1 = Number(d.x1), z1 = Number(d.z1), x2 = Number(d.x2), z2 = Number(d.z2);
      if (Math.abs(x2 - x1) < 0.1 || Math.abs(z2 - z1) < 0.1) {
        d.waypoints = [];
      } else {
        const midX = Math.round(((x1 + x2) / 2) * 10) / 10;
        d.waypoints = [[midX, z1], [midX, z2]];
      }
      state.dirty = true;
      UI.toast(t("Generated 90° orthogonal cable route", "Rute kabel 90° ortogonal dibuat"), { type: "ok" });
      render();
    }

    function autoRouteViaNearestTray() {
      const d = state.draft;
      if (!d) return;
      const b = window.monitsApi?.getBuilding?.();
      const fl = (b?.floors || []).find((f) => f.id === d.floor_id) || (b?.floors || [])[0];
      const trays = (fl?.furniture || []).filter((f) => String(f.type || "").includes("cable_tray"));
      if (!trays.length) {
        UI.toast(t("No cable trays placed on this floor yet — using orthogonal L-route.", "Belum ada tray kabel di lantai ini — menggunakan rute L."), { type: "warn" });
        autoRouteOrthogonal();
        return;
      }
      const x1 = Number(d.x1), z1 = Number(d.z1), x2 = Number(d.x2), z2 = Number(d.z2);
      const projectToTray = (px, pz) => {
        let best = null, bestDist = Infinity;
        for (const tr of trays) {
          const rad = (Number(tr.rotation || 0) * Math.PI) / 180;
          const halfW = Number(tr.w || 1) / 2;
          const ax = Number(tr.x) - Math.cos(rad) * halfW, az = Number(tr.z) - Math.sin(rad) * halfW;
          const bx = Number(tr.x) + Math.cos(rad) * halfW, bz = Number(tr.z) + Math.sin(rad) * halfW;
          const vx = bx - ax, vz = bz - az, len2 = vx * vx + vz * vz || 1;
          const u = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2));
          const qx = ax + u * vx, qz = az + u * vz;
          const dist = Math.hypot(px - qx, pz - qz);
          if (dist < bestDist) {
            bestDist = dist;
            best = { pt: [Math.round(qx * 10) / 10, Math.round(qz * 10) / 10], y: tr.mount_y };
          }
        }
        return best;
      };
      const entry = projectToTray(x1, z1);
      const exit = projectToTray(x2, z2);
      if (entry && exit) {
        d.waypoints = [entry.pt, exit.pt];
        if (Number.isFinite(Number(entry.y))) {
          d.placementZone = zoneFromMountY(entry.y);
          d.customMountY = Number(entry.y);
        }
        d.snapToTray = true;
        state.dirty = true;
        UI.toast(t("Routed cable through overhead/subfloor cable tray", "Kabel dirutekan melalui tray kabel"), { type: "ok" });
        render();
      }
    }

    async function saveRunDraft() {
      const d = state.draft;
      if (!d || !window.monitsApi) return;
      const pts = [[Number(d.x1), Number(d.z1)], ...(d.waypoints || []).map((p) => [Number(p[0]), Number(p[1])]), [Number(d.x2), Number(d.z2)]];
      const mountY = d.placementZone === "custom" ? Number(d.customMountY) : (ZONE_HEIGHTS[d.placementZone] ?? -0.22);
      const fromEp = buildEndpointObj("from", d);
      const toEp = buildEndpointObj("to", d);

      try {
        if (state.isNewRun) {
          const added = await window.monitsApi.addCableRunToPlan({
            cableType: d.cableType,
            placementZone: d.placementZone,
            customMountY: mountY,
            floorId: d.floor_id,
            name: d.name.trim(),
            color: d.color,
            snapToTray: d.snapToTray,
            fromEndpoint: fromEp,
            toEndpoint: toEp,
            x1: d.x1,
            z1: d.z1,
            x2: d.x2,
            z2: d.z2,
            points: pts,
          });
          if (added && d.createPortLink && fromEp?.device_id && toEp?.device_id) {
            await UI.apiFetch("/api/v1/racks/cables", {
              method: "POST",
              body: {
                label: added.name,
                cable_type: d.cableType === "tray" ? "fiber" : d.cableType,
                color: d.color,
                status: "connected",
                length_m: added.length,
                a_device_id: fromEp.device_id,
                a_port: fromEp.port || "Uplink",
                a_port_side: "front",
                b_device_id: toEp.device_id,
                b_port: toEp.port || "Uplink",
                b_port_side: "front",
                building_cable_group_id: added.id,
              },
            }).catch(() => {});
          }
          UI.toast(
            t(`Added "${added.name}" (${added.length}m · Y=${added.mount_y}m)`, `Ditambahkan "${added.name}" (${added.length}m · Y=${added.mount_y}m)`),
            { type: "ok" }
          );
        } else {
          await window.monitsApi.updateCableRun(d.id, {
            name: d.name.trim(),
            mountY,
            color: d.color,
            cableType: d.cableType,
            floorId: d.floor_id,
            points: pts,
            snapToTray: d.snapToTray,
            fromEndpoint: fromEp,
            toEndpoint: toEp,
          });
          UI.toast(t(`Saved cable run "${d.name.trim()}"`, `Jalur kabel "${d.name.trim()}" disimpan`), { type: "ok" });
        }
        stopWaypointPicker();
        state.dirty = false;
        state.view = "list";
        await loadData();
      } catch (err) {
        UI.toast(err.message || "Failed to save cable run", { type: "error" });
      }
    }

    async function deleteRunWithUndo(run) {
      const ok = await UI.confirm({
        title: t("Delete 3D Cable Run", "Hapus Jalur Kabel 3D"),
        message: t(`Delete cable run "${run.name}" from the 2D/3D floor plan?`, `Hapus jalur kabel "${run.name}" dari denah 2D/3D?`),
        confirmLabel: t("Delete", "Hapus"),
        danger: true,
      });
      if (!ok) return;
      const snap = { ...run };
      await window.monitsApi?.deleteCableRun(run.id);
      state.view = "list";
      await loadData();
      UI.toast(t(`Deleted "${snap.name}"`, `"${snap.name}" dihapus`), {
        type: "ok",
        undoLabel: t("Undo", "Urungkan"),
        onUndo: async () => {
          const pts = Array.isArray(snap.points) && snap.points.length >= 2 ? snap.points : [[2.2, 2.2], [9.0, 5.2]];
          await window.monitsApi?.addCableRunToPlan({
            cableType: normTypeKey(snap.type),
            placementZone: "custom",
            customMountY: snap.mount_y ?? 0,
            floorId: snap.floorId || "ground",
            name: snap.name,
            color: snap.color || "#00e5ff",
            snapToTray: false,
            fromEndpoint: snap.from_endpoint,
            toEndpoint: snap.to_endpoint,
            points: pts,
          });
          UI.toast(t(`Restored "${snap.name}"`, `"${snap.name}" dipulihkan`), { type: "ok" });
          await loadData();
        },
      });
    }

    function renderRunInspector() {
      const d = state.draft;
      const floors = getFloors();
      const fromRack = state.racks.find((r) => r.id === d.from_rack_id);
      const toRack = state.racks.find((r) => r.id === d.to_rack_id);
      const curMountY = d.placementZone === "custom" ? Number(d.customMountY) : (ZONE_HEIGHTS[d.placementZone] ?? -0.22);
      const pts = [[Number(d.x1), Number(d.z1)], ...(d.waypoints || []), [Number(d.x2), Number(d.z2)]];
      const estLen = estimatePathLength(pts, curMountY, buildEndpointObj("from", d), buildEndpointObj("to", d));

      const tabs = [
        { id: "general", label: t("General", "Umum") },
        { id: "routing", label: `${t("Routing", "Rute")} (${(d.waypoints || []).length})` },
        { id: "endpoints", label: t("Rack Endpoints", "Endpoint Rak") },
      ];

      let bodyHtml = "";
      if (state.inspectorTab === "general") {
        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="ms-field">
              <label class="ms-field-label">${t("Cable Label", "Nama / Label Jalur")}</label>
              <input id="msCableLabelInput" class="ms-input" data-cf="name" value="${esc(d.name)}" placeholder="e.g. OM4 Spine Trunk A-B" ${!canWrite ? "disabled" : ""}>
            </div>
            <div style="display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;">
              <div class="ms-field">
                <label class="ms-field-label">${t("Cable Type", "Jenis Kabel")}</label>
                <select id="msCableTypeSelect" class="ms-select" data-cf="cableType" ${!canWrite ? "disabled" : ""}>
                  ${RUN_TYPES.map((rt) => `<option value="${rt.value}" ${d.cableType === rt.value ? "selected" : ""}>${rt.icon} ${esc(isId ? rt.id : rt.en)}</option>`).join("")}
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("Color", "Warna")}</label>
                <input id="msCableColorInput" type="color" class="ms-input" data-cf="color" value="${esc(d.color)}" style="width:48px;height:36px;padding:3px;" ${!canWrite ? "disabled" : ""}>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label">${t("Floor", "Lantai")}</label>
                <select id="msCableFloorSelect" class="ms-select" data-cf="floor_id" ${!canWrite ? "disabled" : ""}>
                  ${floors.map((f) => `<option value="${esc(f.id)}" ${d.floor_id === f.id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("Placement Zone", "Zona Elevasi")}</label>
                <select id="msCableZoneSelect" class="ms-select" data-cf="placementZone" ${!canWrite ? "disabled" : ""}>
                  <option value="below_floor" ${d.placementZone === "below_floor" ? "selected" : ""}>${t("Below Floor (-0.22 m)", "Bawah Lantai (-0.22 m)")}</option>
                  <option value="wall" ${d.placementZone === "wall" ? "selected" : ""}>${t("Wall Conduit (+1.25 m)", "Di Dinding (+1.25 m)")}</option>
                  <option value="ceiling" ${d.placementZone === "ceiling" ? "selected" : ""}>${t("Overhead Tray (+2.88 m)", "Plafon / Tray (+2.88 m)")}</option>
                  <option value="custom" ${d.placementZone === "custom" ? "selected" : ""}>${t("Custom Height (m)", "Tinggi Kustom (m)")}</option>
                </select>
              </div>
            </div>
            ${
              d.placementZone === "custom"
                ? `<div class="ms-field"><label class="ms-field-label">${t("Custom Elevation Y (m)", "Elevasi Y Kustom (m)")}</label><input id="msCableCustomY" type="number" step="0.05" class="ms-input" data-cf="customMountY" value="${esc(d.customMountY)}" ${!canWrite ? "disabled" : ""}></div>`
                : ""
            }
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
              <input id="msCableSnapTray" type="checkbox" data-cfb="snapToTray" ${d.snapToTray ? "checked" : ""} ${!canWrite ? "disabled" : ""}>
              <span>🪜 ${t("Snap route points to nearest Cable Tray / Ladder Frame", "Snap titik rute ke Tray Kabel terdekat")}</span>
            </label>
            <div style="padding:10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);display:flex;justify-content:space-between;align-items:center;font-size:12.5px;">
              <span style="color:var(--text-muted);">${t("Estimated 3D Length", "Estimasi Panjang 3D")}</span>
              <strong class="ms-code" style="color:var(--accent-cyan);">${estLen} m · Y=${curMountY}m</strong>
            </div>
          </div>
        `;
      } else if (state.inspectorTab === "routing") {
        const wps = d.waypoints || [];
        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label">${t("Start (X1, Z1 m)", "Awal (X1, Z1 m)")}</label>
                <div style="display:flex;gap:6px;">
                  <input id="msCableX1" type="number" step="0.1" class="ms-input" data-cf="x1" value="${esc(d.x1)}" ${!canWrite ? "disabled" : ""}>
                  <input id="msCableZ1" type="number" step="0.1" class="ms-input" data-cf="z1" value="${esc(d.z1)}" ${!canWrite ? "disabled" : ""}>
                </div>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("End (X2, Z2 m)", "Akhir (X2, Z2 m)")}</label>
                <div style="display:flex;gap:6px;">
                  <input id="msCableX2" type="number" step="0.1" class="ms-input" data-cf="x2" value="${esc(d.x2)}" ${!canWrite ? "disabled" : ""}>
                  <input id="msCableZ2" type="number" step="0.1" class="ms-input" data-cf="z2" value="${esc(d.z2)}" ${!canWrite ? "disabled" : ""}>
                </div>
              </div>
            </div>

            ${
              canWrite
                ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="ms-btn ms-btn-sm ${state.pickingWaypoints ? "ms-btn-primary" : ""}" id="msPickWaypointsBtn">📍 ${state.pickingWaypoints ? t("Picking...", "Memilih...") : t("Pick on Plan", "Pilih di Denah")}</button>
                <button type="button" class="ms-btn ms-btn-sm" id="msAutoRouteOrthoBtn" title="Generate 90-degree corridor turns">📐 ${t("Auto-Route 90°", "Rute 90°")}</button>
                <button type="button" class="ms-btn ms-btn-sm" id="msAutoRouteTrayBtn" title="Route along nearest placed cable tray">🪜 ${t("Via Tray", "Lewat Tray")}</button>
                <button type="button" class="ms-btn ms-btn-sm" id="msAddWpBtn">+ ${t("Turn", "Belok")}</button>
                ${wps.length ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="msClearWpBtn">${t("Clear", "Bersihkan")}</button>` : ""}
              </div>
            `
                : ""
            }

            <div style="display:flex;flex-direction:column;gap:6px;">
              ${
                wps.length
                  ? wps
                      .map(
                        (pt, i) => `
                    <div style="display:flex;align-items:center;gap:6px;padding:6px 8px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);">
                      <span class="ms-badge ms-badge-cyan">P${i + 1}</span>
                      <input type="number" step="0.1" class="ms-input" data-wp-idx="${i}" data-wp-axis="0" value="${pt[0]}" style="min-height:30px;padding:4px 6px;" ${!canWrite ? "disabled" : ""}>
                      <input type="number" step="0.1" class="ms-input" data-wp-idx="${i}" data-wp-axis="1" value="${pt[1]}" style="min-height:30px;padding:4px 6px;" ${!canWrite ? "disabled" : ""}>
                      ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-del-wp="${i}" title="Remove waypoint">✕</button>` : ""}
                    </div>`
                      )
                      .join("")
                  : `<div class="ms-empty" style="padding:14px;">${t("Straight direct run from Start to End. Use Auto-Route or Pick on Plan to add turning waypoints.", "Jalur lurus dari Awal ke Akhir. Gunakan Rute 90° atau Pilih di Denah untuk titik belok.")}</div>`
              }
            </div>
            <div style="font-size:12px;color:var(--text-muted);display:flex;justify-content:space-between;">
              <span>${pts.length - 1} ${t("segment(s)", "segmen")}</span>
              <span class="ms-code">${estLen} m</span>
            </div>
          </div>
        `;
      } else {
        const rackOpts = (selId) =>
          `<option value="">— ${t("Manual coordinates", "Koordinat manual")} —</option>` +
          state.racks.map((r) => `<option value="${esc(r.id)}" ${selId === r.id ? "selected" : ""}>🗄️ ${esc(r.name)} (${r.u_height}U)</option>`).join("");
        const devOpts = (rk, selId) =>
          `<option value="">— ${t("Any / None", "Bebas / Tidak ada")} —</option>` +
          (rk?.devices || []).map((dev) => `<option value="${esc(dev.id)}" ${selId === dev.id ? "selected" : ""}>${esc(dev.name)} (U${dev.u_position})</option>`).join("");

        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="padding:10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);display:flex;flex-direction:column;gap:8px;">
              <strong style="font-size:12.5px;color:var(--accent-cyan);">A · ${t("Origin Rack / Device", "Rak / Perangkat Asal")}</strong>
              <div class="ms-field"><label class="ms-field-label">${t("From Rack", "Dari Rak")}</label><select class="ms-select" data-cf="from_rack_id" ${!canWrite ? "disabled" : ""}>${rackOpts(d.from_rack_id)}</select></div>
              <div style="display:grid;grid-template-columns:1fr 90px;gap:8px;">
                <div class="ms-field"><label class="ms-field-label">${t("Device", "Perangkat")}</label><select class="ms-select" data-cf="from_device_id" ${!canWrite ? "disabled" : ""}>${devOpts(fromRack, d.from_device_id)}</select></div>
                <div class="ms-field"><label class="ms-field-label">Port</label><input class="ms-input" data-cf="from_port" value="${esc(d.from_port)}" placeholder="ge-0/0/0" ${!canWrite ? "disabled" : ""}></div>
              </div>
            </div>
            <div style="padding:10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);display:flex;flex-direction:column;gap:8px;">
              <strong style="font-size:12.5px;color:var(--accent-cyan);">B · ${t("Destination Rack / Device", "Rak / Perangkat Tujuan")}</strong>
              <div class="ms-field"><label class="ms-field-label">${t("To Rack", "Ke Rak")}</label><select class="ms-select" data-cf="to_rack_id" ${!canWrite ? "disabled" : ""}>${rackOpts(d.to_rack_id)}</select></div>
              <div style="display:grid;grid-template-columns:1fr 90px;gap:8px;">
                <div class="ms-field"><label class="ms-field-label">${t("Device", "Perangkat")}</label><select class="ms-select" data-cf="to_device_id" ${!canWrite ? "disabled" : ""}>${devOpts(toRack, d.to_device_id)}</select></div>
                <div class="ms-field"><label class="ms-field-label">Port</label><input class="ms-input" data-cf="to_port" value="${esc(d.to_port)}" placeholder="Port 1" ${!canWrite ? "disabled" : ""}></div>
              </div>
            </div>
            ${
              state.isNewRun && d.from_device_id && d.to_device_id
                ? `<label style="display:inline-flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;">
                    <input type="checkbox" data-cfb="createPortLink" ${d.createPortLink ? "checked" : ""}>
                    <span>🔗 ${t("Also create traceable Port-to-Port link (NetBox SVG Trace)", "Sekaligus buat tautan Port-ke-Port (Jejak SVG)")}</span>
                  </label>`
                : ""
            }
          </div>
        `;
      }

      dock.open({
        id: "cables_module",
        title: state.isNewRun ? t("New 3D Cable Run", "Jalur Kabel 3D Baru") : d.name || t("Edit Cable Run", "Ubah Jalur Kabel"),
        icon: "🔌",
        tabsHtml: tabs.map((tb) => `<button type="button" class="ms-tab ${state.inspectorTab === tb.id ? "active" : ""}" data-citab="${tb.id}">${esc(tb.label)}</button>`).join(""),
        contentHtml: `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <button type="button" class="ms-btn ms-btn-sm" id="msBackToCablesBtn">← ${t("Back to Table", "Kembali ke Tabel")}</button>
            ${state.dirty ? `<span class="ms-badge ms-badge-amber">${t("Unsaved changes", "Belum disimpan")}</span>` : ""}
          </div>
          ${bodyHtml}
        `,
        footerHtml: `
          ${!state.isNewRun && canWrite ? `<button type="button" class="ms-btn ms-btn-danger" id="msCableDelBtn" style="margin-right:auto;">🗑️ ${t("Delete", "Hapus")}</button>` : ""}
          <button type="button" class="ms-btn" id="msCableCancelBtn">${t("Cancel", "Batal")}</button>
          ${canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="msCableSaveBtn">💾 ${state.isNewRun ? t("Create & Route", "Buat & Rutekan") : t("Save", "Simpan")}</button>` : ""}
        `,
        onClose: () => stopWaypointPicker(),
      });

      dock.tabsEl.querySelectorAll("[data-citab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.inspectorTab = btn.dataset.citab;
          render();
        });
      });
      dock.bodyEl.querySelector("#msBackToCablesBtn")?.addEventListener("click", () => {
        stopWaypointPicker();
        state.view = "list";
        render();
      });
      dock.bodyEl.querySelector("#msPickWaypointsBtn")?.addEventListener("click", () => {
        if (state.pickingWaypoints) {
          stopWaypointPicker();
          render();
        } else {
          startWaypointPicker((x, z) => {
            state.draft.waypoints = [...(state.draft.waypoints || []), [x, z]];
            state.dirty = true;
            UI.toast(`Added waypoint (${x}m, ${z}m)`, { type: "ok" });
            render();
          });
        }
      });
      dock.bodyEl.querySelector("#msAutoRouteOrthoBtn")?.addEventListener("click", autoRouteOrthogonal);
      dock.bodyEl.querySelector("#msAutoRouteTrayBtn")?.addEventListener("click", autoRouteViaNearestTray);
      dock.bodyEl.querySelector("#msAddWpBtn")?.addEventListener("click", () => {
        const wps = state.draft.waypoints || [];
        const prev = wps.length ? wps[wps.length - 1] : [Number(state.draft.x1), Number(state.draft.z1)];
        wps.push([Math.round((prev[0] + 1.0) * 10) / 10, prev[1]]);
        state.draft.waypoints = wps;
        state.dirty = true;
        render();
      });
      dock.bodyEl.querySelector("#msClearWpBtn")?.addEventListener("click", () => {
        state.draft.waypoints = [];
        state.dirty = true;
        render();
      });
      dock.bodyEl.querySelectorAll("[data-wp-idx]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const i = Number(inp.dataset.wpIdx);
          const ax = Number(inp.dataset.wpAxis);
          if (state.draft.waypoints[i]) {
            state.draft.waypoints[i][ax] = Number(inp.value);
            state.dirty = true;
          }
        });
      });
      dock.bodyEl.querySelectorAll("[data-del-wp]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.draft.waypoints.splice(Number(btn.dataset.delWp), 1);
          state.dirty = true;
          render();
        });
      });

      dock.bodyEl.querySelectorAll("[data-cf]").forEach((inp) => {
        const sync = () => {
          const k = inp.dataset.cf;
          state.draft[k] = inp.value;
          state.dirty = true;
          if (k === "cableType" && state.isNewRun) {
            const meta = RUN_TYPES.find((r) => r.value === inp.value);
            if (meta) state.draft.color = meta.color;
            render();
          } else if (k === "placementZone") {
            if (ZONE_HEIGHTS[inp.value] !== undefined) state.draft.customMountY = ZONE_HEIGHTS[inp.value];
            render();
          } else if (k === "from_rack_id" || k === "to_rack_id") {
            const rk = state.racks.find((r) => r.id === inp.value);
            if (rk) {
              if (k === "from_rack_id") {
                state.draft.x1 = Number(rk.pos_x || 2.0).toFixed(1);
                state.draft.z1 = Number(rk.pos_z || 2.0).toFixed(1);
                state.draft.from_device_id = "";
              } else {
                state.draft.x2 = Number(rk.pos_x || 2.0).toFixed(1);
                state.draft.z2 = Number(rk.pos_z || 2.0).toFixed(1);
                state.draft.to_device_id = "";
              }
            }
            render();
          } else if (k === "from_device_id" || k === "to_device_id") {
            render();
          }
        };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      dock.bodyEl.querySelectorAll("[data-cfb]").forEach((cb) => {
        cb.addEventListener("change", () => {
          state.draft[cb.dataset.cfb] = cb.checked;
          state.dirty = true;
        });
      });

      dock.footEl.querySelector("#msCableCancelBtn")?.addEventListener("click", () => {
        stopWaypointPicker();
        state.view = "list";
        render();
      });
      dock.footEl.querySelector("#msCableSaveBtn")?.addEventListener("click", saveRunDraft);
      dock.footEl.querySelector("#msCableDelBtn")?.addEventListener("click", () => {
        if (state.editingRun) deleteRunWithUndo(state.editingRun);
      });
    }

    // ── Port-to-Port Structured Cable Inspector ─────────────────────────────

    function openPortCableInspector(cable = null) {
      stopWaypointPicker();
      const allDevs = getAllDevicesFlat();
      state.view = "port_inspector";
      state.editingPortCable = cable;
      state.isNewPortCable = !cable;
      state.dirty = false;
      state.draft = cable
        ? { ...cable }
        : {
            id: "",
            label: "",
            cable_type: "fiber",
            status: "connected",
            color: "#22c55e",
            length_m: "",
            a_device_id: allDevs[0]?.dev?.id || "",
            a_port: "ge-0/0/0",
            a_port_side: "front",
            b_device_id: allDevs[1]?.dev?.id || allDevs[0]?.dev?.id || "",
            b_port: "Port 1",
            b_port_side: "front",
            notes: "",
          };
      render();
    }

    function renderPortCableInspector() {
      const d = state.draft;
      const allDevs = getAllDevicesFlat();
      const devOpts = (selId) =>
        allDevs.map((x) => `<option value="${esc(x.dev.id)}" ${selId === x.dev.id ? "selected" : ""}>${esc(x.rackName)} · U${x.dev.u_position} — ${esc(x.dev.name)}</option>`).join("");

      dock.open({
        id: "cables_module",
        title: state.isNewPortCable ? t("Connect Rack Ports", "Hubungkan Port Rak") : d.label || "Port Cable",
        icon: "🔗",
        contentHtml: `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <button type="button" class="ms-btn ms-btn-sm" id="msBackToPortCables">← ${t("Back to Table", "Kembali ke Tabel")}</button>
            ${!state.isNewPortCable && d.a_device_id ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="msPortTraceBtn">🔍 ${t("SVG Trace", "Jejak SVG")}</button>` : ""}
          </div>
          ${
            allDevs.length < 1
              ? `<div class="ms-empty">${t("Mount at least one device in Racks before creating port-to-port links.", "Pasang minimal satu perangkat di Rak terlebih dahulu.")}</div>`
              : `
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div style="display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;">
                <div class="ms-field"><label class="ms-field-label">${t("Cable Label", "Label Kabel")}</label><input id="msPcLabel" class="ms-input" data-pf="label" value="${esc(d.label)}" placeholder="Cable #224" ${!canWrite ? "disabled" : ""}></div>
                <div class="ms-field"><label class="ms-field-label">${t("Color", "Warna")}</label><input type="color" class="ms-input" data-pf="color" value="${esc(d.color || "#22c55e")}" style="width:46px;height:36px;padding:3px;" ${!canWrite ? "disabled" : ""}></div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field"><label class="ms-field-label">${t("Type", "Tipe")}</label>
                  <select class="ms-select" data-pf="cable_type" ${!canWrite ? "disabled" : ""}>
                    ${PORT_CABLE_TYPES.map((ct) => `<option value="${ct.value}" ${d.cable_type === ct.value ? "selected" : ""}>${ct.label}</option>`).join("")}
                  </select>
                </div>
                <div class="ms-field"><label class="ms-field-label">${t("Status", "Status")}</label>
                  <select class="ms-select" data-pf="status" ${!canWrite ? "disabled" : ""}>
                    ${["connected", "planned", "decommissioned"].map((st) => `<option value="${st}" ${d.status === st ? "selected" : ""}>${st}</option>`).join("")}
                  </select>
                </div>
              </div>
              <div class="ms-field"><label class="ms-field-label">${t("Origin Device (A)", "Perangkat Asal (A)")}</label><select class="ms-select" data-pf="a_device_id" ${!state.isNewPortCable || !canWrite ? "disabled" : ""}>${devOpts(d.a_device_id)}</select></div>
              <div style="display:grid;grid-template-columns:1fr 100px;gap:8px;">
                <div class="ms-field"><label class="ms-field-label">Port A</label><input class="ms-input" data-pf="a_port" value="${esc(d.a_port)}" ${!canWrite ? "disabled" : ""}></div>
                <div class="ms-field"><label class="ms-field-label">Side</label><select class="ms-select" data-pf="a_port_side" ${!canWrite ? "disabled" : ""}><option value="front" ${d.a_port_side === "front" ? "selected" : ""}>Front</option><option value="rear" ${d.a_port_side === "rear" ? "selected" : ""}>Rear</option></select></div>
              </div>
              <div class="ms-field"><label class="ms-field-label">${t("Target Device (B)", "Perangkat Tujuan (B)")}</label><select class="ms-select" data-pf="b_device_id" ${!state.isNewPortCable || !canWrite ? "disabled" : ""}>${devOpts(d.b_device_id)}</select></div>
              <div style="display:grid;grid-template-columns:1fr 100px;gap:8px;">
                <div class="ms-field"><label class="ms-field-label">Port B</label><input class="ms-input" data-pf="b_port" value="${esc(d.b_port)}" ${!canWrite ? "disabled" : ""}></div>
                <div class="ms-field"><label class="ms-field-label">Side</label><select class="ms-select" data-pf="b_port_side" ${!canWrite ? "disabled" : ""}><option value="front" ${d.b_port_side === "front" ? "selected" : ""}>Front</option><option value="rear" ${d.b_port_side === "rear" ? "selected" : ""}>Rear</option></select></div>
              </div>
              <div class="ms-field"><label class="ms-field-label">${t("Length (m, optional auto-calc)", "Panjang (m, otomatis jika kosong)")}</label><input type="number" step="0.1" min="0" class="ms-input" data-pf="length_m" value="${d.length_m ?? ""}" ${!canWrite ? "disabled" : ""}></div>
            </div>
          `
          }
        `,
        footerHtml: `
          ${!state.isNewPortCable && canWrite && !d.from_3d_plan ? `<button type="button" class="ms-btn ms-btn-danger" id="msPcDelBtn" style="margin-right:auto;">🗑️ ${t("Delete", "Hapus")}</button>` : ""}
          <button type="button" class="ms-btn" id="msPcCancelBtn">${t("Cancel", "Batal")}</button>
          ${canWrite && allDevs.length >= 1 && !d.from_3d_plan ? `<button type="button" class="ms-btn ms-btn-primary" id="msPcSaveBtn">💾 ${state.isNewPortCable ? t("Connect", "Hubungkan") : t("Save", "Simpan")}</button>` : ""}
        `,
      });

      dock.bodyEl.querySelector("#msBackToPortCables")?.addEventListener("click", () => { state.view = "list"; render(); });
      dock.bodyEl.querySelector("#msPortTraceBtn")?.addEventListener("click", () => {
        window.RackCableTraceUI?.open(d.a_device_id, d.a_port || null, { lang });
      });
      dock.bodyEl.querySelectorAll("[data-pf]").forEach((inp) => {
        const sync = () => { state.draft[inp.dataset.pf] = inp.value; state.dirty = true; };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      dock.footEl.querySelector("#msPcCancelBtn")?.addEventListener("click", () => { state.view = "list"; render(); });
      dock.footEl.querySelector("#msPcSaveBtn")?.addEventListener("click", async () => {
        try {
          const payload = {
            label: (d.label || "").trim(),
            cable_type: d.cable_type,
            status: d.status,
            color: d.color,
            length_m: d.length_m !== "" && d.length_m !== null ? Number(d.length_m) : null,
            a_port: (d.a_port || "eth0").trim(),
            a_port_side: d.a_port_side || "front",
            b_port: (d.b_port || "Port 1").trim(),
            b_port_side: d.b_port_side || "front",
          };
          if (state.isNewPortCable) {
            payload.a_device_id = d.a_device_id;
            payload.b_device_id = d.b_device_id;
            await UI.apiFetch("/api/v1/racks/cables", { method: "POST", body: payload });
            UI.toast(t("Port cable connected", "Kabel port terhubung"), { type: "ok" });
          } else {
            await UI.apiFetch(`/api/v1/racks/cables/${encodeURIComponent(d.id)}`, { method: "PATCH", body: payload });
            UI.toast(t("Port cable updated", "Kabel port diperbarui"), { type: "ok" });
          }
          state.view = "list";
          await loadData();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
      dock.footEl.querySelector("#msPcDelBtn")?.addEventListener("click", async () => {
        const ok = await UI.confirm({ title: t("Disconnect Cable", "Putuskan Kabel"), message: t(`Delete cable "${d.label}"?`, `Hapus kabel "${d.label}"?`), confirmLabel: t("Delete", "Hapus"), danger: true });
        if (!ok) return;
        try {
          await UI.apiFetch(`/api/v1/racks/cables/${encodeURIComponent(d.id)}`, { method: "DELETE" });
          UI.toast(t(`Deleted "${d.label}"`, `"${d.label}" dihapus`), { type: "ok" });
          state.view = "list";
          await loadData();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
    }

    // ── List / Layers Render ────────────────────────────────────────────────

    function renderList() {
      dock.open({
        id: "cables_module",
        title: t("3D Cables & Routing", "Kabel 3D & Rute"),
        icon: "🔌",
        tabsHtml: `
          <button type="button" class="ms-tab ${state.subTab === "runs" ? "active" : ""}" data-cbtab="runs">🔌 ${t("3D Runs", "Jalur 3D")} (${state.runs.length})</button>
          <button type="button" class="ms-tab ${state.subTab === "port_cables" ? "active" : ""}" data-cbtab="port_cables">🔗 ${t("Port Cables", "Kabel Port")} (${state.portCables.length})</button>
          <button type="button" class="ms-tab ${state.subTab === "layers" ? "active" : ""}" data-cbtab="layers">👁️ ${t("Layers", "Layer")}</button>
        `,
        contentHtml: `<div id="msCablesHost"></div>`,
        footerHtml: "",
        onClose: () => stopWaypointPicker(),
      });

      dock.tabsEl.querySelectorAll("[data-cbtab]").forEach((b) => {
        b.addEventListener("click", () => {
          state.subTab = b.dataset.cbtab;
          state.selectedIds.clear();
          state.searchQuery = "";
          state.typeFilter = "";
          state.page = 1;
          render();
        });
      });

      const host = dock.bodyEl.querySelector("#msCablesHost");

      if (state.subTab === "layers") {
        const states = window.monitsApi?.getStates?.() || {};
        const layers = [
          { id: "input_boolean.layer_cable_power", key: "power", label: t("⚡ Electric / Power Cables", "⚡ Kabel Listrik / Power") },
          { id: "input_boolean.layer_cable_fiber", key: "fiber", label: t("💎 Fiber Optic (FO) Cables", "💎 Kabel Fiber Optik (FO)") },
          { id: "input_boolean.layer_cable_ethernet", key: "ethernet", label: t("🌐 Ethernet / LAN Cables", "🌐 Kabel Ethernet / LAN") },
          { id: "input_boolean.layer_cable_tray", key: "tray", label: t("🪜 Cable Trays & Ladder Frames", "🪜 Tray Kabel & Ladder Frame") },
        ];
        host.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 4px 0;">${t("Toggle visibility of 3D cable routing layers in real time.", "Atur visibilitas layer jalur kabel 3D secara langsung.")}</p>
            ${layers
              .map((l) => {
                const isOn = (states[l.id]?.state ?? "on") === "on";
                const count = state.runs.filter((r) => normTypeKey(r.type) === l.key).length;
                return `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);">
                  <div>
                    <div style="font-weight:600;font-size:13px;">${esc(l.label)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">${count} ${t("run(s) on plan", "jalur di denah")}</div>
                  </div>
                  <button type="button" class="ms-btn ms-btn-sm ${isOn ? "ms-btn-primary" : ""}" data-toggle-layer="${esc(l.id)}">
                    ${isOn ? t("Visible", "Tampil") : t("Hidden", "Sembunyi")}
                  </button>
                </div>`;
              })
              .join("")}
          </div>
        `;
        host.querySelectorAll("[data-toggle-layer]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            await window.monitsApi?.toggleLayer?.(btn.dataset.toggleLayer);
            render();
          });
        });
        return;
      }

      if (state.subTab === "runs") {
        const filtered = state.runs.filter((r) => !state.typeFilter || normTypeKey(r.type) === state.typeFilter);
        const bulkHtml =
          canWrite && state.selectedIds.size > 0
            ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="msRunsBulkDel">🗑️ ${t("Delete", "Hapus")} (${state.selectedIds.size})</button>`
            : "";

        UI.renderDataTable(host, {
          rows: filtered,
          rowKey: (r) => r.id,
          selectable: canWrite,
          selectedIds: state.selectedIds,
          searchQuery: state.searchQuery,
          sortKey: state.sortKey,
          sortDir: state.sortDir,
          page: state.page,
          pageSize: 15,
          searchPlaceholder: t("Search cable runs or endpoints...", "Cari jalur kabel atau endpoint..."),
          toolbarExtraHtml: `
            ${bulkHtml}
            <select class="ms-select" id="msRunTypeFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12px;">
              <option value="">Type: All</option>
              ${RUN_TYPES.map((rt) => `<option value="${rt.value}" ${state.typeFilter === rt.value ? "selected" : ""}>${rt.value}</option>`).join("")}
            </select>
            ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="msNewCableRunBtn">+ ${t("New Cable Run", "Jalur Baru")}</button>` : ""}
          `,
          columns: [
            {
              key: "name",
              label: t("Cable Run", "Jalur Kabel"),
              sortable: true,
              searchValue: (r) => `${r.name} ${r.type} ${r.from_endpoint?.rack_name || ""} ${r.to_endpoint?.rack_name || ""}`,
              render: (r) => {
                const ep =
                  r.from_endpoint || r.to_endpoint
                    ? `<div style="font-size:11px;color:var(--accent-cyan);">🔗 ${esc(r.from_endpoint?.rack_name || "Manual")} → ${esc(r.to_endpoint?.rack_name || "Manual")}</div>`
                    : "";
                return `
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:10px;height:10px;border-radius:50%;background:${esc(r.color || "#00e5ff")};flex-shrink:0;"></span>
                    <div>
                      <strong>${esc(r.name)}</strong>
                      <div style="font-size:11px;color:var(--text-muted);">${esc(normTypeKey(r.type))} · ${r.segments} seg${r.snapped_tray ? " · 🪜 Tray" : ""}</div>
                      ${ep}
                    </div>
                  </div>`;
              },
            },
            {
              key: "length",
              label: t("Length / Y", "Panjang / Y"),
              sortable: true,
              render: (r) => `<span class="ms-code">${r.length}m</span><div style="font-size:11px;color:var(--text-muted);">Y=${r.mount_y}m</div>`,
            },
            {
              key: "_act",
              label: "",
              render: (r) => `
                <div style="display:flex;gap:4px;justify-content:flex-end;">
                  ${r.from_endpoint?.device_id ? `<button type="button" class="ms-btn ms-btn-sm" data-trace-run-dev="${esc(r.from_endpoint.device_id)}" title="NetBox SVG Cable Trace">🔍</button>` : ""}
                  <button type="button" class="ms-btn ms-btn-sm" data-edit-run="${esc(r.id)}">${canWrite ? t("Edit", "Ubah") : t("Inspect", "Detail")}</button>
                </div>`,
            },
          ],
          onRowClick: (r) => openRunInspector(r),
          onStateChange: (patch) => {
            const wasFocused = document.activeElement?.matches?.("[data-ms-table-search]");
            const caret = wasFocused ? document.activeElement.selectionStart : null;
            Object.assign(state, patch);
            render();
            if (wasFocused) {
              const inp = dock.bodyEl.querySelector("[data-ms-table-search]");
              if (inp) { inp.focus(); if (caret != null) inp.setSelectionRange(caret, caret); }
            }
          },
        });

        host.querySelector("#msRunTypeFilter")?.addEventListener("change", (e) => {
          state.typeFilter = e.target.value;
          state.page = 1;
          render();
        });
        host.querySelector("#msNewCableRunBtn")?.addEventListener("click", () => openRunInspector(null));
        host.querySelector("#msRunsBulkDel")?.addEventListener("click", async () => {
          const ids = [...state.selectedIds];
          const ok = await UI.confirm({ title: t("Bulk Delete Cable Runs", "Hapus Jalur Kabel Massal"), message: `Delete ${ids.length} selected 3D cable run(s)?`, confirmLabel: t("Delete Selected", "Hapus"), danger: true });
          if (!ok) return;
          for (const id of ids) {
            await window.monitsApi?.deleteCableRun(id);
          }
          state.selectedIds.clear();
          UI.toast(`Deleted ${ids.length} cable run(s)`, { type: "ok" });
          await loadData();
        });
        host.querySelectorAll("[data-edit-run]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const r = state.runs.find((x) => x.id === btn.dataset.editRun);
            if (r) openRunInspector(r);
          });
        });
        host.querySelectorAll("[data-trace-run-dev]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            window.RackCableTraceUI?.open(btn.dataset.traceRunDev, null, { lang });
          });
        });
        return;
      }

      // Port-to-Port Cables Table
      const filtered = state.portCables.filter((c) => !state.typeFilter || c.cable_type === state.typeFilter);
      const selectableIds = [...state.selectedIds].filter((id) => !String(id).startsWith("bldg_"));
      const bulkHtml =
        canWrite && selectableIds.length > 0
          ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="msPcBulkDel">🗑️ ${t("Delete", "Hapus")} (${selectableIds.length})</button>`
          : "";

      UI.renderDataTable(host, {
        rows: filtered,
        rowKey: (c) => c.id,
        selectable: canWrite,
        selectedIds: state.selectedIds,
        searchQuery: state.searchQuery,
        sortKey: state.sortKey,
        sortDir: state.sortDir,
        page: state.page,
        pageSize: 15,
        searchPlaceholder: t("Search port cables, devices, ports...", "Cari kabel port, perangkat, port..."),
        toolbarExtraHtml: `
          ${bulkHtml}
          <select class="ms-select" id="msPcTypeFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12px;">
            <option value="">Type: All</option>
            ${PORT_CABLE_TYPES.map((ct) => `<option value="${ct.value}" ${state.typeFilter === ct.value ? "selected" : ""}>${ct.label}</option>`).join("")}
          </select>
          ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="msNewPortCableBtn">+ ${t("Connect Ports", "Hubungkan Port")}</button>` : ""}
        `,
        columns: [
          {
            key: "label",
            label: t("Cable & Path", "Kabel & Jalur"),
            sortable: true,
            searchValue: (c) => `${c.label} ${c.a_device_name} ${c.a_port} ${c.b_device_name} ${c.b_port}`,
            render: (c) => `
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="width:10px;height:10px;border-radius:50%;background:${esc(c.color || "#22c55e")};flex-shrink:0;"></span>
                <div>
                  <strong>${esc(c.label)}</strong> <span class="ms-badge ms-badge-muted">${esc(c.cable_type)}</span>
                  <div style="font-size:11px;color:var(--text-muted);">${esc(c.a_device_name)}:${esc(c.a_port)} → ${esc(c.b_device_name)}:${esc(c.b_port)}</div>
                </div>
              </div>`,
          },
          {
            key: "length_m",
            label: "Length",
            render: (c) => `<span class="ms-code">${c.length_m != null ? `${c.length_m}m` : "—"}</span>`,
          },
          {
            key: "_act",
            label: "",
            render: (c) => `
              <div style="display:flex;gap:4px;justify-content:flex-end;">
                <button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-trace-pc-dev="${esc(c.a_device_id)}" data-trace-pc-port="${esc(c.a_port)}" title="NetBox SVG Cable Trace">🔍 Trace</button>
                <button type="button" class="ms-btn ms-btn-sm" data-edit-pc="${esc(c.id)}">${canWrite && !c.from_3d_plan ? "Edit" : "Info"}</button>
              </div>`,
          },
        ],
        onRowClick: (c) => openPortCableInspector(c),
        onStateChange: (p) => { Object.assign(state, p); render(); },
      });

      host.querySelector("#msPcTypeFilter")?.addEventListener("change", (e) => { state.typeFilter = e.target.value; state.page = 1; render(); });
      host.querySelector("#msNewPortCableBtn")?.addEventListener("click", () => openPortCableInspector(null));
      host.querySelector("#msPcBulkDel")?.addEventListener("click", async () => {
        const ok = await UI.confirm({ title: "Bulk Delete Port Cables", message: `Delete ${selectableIds.length} selected port cable(s)?`, confirmLabel: "Delete Selected", danger: true });
        if (!ok) return;
        try {
          await UI.apiFetch("/api/v1/racks/cables/bulk-delete", { method: "POST", body: { cable_ids: selectableIds } });
          state.selectedIds.clear();
          UI.toast(`Deleted ${selectableIds.length} port cable(s)`, { type: "ok" });
          await loadData();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
      host.querySelectorAll("[data-trace-pc-dev]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          window.RackCableTraceUI?.open(btn.dataset.tracePcDev, btn.dataset.tracePcPort || null, { lang });
        });
      });
      host.querySelectorAll("[data-edit-pc]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const c = state.portCables.find((x) => x.id === btn.dataset.editPc);
          if (c) openPortCableInspector(c);
        });
      });
    }

    function render() {
      if (state.view === "run_inspector") renderRunInspector();
      else if (state.view === "port_inspector") renderPortCableInspector();
      else renderList();
    }

    const onLiveChange = () => {
      if (state.view === "list") loadData();
    };
    window.addEventListener("monits-cables-changed", onLiveChange);

    render();
    loadData();

    return {
      reload: loadData,
      destroy: () => {
        stopWaypointPicker();
        window.removeEventListener("monits-cables-changed", onLiveChange);
      },
    };
  }

  window.CablesRoutingUI = { mount };
})();
