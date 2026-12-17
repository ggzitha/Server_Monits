/**
 * security_console.js — Step 6 Unified Security Console (Camera Wall, Devices Table, Events & Docked Inspector)
 *
 * - Unified Design System components (ms-card, ms-tabs, ms-btn, ms-input, ms-select, ms-badge, DataTable, MonitsUI.toast/confirm).
 * - Four unified workspace tabs inside the single shell:
 *     1) Camera Wall (cctv): live auto-refreshing snapshot/stream grid + 3D cone/REC/Alert quick controls
 *     2) Devices Table (table): searchable, filterable (by device kind), sortable, paginated DataTable with bulk delete & Focus 3D
 *     3) Access & Sensors (access_sensors): live cards for Door Access / Fingerprint Readers & Motion / Contact Sensors
 *     4) Security Events (events): searchable DataTable of access & alert timeline with Acknowledge
 * - 3-Tab Docked Device Inspector inside `#monitsDock` (no inline forms or floating overlays):
 *     General (properties + live controls) | Stream & 3D Cone (live MJPEG/Snapshot preview, Frigate/go2rtc URL, X/Z/Y/FOV/Reach) | Activity
 * - Full CRUD with RBAC, AuditLog, Undo toasts, EN + ID, Dark (neon) & Light themes, live 3D sync.
 */
(function () {
  "use strict";

  const DEVICE_KINDS = [
    { value: "cctv", en: "CCTV Camera", id: "Kamera CCTV", icon: "📹" },
    { value: "fingerprint", en: "Biometric Fingerprint", id: "Sidik Jari Biometrik", icon: "🧬" },
    { value: "door_access", en: "Door Access Lock", id: "Kunci Akses Pintu", icon: "🚪" },
    { value: "motion", en: "Motion Sensor", id: "Sensor Gerak", icon: "📡" },
    { value: "contact", en: "Door / Rack Contact", id: "Kontak Pintu / Rak", icon: "🧲" },
  ];

  function kindMeta(k) {
    return DEVICE_KINDS.find((x) => x.value === k) || DEVICE_KINDS[0];
  }

  function injectSecurityStyles() {
    if (document.getElementById("monits-security-css")) return;
    const st = document.createElement("style");
    st.id = "monits-security-css";
    st.textContent = `
      .sec-shell { display: flex; flex-direction: column; gap: 14px; font-family: var(--font-sans); }
      .sec-alert-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        padding: 10px 14px; border-radius: var(--radius-md);
        background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.55);
        color: var(--text-main);
      }
      .sec-wall-grid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 14px;
      }
      .sec-cam-card {
        background: var(--bg-card); border: 1px solid var(--border-subtle);
        border-radius: var(--radius-lg); overflow: hidden; box-shadow: var(--card-shadow);
        display: flex; flex-direction: column;
        transition: border-color var(--motion-fast) var(--ease-out);
      }
      .sec-cam-card:hover { border-color: var(--border-color); }
      .sec-cam-card.alerting {
        border-color: rgba(239, 68, 68, 0.85);
        box-shadow: 0 0 18px rgba(239, 68, 68, 0.25);
      }
      .sec-cam-frame {
        position: relative; aspect-ratio: 16 / 9; background: #050b16; cursor: pointer; overflow: hidden;
      }
      .sec-cam-frame img, .sec-cam-frame video {
        width: 100%; height: 100%; object-fit: cover; display: block;
      }
      .sec-card-body { padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
      .sec-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
      @media (prefers-reduced-motion: reduce) {
        .sec-cam-card { transition: none !important; }
      }
    `;
    document.head.appendChild(st);
  }

  class SecurityConsoleController {
    constructor(container, opts = {}) {
      this.container = container;
      this.lang = (opts.lang || document.documentElement.lang || "en").startsWith("id") ? "id" : "en";
      this.isId = this.lang === "id";
      this.canWrite = opts.canWrite !== false;
      this.dock = opts.dock || window.MonitsShell?.dock || null;
      this.router = opts.router || window.MonitsRouter || null;
      this.UI = window.MonitsUI;
      this.esc = this.UI.esc;

      this.devices = [];
      this.events = [];
      this.activeTab = "wall"; // wall | table | access | events
      this.tick = Date.now();

      this.tableState = {
        searchQuery: "",
        kindFilter: "",
        sortKey: "name",
        sortDir: "asc",
        page: 1,
        selectedIds: new Set(),
      };
      this.eventsState = {
        searchQuery: "",
        severityFilter: "",
        page: 1,
      };

      // Docked inspector state
      this.inspOpen = false;
      this.inspIsNew = false;
      this.inspTab = "general"; // general | stream | activity
      this.inspDraft = null;
      this.inspDirty = false;
      this.inspUseLiveStream = false;
      this.inspActivity = null;

      injectSecurityStyles();

      this._onExternalChange = () => {
        if (!this.inspDirty) this.loadAll();
      };
      window.addEventListener("monits-security-changed", this._onExternalChange);
    }

    destroy() {
      window.removeEventListener("monits-security-changed", this._onExternalChange);
      if (this.dock?.isOpen?.()) this.dock.close();
    }

    t(en, id) {
      return this.isId ? id : en;
    }

    toast(msg, type = "info", extra = {}) {
      this.UI?.toast?.(msg, { type, ...extra });
    }

    getFloors() {
      return window.monitsApi?.getBuilding?.()?.floors || [{ id: "ground", name: "Ground Floor" }];
    }

    async syncScene() {
      try {
        await window.monitsApi?.refreshSecurityDevicesFromDb?.();
      } catch (_) {}
    }

    focusDeviceIn3D(dev) {
      if (!dev) return;
      if (this.dock?.isOpen?.()) this.dock.close();
      this.router?.navigate("/");
      setTimeout(() => {
        const v3d = document.querySelector("neonplan3d-panel")?.shadowRoot?.querySelector("fp3d-view3d, nf-view3d");
        if (v3d?.viewer) {
          if (dev.floor_id && typeof v3d.viewer.setFloor === "function") {
            v3d.viewer.setFloor(dev.floor_id);
          }
          if (typeof v3d.viewer.fit === "function") v3d.viewer.fit(0);
        }
      }, 250);
    }

    async loadAll() {
      try {
        const [dRes, eRes] = await Promise.all([
          fetch("/api/v1/security/devices"),
          fetch("/api/v1/security/events?limit=80"),
        ]);
        if (dRes.ok) {
          const d = await dRes.json();
          this.devices = d.devices || [];
        }
        if (eRes.ok) {
          const e = await eRes.json();
          this.events = e.events || [];
        }
        this.tick = Date.now();
        this.render();
        if (this.inspOpen && !this.inspIsNew && this.inspDraft?.id) {
          const fresh = this.devices.find((x) => x.id === this.inspDraft.id);
          if (fresh && !this.inspDirty) {
            this.inspDraft = { ...fresh };
            this.renderDeviceInspector();
          }
        }
      } catch (err) {
        this.toast(err.message || "Failed to load security devices", "error");
      }
    }

    async runAction(deviceId, action, extra = {}) {
      try {
        await this.UI.apiFetch(`/api/v1/security/devices/${encodeURIComponent(deviceId)}/action`, {
          method: "POST",
          body: { action, ...extra },
        });
        await this.loadAll();
        await this.syncScene();
      } catch (err) {
        this.toast(err.message, "error");
      }
    }

    async createDevice(payload) {
      try {
        const created = await this.UI.apiFetch("/api/v1/security/devices", {
          method: "POST",
          body: payload,
        });
        this.inspOpen = false;
        this.inspDirty = false;
        this.dock?.close?.();
        await this.loadAll();
        await this.syncScene();
        this.toast(this.t(`Added "${created.name}" & synced to 3D`, `"${created.name}" ditambahkan & disinkron ke 3D`), "ok");
        return created;
      } catch (err) {
        this.toast(err.message, "error");
        return null;
      }
    }

    async updateDevice(deviceId, payload) {
      try {
        const updated = await this.UI.apiFetch(`/api/v1/security/devices/${encodeURIComponent(deviceId)}`, {
          method: "PATCH",
          body: payload,
        });
        this.inspOpen = false;
        this.inspDirty = false;
        this.dock?.close?.();
        await this.loadAll();
        await this.syncScene();
        this.toast(this.t(`Saved "${updated.name}"`, `"${updated.name}" disimpan`), "ok");
        return updated;
      } catch (err) {
        this.toast(err.message, "error");
        return null;
      }
    }

    async deleteDeviceWithUndo(dev) {
      if (!dev) return;
      const ok = await this.UI.confirm({
        title: this.t("Delete Security Device", "Hapus Perangkat Keamanan"),
        message: this.t(
          `Delete "${dev.name}" (${dev.entity_id}) from DB and 3D floor plan?`,
          `Hapus "${dev.name}" (${dev.entity_id}) dari DB dan denah 3D?`
        ),
        confirmLabel: this.t("Delete", "Hapus"),
        danger: true,
      });
      if (!ok) return;
      const snap = { ...dev };
      try {
        await this.UI.apiFetch(`/api/v1/security/devices/${encodeURIComponent(dev.id)}`, { method: "DELETE" });
        this.inspOpen = false;
        this.dock?.close?.();
        this.tableState.selectedIds.delete(dev.id);
        await this.loadAll();
        await this.syncScene();
        this.toast(this.t(`Deleted "${snap.name}"`, `"${snap.name}" dihapus`), "ok", {
          undoLabel: this.t("Undo", "Urungkan"),
          onUndo: async () => {
            await this.createDevice({
              name: snap.name,
              device_kind: snap.device_kind,
              floor_id: snap.floor_id || "ground",
              pos_x: snap.pos_x,
              pos_z: snap.pos_z,
              pos_y: snap.pos_y,
              rotation: snap.rotation,
              fov_deg: snap.fov_deg,
              reach_m: snap.reach_m,
              cone_enabled: snap.cone_enabled,
              stream_url: snap.stream_url || "",
              snapshot_url: snap.snapshot_url || "",
              armed: snap.armed,
              notes: snap.notes || "",
            });
          },
        });
      } catch (err) {
        this.toast(err.message, "error");
      }
    }

    async bulkDeleteDevices(ids) {
      if (!ids.length) return;
      const ok = await this.UI.confirm({
        title: this.t("Bulk Delete Security Devices", "Hapus Perangkat Keamanan Massal"),
        message: this.t(`Delete ${ids.length} selected security device(s) from DB and 3D scene?`, `Hapus ${ids.length} perangkat keamanan terpilih dari DB dan denah 3D?`),
        confirmLabel: this.t("Delete Selected", "Hapus Terpilih"),
        danger: true,
      });
      if (!ok) return;
      try {
        const res = await this.UI.apiFetch("/api/v1/security/devices/bulk-delete", {
          method: "POST",
          body: { device_ids: ids },
        });
        this.tableState.selectedIds.clear();
        this.dock?.close?.();
        await this.loadAll();
        await this.syncScene();
        this.toast(this.t(`Deleted ${res.deleted || ids.length} device(s)`, `${res.deleted || ids.length} perangkat dihapus`), "ok");
      } catch (err) {
        this.toast(err.message, "error");
      }
    }

    async ackEvent(eventId) {
      try {
        await this.UI.apiFetch(`/api/v1/security/events/${encodeURIComponent(eventId)}/ack`, { method: "POST" });
        await this.loadAll();
      } catch (err) {
        this.toast(err.message, "error");
      }
    }

    // ── Docked 3-Tab Security Device Inspector (#monitsDock) ────────────────

    openDeviceInspector(dev = null, initialTab = "general") {
      if (!this.dock) return;
      const floors = this.getFloors();
      this.inspOpen = true;
      this.inspIsNew = !dev;
      this.inspTab = initialTab;
      this.inspDirty = false;
      this.inspUseLiveStream = false;
      this.inspActivity = null;
      this.inspDraft = dev
        ? { ...dev }
        : {
            id: "",
            name: "",
            device_kind: "cctv",
            floor_id: floors[0]?.id || "ground",
            pos_x: 5.0,
            pos_z: 3.0,
            pos_y: 2.8,
            rotation: 180,
            fov_deg: 75,
            reach_m: 7.0,
            cone_enabled: true,
            stream_url: "",
            snapshot_url: "",
            armed: true,
            notes: "",
          };
      this.renderDeviceInspector();
      if (initialTab === "activity" && dev?.id) this.loadDeviceActivity(dev.id);
    }

    async loadDeviceActivity(deviceId) {
      try {
        const res = await this.UI.apiFetch(`/api/v1/security/devices/${encodeURIComponent(deviceId)}/activity`);
        this.inspActivity = res.events || [];
      } catch (_) {
        this.inspActivity = [];
      }
      if (this.inspOpen && this.inspDraft?.id === deviceId) this.renderDeviceInspector();
    }

    renderDeviceInspector() {
      if (!this.dock || !this.inspDraft) return;
      const esc = this.esc;
      const d = this.inspDraft;
      const floors = this.getFloors();
      const isCam = d.device_kind === "cctv";
      const hasCone = d.device_kind === "cctv" || d.device_kind === "motion";

      const tabs = [
        { id: "general", label: this.t("General", "Umum") },
        { id: "stream", label: isCam ? this.t("Live & 3D Cone", "Siaran & 3D Cone") : this.t("3D Position", "Posisi 3D") },
        ...(!this.inspIsNew ? [{ id: "activity", label: this.t("Activity", "Aktivitas") }] : []),
      ];

      let bodyHtml = "";
      if (this.inspTab === "general") {
        let quickActionsHtml = "";
        if (!this.inspIsNew && this.canWrite) {
          if (isCam) {
            quickActionsHtml = `
              <button type="button" class="ms-btn ms-btn-sm ${d.cone_enabled ? "ms-btn-primary" : ""}" data-insp-act="toggle_cone">🔦 ${d.cone_enabled ? "3D Cone ON" : "3D Cone OFF"}</button>
              <button type="button" class="ms-btn ms-btn-sm" data-insp-act="toggle_recording">${d.state === "recording" ? "⏹ Idle" : "● REC"}</button>
              <button type="button" class="ms-btn ms-btn-sm ${d.alert_active ? "ms-btn-primary" : "ms-btn-danger"}" data-insp-act="${d.alert_active ? "ack_alert" : "trigger_alert"}">${d.alert_active ? "✓ Ack Alert" : "⚠ Test Alert"}</button>
            `;
          } else if (d.device_kind === "door_access" || d.device_kind === "fingerprint") {
            const locked = d.state === "locked";
            quickActionsHtml = `
              <button type="button" class="ms-btn ms-btn-sm" data-insp-act="${locked ? "unlock" : "lock"}">${locked ? "🔓 Unlock" : "🔒 Lock"}</button>
              <button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-insp-act="grant_access">👆 Grant</button>
              <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-insp-act="deny_access">⛔ Deny</button>
            `;
          } else {
            const trig = d.state === "detected" || d.state === "open";
            const isMotion = d.device_kind === "motion";
            quickActionsHtml = `
              <button type="button" class="ms-btn ms-btn-sm ${d.armed ? "ms-btn-primary" : ""}" data-insp-act="toggle_arm">${d.armed ? "🛡️ Armed" : "Disarmed"}</button>
              <button type="button" class="ms-btn ms-btn-sm" data-insp-act="${isMotion ? (trig ? "clear_motion" : "trigger_motion") : (trig ? "close_door" : "open_door")}">${trig ? "✓ Clear" : (isMotion ? "⚡ Trigger Motion" : "🚪 Open Door")}</button>
            `;
          }
        }

        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${this.inspDirty ? `<span class="ms-badge ms-badge-amber" style="align-self:flex-start;">${this.t("Unsaved changes", "Belum disimpan")}</span>` : ""}
            ${quickActionsHtml ? `<div style="display:flex;gap:6px;flex-wrap:wrap;padding:8px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);">${quickActionsHtml}</div>` : ""}
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Device Name", "Nama Perangkat")}</label>
              <input id="secEdName" class="ms-input" data-sf="name" value="${esc(d.name)}" placeholder="e.g. CCTV Main Lobby" ${!this.canWrite ? "disabled" : ""}>
            </div>
            ${
              this.inspIsNew
                ? `
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Device Type", "Tipe Perangkat")}</label>
                <select id="secNewKind" class="ms-select" data-sf="device_kind" ${!this.canWrite ? "disabled" : ""}>
                  ${DEVICE_KINDS.map((k) => `<option value="${k.value}" ${d.device_kind === k.value ? "selected" : ""}>${k.icon} ${esc(this.isId ? k.id : k.en)}</option>`).join("")}
                </select>
              </div>`
                : `<div style="font-size:12px;color:var(--text-muted);">${kindMeta(d.device_kind).icon} <span class="ms-code">${esc(d.entity_id)}</span> · <span class="ms-badge ${d.alert_active ? "ms-badge-red" : "ms-badge-cyan"}">${esc(d.state)}</span></div>`
            }
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Floor", "Lantai")}</label>
                <select id="secEdFloor" class="ms-select" data-sf="floor_id" ${!this.canWrite ? "disabled" : ""}>
                  ${floors.map((f) => `<option value="${esc(f.id)}" ${d.floor_id === f.id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
                </select>
              </div>
              <div class="ms-field" style="justify-content:flex-end;">
                <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;min-height:36px;">
                  <input type="checkbox" data-sfb="armed" ${d.armed ? "checked" : ""} ${!this.canWrite ? "disabled" : ""}>
                  <span>🛡️ ${this.t("Armed", "Aktif / Siaga")}</span>
                </label>
              </div>
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${this.t("Notes", "Catatan")}</label>
              <textarea id="secEdNotes" rows="3" class="ms-textarea" data-sf="notes" ${!this.canWrite ? "disabled" : ""}>${esc(d.notes)}</textarea>
            </div>
          </div>
        `;
      } else if (this.inspTab === "stream") {
        const previewSrc = !this.inspIsNew && isCam
          ? (this.inspUseLiveStream && d.stream_url ? `${d.stream_endpoint}?t=${this.tick}` : `${d.snapshot_endpoint}?t=${this.tick}`)
          : "";
        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${
              previewSrc
                ? `
              <div style="border:1px solid var(--border-subtle);border-radius:var(--radius-md);overflow:hidden;background:#050b16;">
                <div style="aspect-ratio:16/9;position:relative;">
                  <img src="${esc(previewSrc)}" alt="${esc(d.name)}" style="width:100%;height:100%;object-fit:contain;display:block;">
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;background:var(--bg-surface-elevated);border-top:1px solid var(--border-subtle);">
                  <span style="font-size:11.5px;color:var(--text-muted);">${this.inspUseLiveStream && d.stream_url ? "● Live MJPEG Stream" : "🖼️ Live Snapshot"}</span>
                  <div style="display:flex;gap:6px;">
                    ${d.stream_url ? `<button type="button" class="ms-btn ms-btn-sm ${this.inspUseLiveStream ? "ms-btn-primary" : ""}" id="secToggleStreamMode">${this.inspUseLiveStream ? "Snapshot" : "● Live Stream"}</button>` : ""}
                    <button type="button" class="ms-btn ms-btn-sm" id="secRefreshPreview">🔄</button>
                  </div>
                </div>
              </div>`
                : ""
            }
            ${
              isCam
                ? `
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Frigate / go2rtc / MJPEG / RTSP Stream URL", "URL Stream Frigate / go2rtc / MJPEG / RTSP")}</label>
                <input id="secEdStream" class="ms-input ms-code" data-sf="stream_url" value="${esc(d.stream_url)}" placeholder="https://frigate/api/go2rtc/streams/cam or rtsp://..." ${!this.canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${this.t("Snapshot URL (Optional — auto-derived from Frigate/go2rtc)", "URL Snapshot (Opsional)")}</label>
                <input id="secEdSnap" class="ms-input ms-code" data-sf="snapshot_url" value="${esc(d.snapshot_url)}" placeholder="https://frigate/api/cam/latest.jpg" ${!this.canWrite ? "disabled" : ""}>
              </div>`
                : ""
            }
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field"><label class="ms-field-label">X (m)</label><input id="secEdX" type="number" step="0.1" class="ms-input" data-sf="pos_x" value="${esc(d.pos_x)}" ${!this.canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Z (m)</label><input id="secEdZ" type="number" step="0.1" class="ms-input" data-sf="pos_z" value="${esc(d.pos_z)}" ${!this.canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Height Y (m)</label><input id="secEdY" type="number" step="0.1" class="ms-input" data-sf="pos_y" value="${esc(d.pos_y)}" ${!this.canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">${this.t("Rotation (°)", "Rotasi (°)")}</label><input id="secEdRot" type="number" step="5" class="ms-input" data-sf="rotation" value="${esc(d.rotation)}" ${!this.canWrite ? "disabled" : ""}></div>
            </div>
            ${
              hasCone
                ? `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;padding-top:8px;border-top:1px solid var(--border-subtle);">
                <div class="ms-field"><label class="ms-field-label">FOV (°)</label><input id="secEdFov" type="number" step="5" min="0" max="180" class="ms-input" data-sf="fov_deg" value="${esc(d.fov_deg)}" ${!this.canWrite ? "disabled" : ""}></div>
                <div class="ms-field"><label class="ms-field-label">${this.t("Reach (m)", "Jangkauan (m)")}</label><input id="secEdReach" type="number" step="0.5" min="0" max="50" class="ms-input" data-sf="reach_m" value="${esc(d.reach_m)}" ${!this.canWrite ? "disabled" : ""}></div>
              </div>
              <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
                <input type="checkbox" data-sfb="cone_enabled" ${d.cone_enabled ? "checked" : ""} ${!this.canWrite ? "disabled" : ""}>
                <span>🔦 ${this.t("Show 3D FOV Coverage Cone", "Tampilkan Kerucut Jangkauan 3D")}</span>
              </label>`
                : ""
            }
          </div>
        `;
      } else {
        if (this.inspActivity === null) {
          bodyHtml = `<div class="ms-skeleton" style="height:100px;"></div>`;
        } else if (!this.inspActivity.length) {
          bodyHtml = `<div class="ms-empty">${this.t("No security events or audit logs recorded for this device.", "Belum ada kejadian atau log audit untuk perangkat ini.")}</div>`;
        } else {
          bodyHtml = `<div style="display:flex;flex-direction:column;gap:8px;">
            ${this.inspActivity
              .map(
                (ev) => `
              <div style="padding:8px 10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);font-size:12.5px;">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
                  <span class="ms-badge ${ev.severity === "critical" ? "ms-badge-red" : ev.severity === "warning" ? "ms-badge-amber" : "ms-badge-cyan"}">${esc(ev.status)}</span>
                  <span class="ms-code" style="font-size:11px;color:var(--text-dim);">${ev.timestamp ? esc(new Date(ev.timestamp).toLocaleString()) : "—"}</span>
                </div>
                <div>${esc(ev.summary)}</div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${esc(ev.actor)}</div>
              </div>`
              )
              .join("")}
          </div>`;
        }
      }

      this.dock.open({
        id: "security_inspector",
        title: this.inspIsNew ? this.t("New Security Device", "Perangkat Keamanan Baru") : d.name,
        icon: kindMeta(d.device_kind).icon,
        tabsHtml: tabs.map((tb) => `<button type="button" class="ms-tab ${this.inspTab === tb.id ? "active" : ""}" data-sectab="${tb.id}">${esc(tb.label)}</button>`).join(""),
        contentHtml: bodyHtml,
        footerHtml: `
          ${!this.inspIsNew ? `<button type="button" class="ms-btn ms-btn-sm" id="secInspFocus3d" title="Jump to device in 3D">🎯 3D</button>` : ""}
          ${!this.inspIsNew && this.canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="secInspDel" style="margin-right:auto;">🗑️ ${this.t("Delete", "Hapus")}</button>` : ""}
          <button type="button" class="ms-btn" id="secCancelEdit">${this.t("Cancel", "Batal")}</button>
          ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="secSubmitEdit">💾 ${this.inspIsNew ? this.t("Create & Place", "Buat & Tempatkan") : this.t("Save", "Simpan")}</button>` : ""}
        `,
        onClose: () => {
          this.inspOpen = false;
          this.inspDirty = false;
        },
      });

      this.dock.tabsEl.querySelectorAll("[data-sectab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.inspTab = btn.dataset.sectab;
          if (this.inspTab === "activity" && this.inspActivity === null && d.id) {
            this.loadDeviceActivity(d.id);
          }
          this.renderDeviceInspector();
        });
      });

      this.dock.bodyEl.querySelectorAll("[data-insp-act]").forEach((btn) => {
        btn.addEventListener("click", () => this.runAction(d.id, btn.dataset.inspAct));
      });
      this.dock.bodyEl.querySelector("#secToggleStreamMode")?.addEventListener("click", () => {
        this.inspUseLiveStream = !this.inspUseLiveStream;
        this.tick = Date.now();
        this.renderDeviceInspector();
      });
      this.dock.bodyEl.querySelector("#secRefreshPreview")?.addEventListener("click", () => {
        this.tick = Date.now();
        this.renderDeviceInspector();
      });
      this.dock.bodyEl.querySelectorAll("[data-sf]").forEach((inp) => {
        const sync = () => {
          this.inspDraft[inp.dataset.sf] = inp.value;
          this.inspDirty = true;
          if (inp.dataset.sf === "device_kind") this.renderDeviceInspector();
        };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      this.dock.bodyEl.querySelectorAll("[data-sfb]").forEach((cb) => {
        cb.addEventListener("change", () => {
          this.inspDraft[cb.dataset.sfb] = cb.checked;
          this.inspDirty = true;
        });
      });

      this.dock.footEl.querySelector("#secInspFocus3d")?.addEventListener("click", () => this.focusDeviceIn3D(d));
      this.dock.footEl.querySelector("#secInspDel")?.addEventListener("click", () => this.deleteDeviceWithUndo(d));
      this.dock.footEl.querySelector("#secCancelEdit")?.addEventListener("click", () => this.dock.close());
      this.dock.footEl.querySelector("#secSubmitEdit")?.addEventListener("click", () => {
        const name = String(this.inspDraft.name || "").trim();
        if (!name) {
          this.toast(this.t("Device name is required", "Nama perangkat wajib diisi"), "error");
          return;
        }
        const payload = {
          name,
          floor_id: this.inspDraft.floor_id || "ground",
          pos_x: Number(this.inspDraft.pos_x ?? 3.0),
          pos_z: Number(this.inspDraft.pos_z ?? 2.0),
          pos_y: Number(this.inspDraft.pos_y ?? 2.8),
          rotation: Number(this.inspDraft.rotation ?? 180),
          fov_deg: Number(this.inspDraft.fov_deg ?? 75),
          reach_m: Number(this.inspDraft.reach_m ?? 7.0),
          cone_enabled: Boolean(this.inspDraft.cone_enabled),
          stream_url: String(this.inspDraft.stream_url || "").trim(),
          snapshot_url: String(this.inspDraft.snapshot_url || "").trim(),
          armed: Boolean(this.inspDraft.armed),
          notes: this.inspDraft.notes || "",
        };
        if (this.inspIsNew) {
          payload.device_kind = this.inspDraft.device_kind || "cctv";
          this.createDevice(payload);
        } else {
          this.updateDevice(d.id, payload);
        }
      });
    }

    // ── Workspace Render ────────────────────────────────────────────────────

    render() {
      const esc = this.esc;
      const cams = this.devices.filter((d) => d.device_kind === "cctv");
      const access = this.devices.filter((d) => d.device_kind === "door_access" || d.device_kind === "fingerprint");
      const sensors = this.devices.filter((d) => d.device_kind === "motion" || d.device_kind === "contact");
      const alerts = this.devices.filter((d) => d.alert_active);

      const alertBannerHtml = alerts.length
        ? `
          <div class="sec-alert-bar" id="secActiveAlertBanner">
            <div>
              <strong>🚨 ${alerts.length} ${this.t("Active Security Alert(s)", "Peringatan Keamanan Aktif")}:</strong>
              ${alerts.map((a) => `<span style="margin-left:8px;">${esc(a.name)} — ${esc(a.alert_message || a.state)}</span>`).join(" · ")}
            </div>
            ${this.canWrite ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">${alerts.map((a) => `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-sec-act="ack_alert" data-dev-id="${esc(a.id)}">✓ ${this.t("Acknowledge", "Konfirmasi")} ${esc(a.name)}</button>`).join("")}</div>` : ""}
          </div>
        `
        : "";

      const headerHtml = `
        <div class="ms-page-head">
          <div>
            <h2 class="ms-page-title">🛡️ ${this.t("Security", "Keamanan")}</h2>
            <p class="ms-page-sub">${this.t("CCTV Camera Wall, Biometric Door Access, Motion & Contact Sensors, 3D FOV Cones & Alert Timeline.", "Dinding Kamera CCTV, Akses Pintu Biometrik, Sensor Gerak & Kontak, Kerucut 3D & Linimasa Peringatan.")}</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="ms-btn ms-btn-sm" id="secRefreshWall">🔄 ${this.t("Refresh", "Segarkan")}</button>
            ${this.canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="secBtnToggleAdd">+ ${this.t("New Security Device", "Perangkat Baru")}</button>` : ""}
          </div>
        </div>
        ${alertBannerHtml}
        <div class="ms-tabs">
          <button type="button" class="ms-tab ${this.activeTab === "wall" ? "active" : ""}" data-sec-tab="wall">📹 ${this.t("Camera Wall", "Dinding CCTV")} (${cams.length})</button>
          <button type="button" class="ms-tab ${this.activeTab === "table" ? "active" : ""}" data-sec-tab="table">📋 ${this.t("All Devices", "Semua Perangkat")} (${this.devices.length})</button>
          <button type="button" class="ms-tab ${this.activeTab === "access" ? "active" : ""}" data-sec-tab="access">🔐 ${this.t("Access & Sensors", "Akses & Sensor")} (${access.length + sensors.length})</button>
          <button type="button" class="ms-tab ${this.activeTab === "events" ? "active" : ""}" data-sec-tab="events">🕒 ${this.t("Events", "Riwayat")} (${this.events.length})</button>
        </div>
      `;

      let tabBodyHtml = "";
      if (this.activeTab === "wall") {
        tabBodyHtml = cams.length
          ? `<div class="sec-wall-grid">
              ${cams
                .map((c) => {
                  const src = `${c.snapshot_endpoint}?t=${this.tick}`;
                  const badgeCls = c.alert_active ? "ms-badge-red" : (c.state === "recording" ? "ms-badge-green" : "ms-badge-cyan");
                  return `
                  <div class="sec-cam-card ${c.alert_active ? "alerting" : ""}">
                    <div class="sec-cam-frame" data-open-cam="${esc(c.id)}" title="${this.t("Click to open live stream in dock", "Klik untuk buka siaran di dock")}">
                      <img src="${esc(src)}" alt="${esc(c.name)}" />
                    </div>
                    <div class="sec-card-body">
                      <div class="sec-row">
                        <strong style="font-size:13.5px;">${esc(c.name)}</strong>
                        <span class="ms-badge ${badgeCls}">${c.alert_active ? "ALERT" : esc(c.state.toUpperCase())}</span>
                      </div>
                      <div style="font-size:12px;color:var(--text-muted);">
                        <span class="ms-code">${esc(c.entity_id)}</span> · FOV ${c.fov_deg}° · ${c.reach_m}m
                        ${c.stream_url ? `<div style="color:var(--accent-cyan);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(c.stream_url)}">🔗 ${esc(c.stream_url)}</div>` : ""}
                      </div>
                      <div class="sec-row">
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                          ${
                            this.canWrite
                              ? `
                            <button type="button" class="ms-btn ms-btn-sm ${c.cone_enabled ? "ms-btn-primary" : ""}" data-sec-act="toggle_cone" data-dev-id="${esc(c.id)}">🔦 Cone</button>
                            <button type="button" class="ms-btn ms-btn-sm" data-sec-act="toggle_recording" data-dev-id="${esc(c.id)}">${c.state === "recording" ? "⏹ Idle" : "● REC"}</button>
                            <button type="button" class="ms-btn ms-btn-sm ${c.alert_active ? "ms-btn-primary" : "ms-btn-danger"}" data-sec-act="${c.alert_active ? "ack_alert" : "trigger_alert"}" data-dev-id="${esc(c.id)}">${c.alert_active ? "✓ Clear" : "⚠ Alert"}</button>
                          `
                              : ""
                          }
                        </div>
                        <div style="display:flex;gap:4px;">
                          <button type="button" class="ms-btn ms-btn-sm" data-focus-dev="${esc(c.id)}" title="Focus in 3D">🎯</button>
                          <button type="button" class="ms-btn ms-btn-sm" data-edit-dev="${esc(c.id)}">${this.canWrite ? this.t("Edit", "Ubah") : this.t("Inspect", "Detail")}</button>
                        </div>
                      </div>
                    </div>
                  </div>`;
                })
                .join("")}
            </div>`
          : `<div class="ms-card"><div class="ms-empty">${this.t("No CCTV cameras configured yet.", "Belum ada kamera CCTV.")}</div></div>`;
      } else if (this.activeTab === "access") {
        tabBodyHtml = `
          <div class="ms-card">
            <div class="ms-section-title">🔐 ${this.t("Door Access & Biometric Fingerprint Readers", "Akses Pintu & Pembaca Sidik Jari")} (${access.length})</div>
            <div class="sec-wall-grid">
              ${access
                .map((d) => {
                  const locked = d.state === "locked";
                  const badgeCls = d.alert_active ? "ms-badge-red" : (locked ? "ms-badge-green" : "ms-badge-amber");
                  return `
                  <div class="sec-cam-card ${d.alert_active ? "alerting" : ""}">
                    <div class="sec-card-body">
                      <div class="sec-row">
                        <strong>${kindMeta(d.device_kind).icon} ${esc(d.name)}</strong>
                        <span class="ms-badge ${badgeCls}">${d.alert_active ? "ALERT" : esc(d.state.toUpperCase())}</span>
                      </div>
                      <div style="font-size:12px;color:var(--text-muted);"><span class="ms-code">${esc(d.entity_id)}</span> · ${esc(d.floor_id)} · (${d.pos_x}m, ${d.pos_z}m)</div>
                      <div class="sec-row">
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                          ${
                            this.canWrite
                              ? `
                            <button type="button" class="ms-btn ms-btn-sm" data-sec-act="${locked ? "unlock" : "lock"}" data-dev-id="${esc(d.id)}">${locked ? "🔓 Unlock" : "🔒 Lock"}</button>
                            <button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-sec-act="grant_access" data-dev-id="${esc(d.id)}">👆 Grant</button>
                            <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-sec-act="deny_access" data-dev-id="${esc(d.id)}">⛔ Deny</button>
                          `
                              : ""
                          }
                        </div>
                        <button type="button" class="ms-btn ms-btn-sm" data-edit-dev="${esc(d.id)}">${this.canWrite ? "Edit" : "Info"}</button>
                      </div>
                    </div>
                  </div>`;
                })
                .join("")}
            </div>
          </div>
          <div class="ms-card">
            <div class="ms-section-title">📡 ${this.t("Motion & Door/Rack Contact Sensors", "Sensor Gerak & Kontak Pintu/Rak")} (${sensors.length})</div>
            <div class="sec-wall-grid">
              ${sensors
                .map((d) => {
                  const isMotion = d.device_kind === "motion";
                  const trig = d.state === "detected" || d.state === "open";
                  const badgeCls = d.alert_active ? "ms-badge-red" : (trig ? "ms-badge-amber" : "ms-badge-green");
                  return `
                  <div class="sec-cam-card ${d.alert_active ? "alerting" : ""}">
                    <div class="sec-card-body">
                      <div class="sec-row">
                        <strong>${kindMeta(d.device_kind).icon} ${esc(d.name)}</strong>
                        <span class="ms-badge ${badgeCls}">${esc(d.state.toUpperCase())}</span>
                      </div>
                      <div style="font-size:12px;color:var(--text-muted);">${esc(d.entity_id)} · ${d.armed ? "🛡️ Armed" : "Disarmed"}${isMotion ? ` · ${d.fov_deg}° / ${d.reach_m}m` : ""}</div>
                      <div class="sec-row">
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                          ${
                            this.canWrite
                              ? `
                            <button type="button" class="ms-btn ms-btn-sm ${d.armed ? "ms-btn-primary" : ""}" data-sec-act="toggle_arm" data-dev-id="${esc(d.id)}">${d.armed ? "🛡️ Armed" : "Disarmed"}</button>
                            <button type="button" class="ms-btn ms-btn-sm" data-sec-act="${isMotion ? (trig ? "clear_motion" : "trigger_motion") : (trig ? "close_door" : "open_door")}" data-dev-id="${esc(d.id)}">${trig ? "✓ Clear" : (isMotion ? "⚡ Trigger" : "🚪 Open")}</button>
                          `
                              : ""
                          }
                        </div>
                        <button type="button" class="ms-btn ms-btn-sm" data-edit-dev="${esc(d.id)}">${this.canWrite ? "Edit" : "Info"}</button>
                      </div>
                    </div>
                  </div>`;
                })
                .join("")}
            </div>
          </div>
        `;
      } else if (this.activeTab === "table") {
        tabBodyHtml = `<div class="ms-card" id="secTableHost"></div>`;
      } else {
        tabBodyHtml = `<div class="ms-card" id="secEventsHost"></div>`;
      }

      this.container.innerHTML = `<div class="sec-shell">${headerHtml}${tabBodyHtml}</div>`;

      if (this.activeTab === "table") this.renderDevicesTable(this.container.querySelector("#secTableHost"));
      if (this.activeTab === "events") this.renderEventsTable(this.container.querySelector("#secEventsHost"));
      this.bindEvents();
    }

    renderDevicesTable(host) {
      const esc = this.esc;
      const filtered = this.devices.filter((d) => !this.tableState.kindFilter || d.device_kind === this.tableState.kindFilter);
      const bulkHtml =
        this.canWrite && this.tableState.selectedIds.size > 0
          ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="secBulkDelBtn">🗑️ ${this.t("Delete", "Hapus")} (${this.tableState.selectedIds.size})</button>`
          : "";

      this.UI.renderDataTable(host, {
        rows: filtered,
        rowKey: (d) => d.id,
        selectable: this.canWrite,
        selectedIds: this.tableState.selectedIds,
        searchQuery: this.tableState.searchQuery,
        sortKey: this.tableState.sortKey,
        sortDir: this.tableState.sortDir,
        page: this.tableState.page,
        pageSize: 20,
        searchPlaceholder: this.t("Search cameras, locks, sensors...", "Cari kamera, kunci, sensor..."),
        toolbarExtraHtml: `
          ${bulkHtml}
          <select class="ms-select" id="secKindFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12.5px;">
            <option value="">${this.t("Type: All", "Tipe: Semua")}</option>
            ${DEVICE_KINDS.map((k) => `<option value="${k.value}" ${this.tableState.kindFilter === k.value ? "selected" : ""}>${esc(this.isId ? k.id : k.en)}</option>`).join("")}
          </select>
        `,
        columns: [
          {
            key: "name",
            label: this.t("Device", "Perangkat"),
            sortable: true,
            searchValue: (d) => `${d.name} ${d.entity_id} ${d.device_kind} ${d.floor_id}`,
            render: (d) => `
              <div><strong>${kindMeta(d.device_kind).icon} ${esc(d.name)}</strong></div>
              <div style="font-size:11.5px;color:var(--text-muted);"><span class="ms-code">${esc(d.entity_id)}</span> · ${esc(d.floor_id)}</div>
            `,
          },
          {
            key: "device_kind",
            label: this.t("Type", "Tipe"),
            sortable: true,
            render: (d) => `<span class="ms-badge ms-badge-muted">${esc(this.isId ? kindMeta(d.device_kind).id : kindMeta(d.device_kind).en)}</span>`,
          },
          {
            key: "state",
            label: this.t("Status", "Status"),
            sortable: true,
            render: (d) =>
              `<span class="ms-badge ${d.alert_active ? "ms-badge-red" : d.state === "recording" || d.state === "locked" || d.state === "clear" || d.state === "closed" ? "ms-badge-green" : "ms-badge-amber"}">${d.alert_active ? "ALERT" : esc(d.state.toUpperCase())}</span>`,
          },
          {
            key: "pos_x",
            label: this.t("3D Pos", "Posisi 3D"),
            render: (d) => `<span class="ms-code" style="font-size:11.5px;">(${d.pos_x}, ${d.pos_z}, Y=${d.pos_y})</span>`,
          },
          {
            key: "_act",
            label: "",
            render: (d) => `
              <div style="display:flex;gap:5px;justify-content:flex-end;">
                <button type="button" class="ms-btn ms-btn-sm" data-focus-dev="${esc(d.id)}" title="Focus in 3D">🎯 3D</button>
                <button type="button" class="ms-btn ms-btn-sm" data-edit-dev="${esc(d.id)}">${this.canWrite ? this.t("Edit", "Ubah") : this.t("Inspect", "Detail")}</button>
              </div>`,
          },
        ],
        onRowClick: (d) => this.openDeviceInspector(d, d.device_kind === "cctv" ? "stream" : "general"),
        onStateChange: (patch) => {
          const wasFocused = document.activeElement?.matches?.("[data-ms-table-search]");
          const caret = wasFocused ? document.activeElement.selectionStart : null;
          Object.assign(this.tableState, patch);
          this.render();
          if (wasFocused) {
            const inp = this.container.querySelector("[data-ms-table-search]");
            if (inp) { inp.focus(); if (caret != null) inp.setSelectionRange(caret, caret); }
          }
        },
      });

      host.querySelector("#secKindFilter")?.addEventListener("change", (e) => {
        this.tableState.kindFilter = e.target.value;
        this.tableState.page = 1;
        this.render();
      });
      host.querySelector("#secBulkDelBtn")?.addEventListener("click", () => {
        this.bulkDeleteDevices([...this.tableState.selectedIds]);
      });
    }

    renderEventsTable(host) {
      const esc = this.esc;
      const filtered = this.events.filter((e) => !this.eventsState.severityFilter || e.severity === this.eventsState.severityFilter);
      this.UI.renderDataTable(host, {
        rows: filtered,
        rowKey: (e) => e.id,
        searchQuery: this.eventsState.searchQuery,
        page: this.eventsState.page,
        pageSize: 20,
        searchPlaceholder: this.t("Search events, devices, actors...", "Cari kejadian, perangkat, pelaku..."),
        toolbarExtraHtml: `
          <select class="ms-select" id="secEvSevFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12.5px;">
            <option value="">Severity: All</option>
            <option value="critical" ${this.eventsState.severityFilter === "critical" ? "selected" : ""}>Critical</option>
            <option value="warning" ${this.eventsState.severityFilter === "warning" ? "selected" : ""}>Warning</option>
            <option value="info" ${this.eventsState.severityFilter === "info" ? "selected" : ""}>Info</option>
          </select>
        `,
        columns: [
          {
            key: "created_at",
            label: this.t("Time", "Waktu"),
            render: (ev) => `<span class="ms-code" style="font-size:11.5px;color:var(--text-muted);">${ev.created_at ? esc(new Date(ev.created_at).toLocaleString()) : "—"}</span>`,
          },
          {
            key: "device_name",
            label: this.t("Device", "Perangkat"),
            searchValue: (ev) => `${ev.device_name} ${ev.event_type} ${ev.actor} ${ev.message}`,
            render: (ev) => `<strong>${esc(ev.device_name)}</strong>`,
          },
          {
            key: "event_type",
            label: this.t("Event", "Kejadian"),
            render: (ev) => `<span class="ms-badge ${ev.severity === "critical" ? "ms-badge-red" : ev.severity === "warning" ? "ms-badge-amber" : "ms-badge-cyan"}">${esc(ev.event_type)}</span>`,
          },
          { key: "actor", label: this.t("Actor", "Pelaku") },
          { key: "message", label: this.t("Message", "Pesan") },
          {
            key: "_act",
            label: "",
            render: (ev) =>
              !ev.acknowledged && this.canWrite
                ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-ack-ev="${esc(ev.id)}">✓ Ack</button>`
                : ev.acknowledged
                ? `<span class="ms-badge ms-badge-green">✓ Ack</span>`
                : "",
          },
        ],
        onStateChange: (p) => { Object.assign(this.eventsState, p); this.render(); },
      });

      host.querySelector("#secEvSevFilter")?.addEventListener("change", (e) => {
        this.eventsState.severityFilter = e.target.value;
        this.eventsState.page = 1;
        this.render();
      });
    }

    bindEvents() {
      const root = this.container;
      root.querySelectorAll("[data-sec-tab]").forEach((b) => {
        b.addEventListener("click", () => {
          this.activeTab = b.dataset.secTab;
          this.render();
        });
      });
      root.querySelector("#secBtnToggleAdd")?.addEventListener("click", () => this.openDeviceInspector(null, "general"));
      root.querySelector("#secRefreshWall")?.addEventListener("click", () => this.loadAll());
      root.querySelectorAll("[data-sec-act]").forEach((b) => {
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          this.runAction(b.dataset.devId, b.dataset.secAct);
        });
      });
      root.querySelectorAll("[data-edit-dev]").forEach((b) => {
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          const d = this.devices.find((x) => x.id === b.dataset.editDev);
          if (d) this.openDeviceInspector(d, "general");
        });
      });
      root.querySelectorAll("[data-open-cam]").forEach((el) => {
        el.addEventListener("click", () => {
          const d = this.devices.find((x) => x.id === el.dataset.openCam);
          if (d) this.openDeviceInspector(d, "stream");
        });
      });
      root.querySelectorAll("[data-focus-dev]").forEach((b) => {
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          const d = this.devices.find((x) => x.id === b.dataset.focusDev);
          if (d) this.focusDeviceIn3D(d);
        });
      });
      root.querySelectorAll("[data-ack-ev]").forEach((b) => {
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          this.ackEvent(b.dataset.ackEv);
        });
      });
    }
  }

  window.SecurityConsoleUI = {
    mount(container, opts) {
      const ctrl = new SecurityConsoleController(container, opts);
      ctrl.loadAll();
      return ctrl;
    },
  };
})();
