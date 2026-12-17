/**
 * wifi_survey_view.js — Step 8 Unified Wi-Fi Survey & AP Heatmap Docked Module
 *
 * Replaces the legacy #drawerWifiSurvey overlay & inline form with:
 * - Shared AP/SSID + Band/Channel filter bar bidirectionally synced with 2D/3D #wifiSsidBar & Neon3D heatmap
 * - Unified MonitsUI DataTable (search, floor filter, sort, pagination, bulk select & bulk delete, JSON/CSV export & import)
 * - 2-Tab Docked RSSI Point Inspector inside #monitsDock:
 *     General (SSID, RSSI dBm, Band/Channel, Floor, X/Z/Y + Pick on Plan banner, BSSID, Notes) | Activity
 * - Focus 3D button, Undo delete toasts, confirm dialogs, dirty-state badge, EN + ID, Dark + Light themes.
 */
(function () {
  "use strict";

  function defaultChannelForBand(band) {
    if (band === "2.4GHz") return 6;
    if (band === "6GHz") return 37;
    if (band === "5GHz") return 36;
    return "";
  }

  function formatBandBadge(band, channel) {
    const b = String(band || "N/A").trim();
    const low = b.toLowerCase();
    let shortLbl = "N/A";
    let cls = "band-na";
    if (low.includes("2.4") || low === "2g") {
      shortLbl = "2.4G";
      cls = "band-24";
    } else if (low.includes("5")) {
      shortLbl = "5G";
      cls = "band-5";
    } else if (low.includes("6")) {
      shortLbl = "6G";
      cls = "band-6";
    }
    const chTxt = channel !== null && channel !== undefined && channel !== "" ? ` ch${channel}` : "";
    return `<span class="wifi-band-badge ${cls}" title="Band ${window.MonitsUI.esc(b)}${window.MonitsUI.esc(chTxt)}">${shortLbl}${window.MonitsUI.esc(chTxt)}</span>`;
  }

  function rssiBadge(rssi, isId) {
    const v = Number(rssi);
    if (!Number.isFinite(v)) return `<span class="ms-badge ms-badge-neutral">—</span>`;
    let cls = "ms-badge-danger";
    let lbl = isId ? "Lemah" : "Weak";
    if (v >= -55) {
      cls = "ms-badge-success";
      lbl = isId ? "Sangat Baik" : "Excellent";
    } else if (v >= -67) {
      cls = "ms-badge-info";
      lbl = isId ? "Baik" : "Good";
    } else if (v >= -75) {
      cls = "ms-badge-warning";
      lbl = isId ? "Sedang" : "Fair";
    }
    return `<span class="ms-badge ${cls}" title="${lbl}" style="font-family:var(--font-mono);">${v.toFixed(0)} dBm</span>`;
  }

  function mount(dock, opts = {}) {
    const lang = (opts.lang || "en").startsWith("id") ? "id" : "en";
    const isId = lang === "id";
    const t = (en, id) => (isId ? id : en);
    const canWrite = Boolean(opts.canWrite);
    const UI = window.MonitsUI;
    const esc = UI.esc;

    const state = {
      view: "list",             // list | inspector
      inspectorTab: "general",  // general | activity
      searchQuery: "",
      floorFilter: "",
      sortKey: "ssid",
      sortDir: "asc",
      page: 1,
      selectedIds: new Set(),
      editingPoint: null,
      isNew: false,
      draft: null,
      dirty: false,
      pickingPoint: false,
      activityEvents: null,
    };

    let pickCleanup = null;

    function getFloors() {
      const b = window.monitsApi?.getBuilding?.() || document.getElementById("monitPanel")?.data?.building;
      return Array.isArray(b?.floors) && b.floors.length
        ? b.floors
        : [{ id: "ground", name: isId ? "Lantai Dasar" : "Ground Floor" }];
    }

    function stopPointPicker() {
      state.pickingPoint = false;
      if (pickCleanup) {
        pickCleanup();
        pickCleanup = null;
      }
      document.getElementById("msWifiPickBanner")?.remove();
    }

    function startPointPicker(onPicked) {
      stopPointPicker();
      state.pickingPoint = true;

      const banner = document.createElement("div");
      banner.id = "msWifiPickBanner";
      banner.style.cssText =
        "position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:2600;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:999px;background:var(--bg-surface);border:1px solid var(--accent-cyan);box-shadow:var(--card-shadow);color:var(--text-main);font-size:13px;font-weight:500;";
      banner.innerHTML = `
        <span>📍 ${t("Click anywhere on the 2D/3D floor plan to pick (X, Z) survey coordinates (Esc to cancel)", "Klik di mana saja pada denah 2D/3D untuk memilih koordinat (X, Z) (Esc untuk batal)")}</span>
        <button type="button" class="ms-btn ms-btn-sm" id="msCancelWifiPickBtn">${t("Cancel", "Batal")}</button>
      `;
      document.body.appendChild(banner);
      banner.querySelector("#msCancelWifiPickBtn")?.addEventListener("click", () => {
        stopPointPicker();
        render();
      });

      const handleClick = (ev) => {
        if (ev.target.closest?.("#monitsTopbar, #monitsDock, #msWifiPickBanner, #wifiSsidBar")) return;
        const panel = document.getElementById("monitPanel");
        if (!panel) return;

        // 1) Precise SVG viewBox mapping when 2D Editor is active
        const ed = panel.shadowRoot?.querySelector("fp3d-editor, nf-editor");
        const svg = ed?.shadowRoot?.querySelector("svg.fp3d-plan");
        if (svg) {
          const rect = svg.getBoundingClientRect();
          if (ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
            const vb = svg.viewBox?.baseVal;
            if (vb && vb.width > 0 && vb.height > 0) {
              const wx = Math.round((vb.x + ((ev.clientX - rect.left) / rect.width) * vb.width) * 10) / 10;
              const wz = Math.round((vb.y + ((ev.clientY - rect.top) / rect.height) * vb.height) * 10) / 10;
              stopPointPicker();
              onPicked(wx, wz);
              return;
            }
          }
        }

        // 2) Fallback: map click relative to active floor bounding box on viewport
        const rect = panel.getBoundingClientRect();
        const floors = getFloors();
        const activeFloorId = state.draft?.floor_id || floors[0]?.id || "ground";
        const fl = floors.find((f) => f.id === activeFloorId) || floors[0];
        let minX = 0, maxX = 10, minZ = 0, maxZ = 8;
        const allPts = (fl?.rooms || []).flatMap((r) => r.points || r.poly || []);
        if (allPts.length > 0) {
          minX = Math.min(...allPts.map((p) => Number(p[0] || 0)));
          maxX = Math.max(...allPts.map((p) => Number(p[0] || 0)));
          minZ = Math.min(...allPts.map((p) => Number(p[1] || 0)));
          maxZ = Math.max(...allPts.map((p) => Number(p[1] || 0)));
        }
        const rx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
        const rz = Math.max(0, Math.min(1, (ev.clientY - rect.top) / Math.max(1, rect.height)));
        const wx = Math.round((minX + rx * Math.max(1, maxX - minX)) * 10) / 10;
        const wz = Math.round((minZ + rz * Math.max(1, maxZ - minZ)) * 10) / 10;
        stopPointPicker();
        onPicked(wx, wz);
      };

      const handleKey = (ev) => {
        if (ev.key === "Escape") {
          ev.stopPropagation();
          ev.preventDefault();
          stopPointPicker();
          render();
        }
      };

      document.addEventListener("pointerdown", handleClick, true);
      document.addEventListener("keydown", handleKey, true);
      pickCleanup = () => {
        document.removeEventListener("pointerdown", handleClick, true);
        document.removeEventListener("keydown", handleKey, true);
      };
    }

    async function activateHeatmap3D(floorId = null) {
      const panel = document.getElementById("monitPanel");
      if (panel && panel._mode !== "view" && typeof window.switchUIMode === "function") {
        await window.switchUIMode("view");
      }
      setTimeout(() => {
        const v3d = document.getElementById("monitPanel")?.shadowRoot?.querySelector("fp3d-view3d, nf-view3d");
        if (v3d) {
          if (floorId && typeof v3d.selectFloor === "function") {
            v3d.selectFloor(floorId);
          }
          v3d.heatMode = "wifi";
          v3d.applyTint?.();
          v3d.requestUpdate?.();
        }
      }, 220);
    }

    async function focusPointInScene(p) {
      if (!p) return;
      window.monitsApi?.setSelectedObject?.({
        kind: "wifi_point",
        id: p.id,
        floorId: p.floor_id || "ground",
      });
      await activateHeatmap3D(p.floor_id || "ground");
      UI.toast(
        t(`Focused ${p.ssid} (${p.rssi_dbm} dBm) on Wi-Fi heatmap`, `Memfokuskan ${p.ssid} (${p.rssi_dbm} dBm) di peta panas Wi-Fi`),
        { type: "info", duration: 2400 }
      );
    }

    function openPointInspector(point = null) {
      stopPointPicker();
      const floors = getFloors();
      state.view = "inspector";
      state.inspectorTab = "general";
      state.isNew = !point;
      state.editingPoint = point;
      state.activityEvents = null;
      state.dirty = false;

      const selectedSsid = window.monitsApi?.getSelectedWifiSsid?.() || "";
      state.draft = point
        ? {
            ssid: point.ssid || "",
            bssid: point.bssid || "",
            rssi_dbm: point.rssi_dbm ?? -55,
            band: point.band || "5GHz",
            channel: point.channel ?? "",
            floor_id: point.floor_id || floors[0]?.id || "ground",
            x: point.x ?? 2.5,
            z: point.z ?? 1.5,
            y: point.y ?? 1.2,
            notes: point.notes || "",
          }
        : {
            ssid: selectedSsid || "",
            bssid: "",
            rssi_dbm: -48,
            band: "5GHz",
            channel: 36,
            floor_id: state.floorFilter || floors[0]?.id || "ground",
            x: 2.5,
            z: 1.5,
            y: 1.2,
            notes: "",
          };

      if (point) {
        window.monitsApi?.setSelectedObject?.({
          kind: "wifi_point",
          id: point.id,
          floorId: point.floor_id || "ground",
        });
      }
      render();
    }

    async function loadPointActivity(pointId) {
      try {
        const data = await UI.apiFetch(`/api/v1/wifi-survey/${encodeURIComponent(pointId)}/activity`);
        state.activityEvents = Array.isArray(data.events) ? data.events : [];
      } catch (_) {
        state.activityEvents = [];
      }
      if (state.view === "inspector" && state.inspectorTab === "activity") {
        renderInspector();
      }
    }

    async function savePoint() {
      const d = state.draft;
      if (!d) return;
      const ssid = String(d.ssid || "").trim();
      if (!ssid) {
        UI.toast(t("Wi-Fi / AP Name (SSID) is required.", "Nama Wi-Fi / AP (SSID) wajib diisi."), { type: "warning" });
        document.getElementById("msWifiSsidInput")?.focus();
        return;
      }
      const rssi = Number(d.rssi_dbm);
      if (!Number.isFinite(rssi) || rssi < -120 || rssi > 0) {
        UI.toast(t("Signal strength (RSSI) must be between -120 and 0 dBm.", "Kekuatan sinyal (RSSI) harus antara -120 dan 0 dBm."), { type: "warning" });
        document.getElementById("msWifiRssiInput")?.focus();
        return;
      }
      const payload = {
        ssid,
        bssid: String(d.bssid || "").trim() || null,
        band: d.band || "5GHz",
        channel: d.channel !== "" && d.channel !== null && d.channel !== undefined ? Number(d.channel) : null,
        rssi_dbm: rssi,
        floor_id: d.floor_id || "ground",
        x: Number(d.x ?? 0),
        z: Number(d.z ?? 0),
        y: Number(d.y ?? 1.2),
        notes: String(d.notes || "").trim() || null,
      };

      try {
        if (state.isNew) {
          const created = await window.monitsApi?.addWifiSurveyPoint?.(payload);
          if (!created) throw new Error(t("Failed to save Wi-Fi RSSI point", "Gagal menyimpan titik RSSI Wi-Fi"));
          UI.toast(
            t(
              `Saved ${created.ssid} (${created.band}${created.channel ? " ch" + created.channel : ""}): ${created.rssi_dbm} dBm`,
              `Tersimpan ${created.ssid} (${created.band}${created.channel ? " ch" + created.channel : ""}): ${created.rssi_dbm} dBm`
            ),
            { type: "success" }
          );
        } else {
          const updated = await window.monitsApi?.updateWifiSurveyPoint?.(state.editingPoint.id, payload);
          if (!updated) throw new Error(t("Failed to update Wi-Fi RSSI point", "Gagal memperbarui titik RSSI Wi-Fi"));
          UI.toast(
            t(`Updated ${payload.ssid} (${payload.rssi_dbm} dBm)`, `Diperbarui ${payload.ssid} (${payload.rssi_dbm} dBm)`),
            { type: "success" }
          );
        }
        stopPointPicker();
        state.dirty = false;
        state.view = "list";
        state.editingPoint = null;
        render();
      } catch (err) {
        UI.toast(err.message || t("Failed to save survey point", "Gagal menyimpan titik survei"), { type: "error" });
      }
    }

    async function deletePointWithUndo(point) {
      if (!point) return;
      const ok = await UI.confirm({
        title: t("Delete Wi-Fi Survey Point", "Hapus Titik Survei Wi-Fi"),
        message: t(
          `Delete RSSI point "${point.ssid}" (${point.rssi_dbm} dBm at ${point.x}m, ${point.z}m)? The 3D Wi-Fi heatmap will recalculate immediately.`,
          `Hapus titik RSSI "${point.ssid}" (${point.rssi_dbm} dBm di ${point.x}m, ${point.z}m)? Peta panas Wi-Fi 3D akan langsung diperbarui.`
        ),
        confirmLabel: t("Delete", "Hapus"),
        cancelLabel: t("Cancel", "Batal"),
        danger: true,
      });
      if (!ok) return;

      const backup = { ...point };
      const deleted = await window.monitsApi?.deleteWifiSurveyPoint?.(point.id);
      if (!deleted) {
        UI.toast(t("Failed to delete Wi-Fi survey point", "Gagal menghapus titik survei Wi-Fi"), { type: "error" });
        return;
      }
      state.selectedIds.delete(point.id);
      if (state.editingPoint?.id === point.id) {
        state.view = "list";
        state.editingPoint = null;
      }
      render();
      UI.toast(t(`Deleted "${backup.ssid}" (${backup.rssi_dbm} dBm)`, `Menghapus "${backup.ssid}" (${backup.rssi_dbm} dBm)`), {
        type: "info",
        duration: 5500,
        undoLabel: t("Undo", "Urungkan"),
        onUndo: async () => {
          await window.monitsApi?.addWifiSurveyPoint?.(backup);
          UI.toast(t(`Restored "${backup.ssid}"`, `Mengembalikan "${backup.ssid}"`), { type: "success" });
          render();
        },
      });
    }

    async function bulkDeleteSelected() {
      const ids = Array.from(state.selectedIds);
      if (!ids.length) return;
      const allPts = window.monitsApi?.getWifiSurveyPoints?.() || [];
      const backups = allPts.filter((p) => state.selectedIds.has(p.id)).map((p) => ({ ...p }));

      const ok = await UI.confirm({
        title: t("Delete Selected Survey Points", "Hapus Titik Survei Terpilih"),
        message: t(
          `Permanently delete ${ids.length} Wi-Fi RSSI survey point(s)? The 3D Wi-Fi heatmap will recalculate immediately.`,
          `Hapus permanen ${ids.length} titik survei RSSI Wi-Fi? Peta panas Wi-Fi 3D akan langsung diperbarui.`
        ),
        confirmLabel: t(`Delete (${ids.length})`, `Hapus (${ids.length})`),
        cancelLabel: t("Cancel", "Batal"),
        danger: true,
      });
      if (!ok) return;

      const res = await window.monitsApi?.bulkDeleteWifiSurveyPoints?.(ids);
      if (!res) {
        UI.toast(t("Failed to delete selected survey points", "Gagal menghapus titik survei terpilih"), { type: "error" });
        return;
      }
      state.selectedIds.clear();
      render();
      UI.toast(t(`Deleted ${res.deleted} Wi-Fi survey point(s)`, `Menghapus ${res.deleted} titik survei Wi-Fi`), {
        type: "info",
        duration: 6000,
        undoLabel: t("Undo", "Urungkan"),
        onUndo: async () => {
          if (backups.length) {
            await window.monitsApi?.importWifiSurvey?.("json", { points: backups }, false);
            UI.toast(t(`Restored ${backups.length} point(s)`, `Mengembalikan ${backups.length} titik`), { type: "success" });
            render();
          }
        },
      });
    }

    async function handleImportFile(file) {
      if (!file) return;
      try {
        const text = await file.text();
        const format = file.name.toLowerCase().endsWith(".csv") ? "csv" : "json";
        const data = format === "csv" ? text : JSON.parse(text);
        const res = await window.monitsApi?.importWifiSurvey?.(format, data, false);
        if (!res) throw new Error(t("Invalid survey import file", "File impor survei tidak valid"));
        UI.toast(
          t(`Imported ${res.imported} Wi-Fi RSSI point(s) (${res.total} total)`, `Berhasil mengimpor ${res.imported} titik RSSI Wi-Fi (${res.total} total)`),
          { type: "success" }
        );
        render();
      } catch (err) {
        UI.toast(err.message || t("Failed to import Wi-Fi survey file", "Gagal mengimpor file survei Wi-Fi"), { type: "error" });
      }
    }

    function renderList() {
      const allPts = window.monitsApi?.getWifiSurveyPoints?.() || [];
      const filteredShared = window.monitsApi?.getFilteredWifiPoints?.(state.floorFilter || null) || allPts;
      const apOptions = window.monitsApi?.getWifiApOptions?.() || [];
      const curSsid = window.monitsApi?.getSelectedWifiSsid?.() || "";
      const bandChOpts = window.monitsApi?.getWifiBandChannelOptions?.() || { bands: ["2.4GHz", "5GHz", "6GHz"], channels: [] };
      const curBandCh = window.monitsApi?.getSelectedWifiBandChannel?.() || "";
      const floors = getFloors();
      const selObj = window.monitsApi?.getSelectedObject?.();

      const avgRssi = filteredShared.length
        ? (filteredShared.reduce((s, p) => s + Number(p.rssi_dbm || -70), 0) / filteredShared.length).toFixed(1)
        : "—";

      const container = document.createElement("div");
      container.style.cssText = "display:flex;flex-direction:column;gap:12px;";

      // KPI Summary Row
      const kpi = document.createElement("div");
      kpi.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:8px;";
      kpi.innerHTML = `
        <div class="ms-card" style="padding:10px;">
          <div style="font-size:11.5px;color:var(--text-muted);">${t("Points", "Titik")}</div>
          <div style="font-size:18px;font-weight:700;font-family:var(--font-mono);">${filteredShared.length}<span style="font-size:11px;color:var(--text-dim);font-weight:400;"> / ${allPts.length}</span></div>
        </div>
        <div class="ms-card" style="padding:10px;">
          <div style="font-size:11.5px;color:var(--text-muted);">${t("Wi-Fi APs", "AP Wi-Fi")}</div>
          <div style="font-size:18px;font-weight:700;font-family:var(--font-mono);">${apOptions.length}</div>
        </div>
        <div class="ms-card" style="padding:10px;">
          <div style="font-size:11.5px;color:var(--text-muted);">${t("Avg RSSI", "Rata RSSI")}</div>
          <div style="font-size:16px;font-weight:700;font-family:var(--font-mono);">${avgRssi}${avgRssi !== "—" ? " dBm" : ""}</div>
        </div>
      `;
      container.appendChild(kpi);

      // Shared 2D/3D Heatmap Filter Card
      const filterCard = document.createElement("div");
      filterCard.className = "ms-card";
      filterCard.style.cssText = "padding:12px;display:flex;flex-direction:column;gap:8px;";

      const bandChItems = [{ value: "", label: t("All Bands & Channels", "Semua Band & Channel") }];
      for (const b of bandChOpts.bands || ["2.4GHz", "5GHz", "6GHz"]) {
        bandChItems.push({ value: `band:${b}`, label: `${b.replace("GHz", " GHz")} (${t("All ch", "Semua ch")})` });
      }
      for (const ch of bandChOpts.channels || []) {
        bandChItems.push({ value: `ch:${ch}`, label: `Channel ${ch}` });
      }

      filterCard.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span style="font-size:13px;font-weight:600;color:var(--text-main);">${t("Shared 2D & 3D Heatmap Filter", "Filter Peta Panas 2D & 3D")}</span>
          <button type="button" id="msShowWifi3dBtn" class="ms-btn ms-btn-sm ms-btn-primary">🗺️ ${t("Show 3D Heatmap", "Peta Panas 3D")}</button>
        </div>
        <div class="ms-field" style="gap:4px;">
          <label for="msWifiFilterSsid">${t("Wi-Fi AP / SSID", "Wi-Fi AP / SSID")}</label>
          <select id="msWifiFilterSsid" class="ms-select">
            <option value="">${t("All Wi-Fi APs (Best Signal)", "Semua Wi-Fi AP (Terkuat)")}</option>
            ${apOptions.map((ap) => `<option value="${esc(ap.ssid)}" ${ap.ssid === curSsid ? "selected" : ""}>📶 ${esc(ap.label || ap.ssid)}</option>`).join("")}
          </select>
        </div>
        <div class="ms-field" style="gap:4px;">
          <label for="msWifiFilterBandChannel">${t("Band / Channel", "Band / Channel")}</label>
          <select id="msWifiFilterBandChannel" class="ms-select">
            ${bandChItems.map((it) => `<option value="${esc(it.value)}" ${it.value === curBandCh ? "selected" : ""}>${esc(it.label)}</option>`).join("")}
          </select>
        </div>
      `;

      filterCard.querySelector("#msShowWifi3dBtn")?.addEventListener("click", () => {
        activateHeatmap3D(state.floorFilter || null);
      });
      filterCard.querySelector("#msWifiFilterSsid")?.addEventListener("change", (e) => {
        window.monitsApi?.setSelectedWifiSsid?.(e.target.value || "");
      });
      filterCard.querySelector("#msWifiFilterBandChannel")?.addEventListener("change", (e) => {
        window.monitsApi?.setWifiBandChannelFilter?.(e.target.value || "");
      });
      container.appendChild(filterCard);

      // Action Toolbar (New Point + Export JSON/CSV + Import)
      const actionBar = document.createElement("div");
      actionBar.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;";
      actionBar.innerHTML = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          ${canWrite ? `<button type="button" id="msNewWifiPointBtn" class="ms-btn ms-btn-sm ms-btn-primary">+ ${t("New Survey Point", "Titik Survei Baru")}</button>` : ""}
          ${canWrite && state.selectedIds.size > 0 ? `<button type="button" id="msBulkDeleteWifiBtn" class="ms-btn ms-btn-sm ms-btn-danger">${t("Delete Selected", "Hapus Terpilih")} (${state.selectedIds.size})</button>` : ""}
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
          <a href="/api/v1/wifi-survey/export?format=json" download="wifi_survey.json" class="ms-btn ms-btn-sm" style="text-decoration:none;">⬇ JSON</a>
          <a href="/api/v1/wifi-survey/export?format=csv" download="wifi_survey.csv" class="ms-btn ms-btn-sm" style="text-decoration:none;">⬇ CSV</a>
          ${canWrite ? `<button type="button" id="msImportWifiBtn" class="ms-btn ms-btn-sm">⬆ ${t("Import", "Impor")}</button><input type="file" id="msWifiImportFile" accept=".json,.csv" style="display:none;" />` : ""}
        </div>
      `;
      actionBar.querySelector("#msNewWifiPointBtn")?.addEventListener("click", () => openPointInspector(null));
      actionBar.querySelector("#msBulkDeleteWifiBtn")?.addEventListener("click", () => bulkDeleteSelected());
      actionBar.querySelector("#msImportWifiBtn")?.addEventListener("click", () => {
        actionBar.querySelector("#msWifiImportFile")?.click();
      });
      actionBar.querySelector("#msWifiImportFile")?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (file) handleImportFile(file);
        e.target.value = "";
      });
      container.appendChild(actionBar);

      // Unified DataTable of Measured RSSI Points
      const tableWrap = document.createElement("div");
      tableWrap.id = "msWifiPointsTableWrap";
      container.appendChild(tableWrap);

      const floorNames = new Map(floors.map((f) => [f.id, f.name || f.id]));
      const activeWifiId = selObj && (selObj.kind === "wifi_point" || selObj.type === "wifi_point") ? selObj.id : null;

      const floorFilterHtml = `
        <select id="msWifiFloorFilter" class="ms-select" style="width:auto;min-height:32px;padding:4px 8px;font-size:12px;">
          <option value="">${t("All Floors", "Semua Lantai")}</option>
          ${floors.map((f) => `<option value="${esc(f.id)}" ${state.floorFilter === f.id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
        </select>
      `;

      UI.renderDataTable(tableWrap, {
        rows: filteredShared,
        rowKey: (r) => r.id,
        searchPlaceholder: t("Search SSID, BSSID, notes...", "Cari SSID, BSSID, catatan..."),
        searchQuery: state.searchQuery,
        sortKey: state.sortKey,
        sortDir: state.sortDir,
        page: state.page,
        pageSize: 12,
        selectable: canWrite,
        selectedIds: state.selectedIds,
        activeRowId: activeWifiId,
        toolbarExtraHtml: floorFilterHtml,
        emptyMessage: t("No Wi-Fi RSSI survey points match the current filter.", "Belum ada titik survei RSSI Wi-Fi yang cocok dengan filter."),
        onStateChange: (patch) => {
          if (patch.searchQuery !== undefined) state.searchQuery = patch.searchQuery;
          if (patch.sortKey !== undefined) state.sortKey = patch.sortKey;
          if (patch.sortDir !== undefined) state.sortDir = patch.sortDir;
          if (patch.page !== undefined) state.page = patch.page;
          if (patch.selectedIds !== undefined) state.selectedIds = patch.selectedIds;
          renderList();
        },
        onRowClick: (r) => openPointInspector(r),
        columns: [
          {
            key: "ssid",
            label: t("SSID / AP", "SSID / AP"),
            sortable: true,
            searchValue: (r) => `${r.ssid || ""} ${r.bssid || ""} ${r.notes || ""} ${r.floor_id || ""}`,
            render: (r) => `
              <div style="font-weight:600;color:var(--text-main);">${esc(r.ssid)}</div>
              <div style="font-size:11px;color:var(--text-muted);">${esc(floorNames.get(r.floor_id) || r.floor_id || "ground")} · (${r.x}m, ${r.z}m)</div>
            `,
          },
          {
            key: "rssi_dbm",
            label: t("Signal", "Sinyal"),
            sortable: true,
            sortValue: (r) => Number(r.rssi_dbm ?? -120),
            render: (r) => rssiBadge(r.rssi_dbm, isId),
          },
          {
            key: "band",
            label: t("Band", "Band"),
            sortable: true,
            searchValue: (r) => `${r.band || ""} ch${r.channel ?? ""}`,
            render: (r) => formatBandBadge(r.band, r.channel),
          },
          {
            key: "actions",
            label: "",
            render: (r) => `
              <div style="display:flex;gap:4px;justify-content:flex-end;">
                <button type="button" class="ms-btn ms-btn-sm ms-btn-icon" data-focus-wifi="${esc(r.id)}" title="${t("Focus on 3D Heatmap", "Fokus di Peta Panas 3D")}">🎯</button>
                <button type="button" class="ms-btn ms-btn-sm" data-edit-wifi="${esc(r.id)}">${canWrite ? t("Edit", "Edit") : t("View", "Lihat")}</button>
              </div>
            `,
          },
        ],
      });

      tableWrap.querySelector("#msWifiFloorFilter")?.addEventListener("change", (e) => {
        state.floorFilter = e.target.value || "";
        state.page = 1;
        renderList();
      });

      tableWrap.addEventListener("click", (e) => {
        const focusBtn = e.target.closest("[data-focus-wifi]");
        if (focusBtn) {
          e.stopPropagation();
          const pt = filteredShared.find((x) => x.id === focusBtn.dataset.focusWifi);
          if (pt) focusPointInScene(pt);
          return;
        }
        const editBtn = e.target.closest("[data-edit-wifi]");
        if (editBtn) {
          e.stopPropagation();
          const pt = filteredShared.find((x) => x.id === editBtn.dataset.editWifi);
          if (pt) openPointInspector(pt);
        }
      });

      dock.open({
        id: "wifi",
        title: t("Wi-Fi Survey", "Survei Wi-Fi"),
        icon: "📶",
        contentNode: container,
        tabsHtml: "",
        footerHtml: "",
      });
    }

    function renderInspector() {
      const d = state.draft;
      if (!d) return;
      const floors = getFloors();
      const apOptions = window.monitsApi?.getWifiApOptions?.() || [];
      const body = document.createElement("div");
      body.style.cssText = "display:flex;flex-direction:column;gap:12px;";

      // Back bar
      const backBar = document.createElement("div");
      backBar.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";
      backBar.innerHTML = `
        <button type="button" id="msBackToWifiBtn" class="ms-btn ms-btn-sm">← ${t("All Survey Points", "Semua Titik Survei")}</button>
        ${!state.isNew ? `<button type="button" id="msFocusWifiPointBtn" class="ms-btn ms-btn-sm">🎯 ${t("Show 3D", "Lihat 3D")}</button>` : ""}
      `;
      backBar.querySelector("#msBackToWifiBtn")?.addEventListener("click", () => {
        stopPointPicker();
        state.view = "list";
        state.editingPoint = null;
        state.dirty = false;
        render();
      });
      backBar.querySelector("#msFocusWifiPointBtn")?.addEventListener("click", () => {
        focusPointInScene(state.editingPoint);
      });
      body.appendChild(backBar);

      if (state.inspectorTab === "general") {
        const form = document.createElement("div");
        form.style.cssText = "display:flex;flex-direction:column;gap:10px;";
        form.innerHTML = `
          <div class="ms-field">
            <label for="msWifiSsidInput">${t("Wi-Fi / AP Name (SSID)", "Nama Wi-Fi / AP (SSID)")}</label>
            <input id="msWifiSsidInput" type="text" class="ms-input" list="msWifiSsidDatalist" value="${esc(d.ssid)}" placeholder="e.g. DC-ServerRoom-5G" ${canWrite ? "" : "disabled"} />
            <datalist id="msWifiSsidDatalist">
              ${apOptions.map((a) => `<option value="${esc(a.ssid)}"></option>`).join("")}
            </datalist>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="ms-field">
              <label for="msWifiRssiInput">${t("Signal Strength (dBm)", "Kekuatan Sinyal (dBm)")}</label>
              <input id="msWifiRssiInput" type="number" step="1" min="-120" max="0" class="ms-input" value="${esc(d.rssi_dbm)}" ${canWrite ? "" : "disabled"} />
            </div>
            <div class="ms-field">
              <label>${t("Quality", "Kualitas")}</label>
              <div id="msWifiRssiPreview" style="padding:7px 0;">${rssiBadge(d.rssi_dbm, isId)}</div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="ms-field">
              <label for="msWifiBandSelect">${t("Frequency Band", "Pita Frekuensi")}</label>
              <select id="msWifiBandSelect" class="ms-select" ${canWrite ? "" : "disabled"}>
                <option value="5GHz" ${d.band === "5GHz" ? "selected" : ""}>5 GHz</option>
                <option value="2.4GHz" ${d.band === "2.4GHz" ? "selected" : ""}>2.4 GHz</option>
                <option value="6GHz" ${d.band === "6GHz" ? "selected" : ""}>6 GHz</option>
                <option value="N/A" ${d.band === "N/A" ? "selected" : ""}>N/A</option>
              </select>
            </div>
            <div class="ms-field">
              <label for="msWifiChannelInput">${t("Channel", "Channel")}</label>
              <input id="msWifiChannelInput" type="number" min="1" max="233" class="ms-input" value="${esc(d.channel)}" placeholder="36" ${canWrite ? "" : "disabled"} />
            </div>
          </div>

          <div class="ms-field">
            <label for="msWifiFloorSelect">${t("Floor Level", "Lantai")}</label>
            <select id="msWifiFloorSelect" class="ms-select" ${canWrite ? "" : "disabled"}>
              ${floors.map((f) => `<option value="${esc(f.id)}" ${f.id === d.floor_id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
            </select>
          </div>

          <div class="ms-card" style="padding:10px;display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:12.5px;font-weight:600;">${t("Position (meters)", "Posisi (meter)")}</span>
              ${canWrite ? `<button type="button" id="msPickWifiPointBtn" class="ms-btn ms-btn-sm ${state.pickingPoint ? "ms-btn-primary" : ""}">📍 ${state.pickingPoint ? t("Picking...", "Memilih...") : t("Pick on Plan", "Pilih di Denah")}</button>` : ""}
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
              <div class="ms-field">
                <label for="msWifiXInput">X (m)</label>
                <input id="msWifiXInput" type="number" step="0.1" class="ms-input" value="${esc(d.x)}" ${canWrite ? "" : "disabled"} />
              </div>
              <div class="ms-field">
                <label for="msWifiZInput">Z (m)</label>
                <input id="msWifiZInput" type="number" step="0.1" class="ms-input" value="${esc(d.z)}" ${canWrite ? "" : "disabled"} />
              </div>
              <div class="ms-field">
                <label for="msWifiYInput">Y (m)</label>
                <input id="msWifiYInput" type="number" step="0.1" class="ms-input" value="${esc(d.y)}" ${canWrite ? "" : "disabled"} />
              </div>
            </div>
          </div>

          <div class="ms-field">
            <label for="msWifiBssidInput">${t("BSSID / AP MAC (Optional)", "BSSID / MAC AP (Opsional)")}</label>
            <input id="msWifiBssidInput" type="text" class="ms-input" value="${esc(d.bssid)}" placeholder="AA:BB:CC:DD:EE:FF" style="font-family:var(--font-mono);" ${canWrite ? "" : "disabled"} />
          </div>

          <div class="ms-field">
            <label for="msWifiNotesInput">${t("Notes (Optional)", "Catatan (Opsional)")}</label>
            <textarea id="msWifiNotesInput" class="ms-textarea" rows="2" placeholder="${t("Measurement notes, obstacle details...", "Catatan pengukuran, detail penghalang...")}" ${canWrite ? "" : "disabled"}>${esc(d.notes)}</textarea>
          </div>
        `;

        const markDirty = () => {
          state.dirty = true;
          const badge = document.getElementById("msWifiDirtyBadge");
          if (badge) badge.style.display = "inline-flex";
        };

        form.querySelector("#msWifiSsidInput")?.addEventListener("input", (e) => {
          d.ssid = e.target.value;
          markDirty();
        });
        form.querySelector("#msWifiRssiInput")?.addEventListener("input", (e) => {
          d.rssi_dbm = e.target.value;
          const prev = form.querySelector("#msWifiRssiPreview");
          if (prev) prev.innerHTML = rssiBadge(d.rssi_dbm, isId);
          markDirty();
        });
        form.querySelector("#msWifiBandSelect")?.addEventListener("change", (e) => {
          const prevDef = defaultChannelForBand(d.band);
          d.band = e.target.value;
          const curCh = Number(d.channel);
          if (state.isNew || !d.channel || curCh === prevDef) {
            d.channel = defaultChannelForBand(d.band);
            const chEl = form.querySelector("#msWifiChannelInput");
            if (chEl) chEl.value = String(d.channel);
          }
          markDirty();
        });
        form.querySelector("#msWifiChannelInput")?.addEventListener("input", (e) => {
          d.channel = e.target.value;
          markDirty();
        });
        form.querySelector("#msWifiFloorSelect")?.addEventListener("change", (e) => {
          d.floor_id = e.target.value;
          markDirty();
        });
        form.querySelector("#msWifiXInput")?.addEventListener("input", (e) => {
          d.x = e.target.value;
          markDirty();
        });
        form.querySelector("#msWifiZInput")?.addEventListener("input", (e) => {
          d.z = e.target.value;
          markDirty();
        });
        form.querySelector("#msWifiYInput")?.addEventListener("input", (e) => {
          d.y = e.target.value;
          markDirty();
        });
        form.querySelector("#msWifiBssidInput")?.addEventListener("input", (e) => {
          d.bssid = e.target.value;
          markDirty();
        });
        form.querySelector("#msWifiNotesInput")?.addEventListener("input", (e) => {
          d.notes = e.target.value;
          markDirty();
        });
        form.querySelector("#msPickWifiPointBtn")?.addEventListener("click", () => {
          if (state.pickingPoint) {
            stopPointPicker();
            renderInspector();
          } else {
            startPointPicker((wx, wz) => {
              d.x = wx;
              d.z = wz;
              state.dirty = true;
              renderInspector();
            });
            renderInspector();
          }
        });

        body.appendChild(form);
      } else if (state.inspectorTab === "activity") {
        if (state.activityEvents === null && state.editingPoint) {
          const empty = document.createElement("div");
          empty.className = "ms-empty";
          empty.textContent = t("Loading activity history...", "Memuat riwayat aktivitas...");
          body.appendChild(empty);
          loadPointActivity(state.editingPoint.id);
        } else if (!state.activityEvents || !state.activityEvents.length) {
          const empty = document.createElement("div");
          empty.className = "ms-empty";
          empty.textContent = t("No audit activity recorded for this point yet.", "Belum ada aktivitas audit untuk titik ini.");
          body.appendChild(empty);
        } else {
          const list = document.createElement("div");
          list.style.cssText = "display:flex;flex-direction:column;gap:8px;";
          list.innerHTML = state.activityEvents
            .map(
              (ev) => `
              <div class="ms-card" style="padding:10px;">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                  <span class="ms-badge ms-badge-info" style="font-family:var(--font-mono);">${esc(ev.action)}</span>
                  <span style="font-size:11px;color:var(--text-muted);">${ev.created_at ? new Date(ev.created_at).toLocaleString() : ""}</span>
                </div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:6px;font-family:var(--font-mono);word-break:break-word;">${esc(JSON.stringify(ev.details || {}))}</div>
              </div>
            `
            )
            .join("");
          body.appendChild(list);
        }
      }

      const tabsHtml = state.isNew
        ? `<button type="button" class="ms-tab active" data-tab="general">${t("General", "Umum")}</button>`
        : `
          <button type="button" class="ms-tab ${state.inspectorTab === "general" ? "active" : ""}" data-tab="general">${t("General", "Umum")}</button>
          <button type="button" class="ms-tab ${state.inspectorTab === "activity" ? "active" : ""}" data-tab="activity">${t("Activity", "Aktivitas")}</button>
        `;

      const footerHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;">
            ${canWrite && !state.isNew ? `<button type="button" id="msWifiDeleteBtn" class="ms-btn ms-btn-sm ms-btn-danger">${t("Delete", "Hapus")}</button>` : ""}
            <span id="msWifiDirtyBadge" class="ms-badge ms-badge-warning" style="display:${state.dirty ? "inline-flex" : "none"};">${t("Unsaved", "Belum disimpan")}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" id="msWifiCancelBtn" class="ms-btn ms-btn-sm">${t("Cancel", "Batal")}</button>
            ${canWrite ? `<button type="button" id="msWifiSaveBtn" class="ms-btn ms-btn-sm ms-btn-primary">${state.isNew ? t("Save Point", "Simpan Titik") : t("Save Changes", "Simpan Perubahan")}</button>` : ""}
          </div>
        </div>
      `;

      dock.open({
        id: "wifi",
        title: state.isNew
          ? t("New Wi-Fi Survey Point", "Titik Survei Wi-Fi Baru")
          : `${state.editingPoint?.ssid || t("Wi-Fi Point", "Titik Wi-Fi")}`,
        icon: "📶",
        tabsHtml,
        contentNode: body,
        footerHtml,
      });

      dock.tabsEl?.querySelectorAll("[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.inspectorTab = btn.dataset.tab;
          renderInspector();
        });
      });

      dock.footEl?.querySelector("#msWifiDeleteBtn")?.addEventListener("click", () => deletePointWithUndo(state.editingPoint));
      dock.footEl?.querySelector("#msWifiCancelBtn")?.addEventListener("click", () => {
        stopPointPicker();
        state.view = "list";
        state.editingPoint = null;
        state.dirty = false;
        render();
      });
      dock.footEl?.querySelector("#msWifiSaveBtn")?.addEventListener("click", () => savePoint());
    }

    function render() {
      if (state.view === "inspector") {
        renderInspector();
      } else {
        renderList();
      }
    }

    const onWifiChanged = () => {
      if (state.view === "list") renderList();
    };
    const onSelectionChanged = (ev) => {
      const sel = ev?.detail;
      if (sel && (sel.kind === "wifi_point" || sel.type === "wifi_point") && sel.id) {
        const pts = window.monitsApi?.getWifiSurveyPoints?.() || [];
        const match = pts.find((p) => p.id === sel.id);
        if (match && state.view === "list") {
          renderList();
        }
      }
    };

    window.addEventListener("monits-wifi-survey-changed", onWifiChanged);
    window.addEventListener("monits-selection-changed", onSelectionChanged);

    render();

    return {
      reload: render,
      openNew: () => openPointInspector(null),
      openPoint: (pt) => openPointInspector(pt),
      destroy: () => {
        stopPointPicker();
        window.removeEventListener("monits-wifi-survey-changed", onWifiChanged);
        window.removeEventListener("monits-selection-changed", onSelectionChanged);
      },
    };
  }

  window.WifiSurveyUI = { mount, formatBandBadge };
})();
