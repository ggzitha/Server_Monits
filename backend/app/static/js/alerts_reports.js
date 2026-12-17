/**
 * alerts_reports.js — Step 7 Unified Alerts, Threshold Rules, Incident Timeline & Executive Reports
 *
 * - Unified Design System components (ms-card, ms-tabs, ms-btn, ms-input, ms-select, ms-badge, DataTable, MonitsUI.toast/confirm).
 * - Full CRUD for Threshold Rules (`/api/v1/alerts/rules`) with searchable/filterable DataTable, bulk enable/disable/delete,
 *   and 2-tab Docked Rule Inspector inside `#monitsDock` (General | Activity) + Undo toasts.
 * - Full CRUD for Incident Timeline (`/api/v1/alerts/incidents`) with searchable/filterable DataTable, bulk ack/resolve/delete,
 *   Docked Incident Inspector inside `#monitsDock`, and **Focus in 3D** jumping straight to the sensor or security device!
 * - Executive & SLA Reports with one-click CSV, JSON, and Printable HTML/PDF export.
 * - Dark (neon) & Light themes, EN + ID i18n, zero external assets, zero full-page reloads.
 */
(function () {
  "use strict";

  const I18N = {
    en: {
      title: "Alerts & Reports",
      subtitle: "Threshold rules, unified incident timeline, 3D scene focus & executive SLA reports.",
      tab_rules: "Threshold Rules",
      tab_incidents: "Incident Timeline",
      tab_reports: "Executive Reports",
      kpi_env: "Environment",
      kpi_infra: "Infrastructure",
      kpi_sec: "Security",
      kpi_inc: "Active Incidents",
      sensors: "sensors",
      racks: "racks",
      devices: "devices",
      rules_enabled: "rules active",
      new_rule: "New Rule",
      evaluate_now: "Evaluate Rules",
      log_incident: "Log Incident",
      edit: "Edit",
      del: "Delete",
      save: "Save",
      cancel: "Cancel",
      enable: "Enable",
      disable: "Disable",
      enabled: "Enabled",
      disabled: "Disabled",
      ack: "Acknowledge",
      resolve: "Resolve",
      reopen: "Reopen",
      rule_name: "Rule Name",
      scope: "Target Scope",
      metric: "Metric",
      operator: "Operator",
      warn_th: "Warning Threshold",
      crit_th: "Critical Threshold",
      cooldown: "Cooldown (min)",
      webhook: "Webhook URL (Optional)",
      description: "Description",
      active: "Active",
      acknowledged: "Acknowledged",
      resolved: "Resolved",
      warning: "Warning",
      critical: "Critical",
      sensor: "Sensor",
      reading: "Reading",
      threshold: "Threshold",
      message: "Message",
      comment: "Notes / Resolution Comment",
      export_csv: "Export CSV",
      export_json: "Export JSON",
      export_html: "Printable HTML / PDF",
      env_summary: "Environment Sensors Snapshot",
      infra_summary: "Infrastructure & Capacity Summary",
      sec_summary: "Security & Access Posture",
      inc_summary: "Incident & SLA Breakdown",
      eval_done: "Evaluation complete",
      triggered: "new incident(s) triggered",
      saved_ok: "Saved successfully",
      deleted_ok: "Deleted successfully",
      focus_3d: "Focus 3D",
    },
    id: {
      title: "Peringatan & Laporan",
      subtitle: "Aturan ambang batas, linimasa insiden terpadu, fokus adegan 3D & laporan eksekutif SLA.",
      tab_rules: "Aturan Ambang Batas",
      tab_incidents: "Linimasa Insiden",
      tab_reports: "Laporan Eksekutif",
      kpi_env: "Lingkungan",
      kpi_infra: "Infrastruktur",
      kpi_sec: "Keamanan",
      kpi_inc: "Insiden Aktif",
      sensors: "sensor",
      racks: "rak",
      devices: "perangkat",
      rules_enabled: "aturan aktif",
      new_rule: "Aturan Baru",
      evaluate_now: "Evaluasi Aturan",
      log_incident: "Catat Insiden",
      edit: "Ubah",
      del: "Hapus",
      save: "Simpan",
      cancel: "Batal",
      enable: "Aktifkan",
      disable: "Nonaktifkan",
      enabled: "Aktif",
      disabled: "Nonaktif",
      ack: "Akui",
      resolve: "Selesaikan",
      reopen: "Buka Lagi",
      rule_name: "Nama Aturan",
      scope: "Cakupan Target",
      metric: "Metrik",
      operator: "Operator",
      warn_th: "Ambang Peringatan",
      crit_th: "Ambang Kritis",
      cooldown: "Jeda (menit)",
      webhook: "URL Webhook (Opsional)",
      description: "Deskripsi",
      active: "Aktif",
      acknowledged: "Diakui",
      resolved: "Selesai",
      warning: "Peringatan",
      critical: "Kritis",
      sensor: "Sensor",
      reading: "Pembacaan",
      threshold: "Ambang",
      message: "Pesan",
      comment: "Catatan / Resolusi",
      export_csv: "Ekspor CSV",
      export_json: "Ekspor JSON",
      export_html: "Laporan HTML / PDF",
      env_summary: "Ringkasan Sensor Lingkungan",
      infra_summary: "Ringkasan Infrastruktur & Kapasitas",
      sec_summary: "Postur Keamanan & Akses",
      inc_summary: "Rincian Insiden & SLA",
      eval_done: "Evaluasi selesai",
      triggered: "insiden baru terpicu",
      saved_ok: "Berhasil disimpan",
      deleted_ok: "Berhasil dihapus",
      focus_3d: "Fokus 3D",
    },
  };

  function injectStyles() {
    if (document.getElementById("alerts-reports-styles")) return;
    const style = document.createElement("style");
    style.id = "alerts-reports-styles";
    style.textContent = `
      .ar-kpis {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: 12px;
        margin-bottom: 14px;
      }
      .ar-kpi {
        background: var(--bg-card);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-lg);
        padding: 14px 16px;
        box-shadow: var(--card-shadow);
      }
      .ar-kpi-label {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--text-muted);
        margin-bottom: 4px;
      }
      .ar-kpi-val {
        font-size: 22px;
        font-weight: 700;
        color: var(--text-main);
        line-height: 1.2;
      }
      .ar-kpi-sub {
        font-size: 12px;
        color: var(--text-muted);
        margin-top: 4px;
      }
      .ar-grid-2 {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 14px;
      }
    `;
    document.head.appendChild(style);
  }

  function mount(root, opts = {}) {
    injectStyles();
    const lang = (opts.lang || "en").startsWith("id") ? "id" : "en";
    const isId = lang === "id";
    const canWrite = Boolean(opts.canWrite);
    const dock = opts.dock || window.MonitsShell?.dock || null;
    const router = opts.router || window.MonitsRouter || null;
    const UI = window.MonitsUI;
    const esc = UI.esc;
    const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
    const opLabel = { gt: ">", gte: "≥", lt: "<", lte: "≤" };

    const state = {
      tab: "rules", // rules | incidents | reports
      rules: [],
      incidents: [],
      sensors: [],
      summary: null,
      rulesTable: { searchQuery: "", metricFilter: "", sortKey: "name", sortDir: "asc", page: 1, selectedIds: new Set() },
      incTable: { searchQuery: "", statusFilter: "", severityFilter: "", sortKey: "created_at", sortDir: "desc", page: 1, selectedIds: new Set() },
      inspKind: null, // rule | incident
      inspTab: "general",
      inspIsNew: false,
      inspDraft: null,
      inspDirty: false,
      ruleActivity: null,
    };

    function focusObjectIn3D(inc) {
      if (!inc) return;
      if (dock?.isOpen?.()) dock.close();
      router?.navigate("/");
      setTimeout(() => {
        const v3d = document.querySelector("neonplan3d-panel")?.shadowRoot?.querySelector("fp3d-view3d, nf-view3d");
        if (v3d?.viewer) {
          if (inc.floor_id && typeof v3d.viewer.setFloor === "function") v3d.viewer.setFloor(inc.floor_id);
          if (typeof v3d.viewer.fit === "function") v3d.viewer.fit(0);
        }
        if (inc.source === "environment" && inc.sensor_identifier) {
          window.onFocusSensorCard?.(inc.sensor_identifier);
        }
      }, 250);
    }

    async function loadAll() {
      try {
        const [rulesRes, incRes, sumRes, sensRes] = await Promise.all([
          UI.apiFetch("/api/v1/alerts/rules"),
          UI.apiFetch("/api/v1/alerts/incidents?limit=200"),
          UI.apiFetch("/api/v1/alerts/reports/summary"),
          UI.apiFetch("/api/v1/sensors").catch(() => []),
        ]);
        state.rules = rulesRes.rules || [];
        state.incidents = incRes.incidents || [];
        state.summary = sumRes;
        state.sensors = Array.isArray(sensRes) ? sensRes : (sensRes.sensors || []);
      } catch (err) {
        UI.toast(err.message || "Failed to load alerts", { type: "error" });
      }
      render();
    }

    // ── Docked Rule Inspector (#monitsDock) ─────────────────────────────────

    async function loadRuleActivity(ruleId) {
      try {
        const res = await UI.apiFetch(`/api/v1/alerts/rules/${encodeURIComponent(ruleId)}/activity`);
        state.ruleActivity = res.events || [];
      } catch (_) {
        state.ruleActivity = [];
      }
      if (state.inspKind === "rule") renderRuleInspector();
    }

    function openRuleInspector(rule = null) {
      if (!dock) return;
      state.inspKind = "rule";
      state.inspTab = "general";
      state.inspIsNew = !rule;
      state.inspDirty = false;
      state.ruleActivity = null;
      state.inspDraft = rule
        ? { ...rule }
        : {
            id: "",
            name: "",
            enabled: true,
            target_scope: "all_sensors",
            target_id: "",
            metric_type: "temperature",
            operator: "gt",
            warning_threshold: 27.0,
            critical_threshold: 30.0,
            cooldown_minutes: 15,
            notify_webhook_url: "",
            description: "",
          };
      renderRuleInspector();
    }

    function renderRuleInspector() {
      const d = state.inspDraft;
      if (!dock || !d) return;
      const tabs = [
        { id: "general", label: isId ? "Umum" : "General" },
        ...(!state.inspIsNew ? [{ id: "activity", label: isId ? "Aktivitas" : "Activity" }] : []),
      ];

      let bodyHtml = "";
      if (state.inspTab === "general") {
        bodyHtml = `
          <form id="arRuleForm" style="display:flex;flex-direction:column;gap:12px;">
            ${state.inspDirty ? `<span class="ms-badge ms-badge-amber" style="align-self:flex-start;">${isId ? "Belum disimpan" : "Unsaved changes"}</span>` : ""}
            <div class="ms-field">
              <label class="ms-field-label">${t("rule_name")}</label>
              <input name="name" class="ms-input" data-rf="name" value="${esc(d.name)}" placeholder="e.g. Hot Aisle Overheat" ${!canWrite ? "disabled" : ""}>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label">${t("scope")}</label>
                <select name="target_scope" class="ms-select" data-rf="target_scope" ${!canWrite ? "disabled" : ""}>
                  <option value="all_sensors" ${d.target_scope === "all_sensors" ? "selected" : ""}>All Sensors</option>
                  <option value="sensor" ${d.target_scope === "sensor" ? "selected" : ""}>Specific Sensor</option>
                  <option value="rack_power" ${d.target_scope === "rack_power" ? "selected" : ""}>Rack Power</option>
                  <option value="security" ${d.target_scope === "security" ? "selected" : ""}>Security</option>
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("metric")}</label>
                <select name="metric_type" class="ms-select" data-rf="metric_type" ${!canWrite ? "disabled" : ""}>
                  <option value="temperature" ${d.metric_type === "temperature" ? "selected" : ""}>Temperature (°C)</option>
                  <option value="humidity" ${d.metric_type === "humidity" ? "selected" : ""}>Humidity (%RH)</option>
                  <option value="power_kw" ${d.metric_type === "power_kw" ? "selected" : ""}>Power (kW)</option>
                  <option value="rack_power_pct" ${d.metric_type === "rack_power_pct" ? "selected" : ""}>Rack Power (%)</option>
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("operator")}</label>
                <select name="operator" class="ms-select" data-rf="operator" ${!canWrite ? "disabled" : ""}>
                  <option value="gt" ${d.operator === "gt" ? "selected" : ""}>&gt; Greater than</option>
                  <option value="gte" ${d.operator === "gte" ? "selected" : ""}>≥ Greater or equal</option>
                  <option value="lt" ${d.operator === "lt" ? "selected" : ""}>&lt; Less than</option>
                  <option value="lte" ${d.operator === "lte" ? "selected" : ""}>≤ Less or equal</option>
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("cooldown")}</label>
                <input type="number" min="1" max="1440" name="cooldown_minutes" class="ms-input" data-rf="cooldown_minutes" value="${esc(d.cooldown_minutes || 15)}" ${!canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("warn_th")}</label>
                <input type="number" step="0.1" name="warning_threshold" class="ms-input" data-rf="warning_threshold" value="${d.warning_threshold != null ? esc(d.warning_threshold) : ""}" ${!canWrite ? "disabled" : ""}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${t("crit_th")}</label>
                <input type="number" step="0.1" name="critical_threshold" class="ms-input" data-rf="critical_threshold" value="${esc(d.critical_threshold)}" ${!canWrite ? "disabled" : ""}>
              </div>
            </div>
            ${
              d.target_scope === "sensor"
                ? `<div class="ms-field"><label class="ms-field-label">${t("sensor")}</label>
                    <select class="ms-select" data-rf="target_id" ${!canWrite ? "disabled" : ""}>
                      ${state.sensors.map((s) => `<option value="${esc(s.identifier)}" ${d.target_id === s.identifier ? "selected" : ""}>${esc(s.name)} (${esc(s.identifier)})</option>`).join("")}
                    </select></div>`
                : ""
            }
            <div class="ms-field">
              <label class="ms-field-label">${t("webhook")}</label>
              <input type="url" name="notify_webhook_url" class="ms-input ms-code" data-rf="notify_webhook_url" value="${esc(d.notify_webhook_url || "")}" placeholder="https://..." ${!canWrite ? "disabled" : ""}>
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${t("description")}</label>
              <textarea name="description" rows="2" class="ms-textarea" data-rf="description" ${!canWrite ? "disabled" : ""}>${esc(d.description || "")}</textarea>
            </div>
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
              <input type="checkbox" data-rfb="enabled" ${d.enabled ? "checked" : ""} ${!canWrite ? "disabled" : ""}>
              <span>${t("enabled")}</span>
            </label>
          </form>
        `;
      } else {
        if (state.ruleActivity === null) bodyHtml = `<div class="ms-skeleton" style="height:90px;"></div>`;
        else if (!state.ruleActivity.length) bodyHtml = `<div class="ms-empty">No audit activity for this rule yet.</div>`;
        else {
          bodyHtml = `<div style="display:flex;flex-direction:column;gap:8px;">
            ${state.ruleActivity
              .map(
                (ev) => `
              <div style="padding:8px 10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);font-size:12.5px;">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:2px;">
                  <span class="ms-badge ms-badge-cyan">${esc(ev.action)}</span>
                  <span class="ms-code" style="font-size:11px;color:var(--text-dim);">${ev.timestamp ? esc(new Date(ev.timestamp).toLocaleString()) : "—"}</span>
                </div>
                <div style="color:var(--text-muted);">${esc(ev.username)} · ${esc(ev.details?.name || "")}</div>
              </div>`
              )
              .join("")}
          </div>`;
        }
      }

      dock.open({
        id: "alerts_rule_inspector",
        title: state.inspIsNew ? t("new_rule") : d.name,
        icon: "📏",
        tabsHtml: tabs.map((tb) => `<button type="button" class="ms-tab ${state.inspTab === tb.id ? "active" : ""}" data-artab="${tb.id}">${esc(tb.label)}</button>`).join(""),
        contentHtml: bodyHtml,
        footerHtml: `
          ${!state.inspIsNew && canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="arRuleDelBtn" style="margin-right:auto;">🗑️ ${t("del")}</button>` : ""}
          <button type="button" class="ms-btn" id="arCancelRuleBtn">${t("cancel")}</button>
          ${canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="arSaveRuleBtn">💾 ${t("save")}</button>` : ""}
        `,
        onClose: () => { state.inspKind = null; state.inspDirty = false; },
      });

      dock.tabsEl.querySelectorAll("[data-artab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.inspTab = btn.dataset.artab;
          if (state.inspTab === "activity" && state.ruleActivity === null && d.id) loadRuleActivity(d.id);
          renderRuleInspector();
        });
      });
      dock.bodyEl.querySelectorAll("[data-rf]").forEach((inp) => {
        const sync = () => {
          state.inspDraft[inp.dataset.rf] = inp.value;
          state.inspDirty = true;
          if (inp.dataset.rf === "target_scope") renderRuleInspector();
        };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      dock.bodyEl.querySelectorAll("[data-rfb]").forEach((cb) => {
        cb.addEventListener("change", () => {
          state.inspDraft[cb.dataset.rfb] = cb.checked;
          state.inspDirty = true;
        });
      });

      dock.footEl.querySelector("#arCancelRuleBtn")?.addEventListener("click", () => dock.close());
      dock.footEl.querySelector("#arSaveRuleBtn")?.addEventListener("click", async () => {
        const name = String(d.name || "").trim();
        if (!name) { UI.toast("Rule name is required", { type: "error" }); return; }
        const payload = {
          name,
          enabled: Boolean(d.enabled),
          target_scope: d.target_scope || "all_sensors",
          target_id: d.target_scope === "sensor" ? (d.target_id || null) : null,
          metric_type: d.metric_type || "temperature",
          operator: d.operator || "gt",
          warning_threshold: d.warning_threshold !== "" && d.warning_threshold != null ? Number(d.warning_threshold) : null,
          critical_threshold: Number(d.critical_threshold),
          cooldown_minutes: Number(d.cooldown_minutes || 15),
          notify_webhook_url: String(d.notify_webhook_url || "").trim(),
          description: d.description || "",
        };
        try {
          if (state.inspIsNew) {
            await UI.apiFetch("/api/v1/alerts/rules", { method: "POST", body: payload });
          } else {
            await UI.apiFetch(`/api/v1/alerts/rules/${encodeURIComponent(d.id)}`, { method: "PATCH", body: payload });
          }
          dock.close();
          UI.toast(t("saved_ok"), { type: "ok" });
          await loadAll();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
      dock.footEl.querySelector("#arRuleDelBtn")?.addEventListener("click", async () => {
        const ok = await UI.confirm({ title: "Delete Alert Rule", message: `Delete threshold rule "${d.name}"?`, confirmLabel: t("del"), danger: true });
        if (!ok) return;
        const snap = { ...d };
        try {
          await UI.apiFetch(`/api/v1/alerts/rules/${encodeURIComponent(d.id)}`, { method: "DELETE" });
          dock.close();
          await loadAll();
          UI.toast(`Deleted "${snap.name}"`, {
            type: "ok",
            undoLabel: isId ? "Urungkan" : "Undo",
            onUndo: async () => {
              await UI.apiFetch("/api/v1/alerts/rules", {
                method: "POST",
                body: {
                  name: snap.name,
                  enabled: snap.enabled,
                  target_scope: snap.target_scope,
                  target_id: snap.target_id,
                  metric_type: snap.metric_type,
                  operator: snap.operator,
                  warning_threshold: snap.warning_threshold,
                  critical_threshold: snap.critical_threshold,
                  cooldown_minutes: snap.cooldown_minutes,
                  notify_webhook_url: snap.notify_webhook_url || "",
                  description: snap.description || "",
                },
              });
              UI.toast(`Restored "${snap.name}"`, { type: "ok" });
              await loadAll();
            },
          });
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
    }

    // ── Docked Incident Inspector (#monitsDock) ─────────────────────────────

    function openIncidentInspector(inc = null) {
      if (!dock) return;
      state.inspKind = "incident";
      state.inspIsNew = !inc;
      state.inspDirty = false;
      state.inspDraft = inc
        ? { ...inc }
        : {
            id: "",
            source: "environment",
            sensor_id: state.sensors[0]?.id || state.sensors[0]?.identifier || "",
            metric_type: "temperature",
            severity: "warning",
            reading_value: 28.5,
            threshold_value: 27.0,
            message: "",
            status: "active",
            comment: "",
          };
      renderIncidentInspector();
    }

    function renderIncidentInspector() {
      const d = state.inspDraft;
      if (!dock || !d) return;
      const isEnv = d.source !== "security";

      dock.open({
        id: "alerts_incident_inspector",
        title: state.inspIsNew ? t("log_incident") : `${d.sensor_name || "Incident"}`,
        icon: d.severity === "critical" ? "🚨" : "⚠️",
        contentHtml: `
          <form id="arIncidentForm" style="display:flex;flex-direction:column;gap:12px;">
            ${
              !state.inspIsNew && isEnv && canWrite
                ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;padding:8px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);">
                ${d.status === "active" ? `<button type="button" class="ms-btn ms-btn-sm" data-insp-st="acknowledged">✓ ${t("ack")}</button>` : ""}
                ${d.status !== "resolved" ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-insp-st="resolved">✔ ${t("resolve")}</button>` : `<button type="button" class="ms-btn ms-btn-sm" data-insp-st="active">↺ ${t("reopen")}</button>`}
              </div>`
                : ""
            }
            ${
              state.inspIsNew
                ? `
              <div class="ms-field">
                <label class="ms-field-label">${t("sensor")}</label>
                <select name="sensor_id" class="ms-select" data-if="sensor_id">
                  ${state.sensors.map((s) => `<option value="${esc(s.id || s.identifier)}" ${d.sensor_id === (s.id || s.identifier) ? "selected" : ""}>${esc(s.name)} (${esc(s.identifier)})</option>`).join("")}
                </select>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field"><label class="ms-field-label">${t("metric")}</label>
                  <select name="metric_type" class="ms-select" data-if="metric_type">
                    <option value="temperature" ${d.metric_type === "temperature" ? "selected" : ""}>Temperature</option>
                    <option value="humidity" ${d.metric_type === "humidity" ? "selected" : ""}>Humidity</option>
                    <option value="power_kw" ${d.metric_type === "power_kw" ? "selected" : ""}>Power (kW)</option>
                  </select>
                </div>
                <div class="ms-field"><label class="ms-field-label">Severity</label>
                  <select name="severity" class="ms-select" data-if="severity">
                    <option value="warning" ${d.severity === "warning" ? "selected" : ""}>${t("warning")}</option>
                    <option value="critical" ${d.severity === "critical" ? "selected" : ""}>${t("critical")}</option>
                  </select>
                </div>
                <div class="ms-field"><label class="ms-field-label">${t("reading")}</label><input type="number" step="0.1" name="reading_value" class="ms-input" data-if="reading_value" value="${esc(d.reading_value)}"></div>
                <div class="ms-field"><label class="ms-field-label">${t("threshold")}</label><input type="number" step="0.1" name="threshold_value" class="ms-input" data-if="threshold_value" value="${esc(d.threshold_value)}"></div>
              </div>`
                : `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field"><label class="ms-field-label">Status</label>
                  <select class="ms-select" data-if="status" ${!isEnv || !canWrite ? "disabled" : ""}>
                    <option value="active" ${d.status === "active" ? "selected" : ""}>${t("active")}</option>
                    <option value="acknowledged" ${d.status === "acknowledged" ? "selected" : ""}>${t("acknowledged")}</option>
                    <option value="resolved" ${d.status === "resolved" ? "selected" : ""}>${t("resolved")}</option>
                  </select>
                </div>
                <div class="ms-field"><label class="ms-field-label">Severity</label>
                  <select class="ms-select" data-if="severity" ${!isEnv || !canWrite ? "disabled" : ""}>
                    <option value="warning" ${d.severity === "warning" ? "selected" : ""}>${t("warning")}</option>
                    <option value="critical" ${d.severity === "critical" ? "selected" : ""}>${t("critical")}</option>
                  </select>
                </div>
              </div>`
            }
            <div class="ms-field">
              <label class="ms-field-label">${t("message")}</label>
              <input name="message" class="ms-input" data-if="message" value="${esc(d.message)}" placeholder="e.g. Rack A04 inlet temperature spike" ${!isEnv || !canWrite ? "disabled" : ""}>
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${t("comment")}</label>
              <textarea name="comment" rows="3" class="ms-textarea" data-if="comment" placeholder="Root cause / resolution notes" ${!isEnv || !canWrite ? "disabled" : ""}>${esc(d.comment || "")}</textarea>
            </div>
          </form>
        `,
        footerHtml: `
          ${!state.inspIsNew ? `<button type="button" class="ms-btn ms-btn-sm" id="arIncFocus3d">🎯 ${t("focus_3d")}</button>` : ""}
          ${!state.inspIsNew && isEnv && canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="arIncDelBtn" style="margin-right:auto;">🗑️ ${t("del")}</button>` : ""}
          <button type="button" class="ms-btn" id="arCancelIncBtn">${t("cancel")}</button>
          ${isEnv && canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="arSaveIncBtn">💾 ${t("save")}</button>` : ""}
        `,
        onClose: () => { state.inspKind = null; state.inspDirty = false; },
      });

      dock.bodyEl.querySelectorAll("[data-if]").forEach((inp) => {
        const sync = () => { state.inspDraft[inp.dataset.if] = inp.value; state.inspDirty = true; };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      dock.bodyEl.querySelectorAll("[data-insp-st]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            await UI.apiFetch(`/api/v1/alerts/incidents/${encodeURIComponent(d.id)}`, { method: "PATCH", body: { status: btn.dataset.inspSt } });
            dock.close();
            UI.toast(t("saved_ok"), { type: "ok" });
            await loadAll();
          } catch (err) {
            UI.toast(err.message, { type: "error" });
          }
        });
      });

      dock.footEl.querySelector("#arIncFocus3d")?.addEventListener("click", () => focusObjectIn3D(d));
      dock.footEl.querySelector("#arCancelIncBtn")?.addEventListener("click", () => dock.close());
      dock.footEl.querySelector("#arSaveIncBtn")?.addEventListener("click", async () => {
        if (!String(d.message || "").trim()) { UI.toast("Message is required", { type: "error" }); return; }
        try {
          if (state.inspIsNew) {
            await UI.apiFetch("/api/v1/alerts/incidents", {
              method: "POST",
              body: {
                sensor_id: d.sensor_id,
                metric_type: d.metric_type,
                severity: d.severity,
                reading_value: Number(d.reading_value || 0),
                threshold_value: Number(d.threshold_value || 0),
                message: d.message.trim(),
                comment: d.comment || "",
              },
            });
          } else {
            await UI.apiFetch(`/api/v1/alerts/incidents/${encodeURIComponent(d.id)}`, {
              method: "PATCH",
              body: { status: d.status, severity: d.severity, message: d.message.trim(), comment: d.comment || "" },
            });
          }
          dock.close();
          UI.toast(t("saved_ok"), { type: "ok" });
          await loadAll();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
      dock.footEl.querySelector("#arIncDelBtn")?.addEventListener("click", async () => {
        const ok = await UI.confirm({ title: "Delete Incident", message: `Delete incident "${d.message}"?`, confirmLabel: t("del"), danger: true });
        if (!ok) return;
        try {
          await UI.apiFetch(`/api/v1/alerts/incidents/${encodeURIComponent(d.id)}`, { method: "DELETE" });
          dock.close();
          UI.toast(t("deleted_ok"), { type: "ok" });
          await loadAll();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
    }

    // ── Workspace Render ────────────────────────────────────────────────────

    function renderKpis() {
      const s = state.summary;
      if (!s) return "";
      const env = s.environment || {};
      const inf = s.infrastructure || {};
      const sec = s.security || {};
      const inc = s.incidents || {};
      const activeTotal = (inc.active || 0) + (sec.active_security_alerts || 0);
      return `
        <div class="ar-kpis">
          <div class="ar-kpi">
            <div class="ar-kpi-label">🌡️ ${t("kpi_env")}</div>
            <div class="ar-kpi-val">${env.avg_temp_c != null ? `${env.avg_temp_c} °C` : "—"}</div>
            <div class="ar-kpi-sub">${env.sensor_count || 0} ${t("sensors")} · RH ${env.avg_humidity_pct != null ? `${env.avg_humidity_pct}%` : "—"}</div>
          </div>
          <div class="ar-kpi">
            <div class="ar-kpi-label">🗄️ ${t("kpi_infra")}</div>
            <div class="ar-kpi-val">${inf.u_utilization_pct ?? 0}% U</div>
            <div class="ar-kpi-sub">${inf.rack_count || 0} ${t("racks")} · ${inf.total_power_w || 0} W · ${inf.structured_cables || 0} cables</div>
          </div>
          <div class="ar-kpi">
            <div class="ar-kpi-label">🛡️ ${t("kpi_sec")}</div>
            <div class="ar-kpi-val">${sec.device_count || 0} ${t("devices")}</div>
            <div class="ar-kpi-sub">CCTV: ${sec.cctv_count || 0} · Doors: ${sec.door_access_count || 0} · Alerts: ${sec.active_security_alerts || 0}</div>
          </div>
          <div class="ar-kpi">
            <div class="ar-kpi-label">🔔 ${t("kpi_inc")}</div>
            <div class="ar-kpi-val" style="color:${activeTotal > 0 ? "var(--accent-danger)" : "var(--accent-green)"}">${activeTotal}</div>
            <div class="ar-kpi-sub">${inc.enabled_rules || 0}/${inc.rule_count || 0} ${t("rules_enabled")} · ${inc.resolved || 0} ${t("resolved")}</div>
          </div>
        </div>
      `;
    }

    function renderRulesTable(host) {
      const filtered = state.rules.filter((r) => !state.rulesTable.metricFilter || r.metric_type === state.rulesTable.metricFilter);
      const selCount = state.rulesTable.selectedIds.size;
      const bulkHtml =
        canWrite && selCount > 0
          ? `
            <button type="button" class="ms-btn ms-btn-sm" data-bulk-rule="enable">✓ ${t("enable")} (${selCount})</button>
            <button type="button" class="ms-btn ms-btn-sm" data-bulk-rule="disable">⏸ ${t("disable")}</button>
            <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-bulk-rule="delete">🗑️ ${t("del")}</button>
          `
          : "";

      UI.renderDataTable(host, {
        rows: filtered,
        rowKey: (r) => r.id,
        selectable: canWrite,
        selectedIds: state.rulesTable.selectedIds,
        searchQuery: state.rulesTable.searchQuery,
        sortKey: state.rulesTable.sortKey,
        sortDir: state.rulesTable.sortDir,
        page: state.rulesTable.page,
        pageSize: 20,
        searchPlaceholder: isId ? "Cari aturan ambang batas..." : "Search threshold rules...",
        toolbarExtraHtml: `
          ${bulkHtml}
          <select class="ms-select" id="arMetricFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12.5px;">
            <option value="">Metric: All</option>
            <option value="temperature" ${state.rulesTable.metricFilter === "temperature" ? "selected" : ""}>Temperature</option>
            <option value="humidity" ${state.rulesTable.metricFilter === "humidity" ? "selected" : ""}>Humidity</option>
            <option value="power_kw" ${state.rulesTable.metricFilter === "power_kw" ? "selected" : ""}>Power (kW)</option>
            <option value="rack_power_pct" ${state.rulesTable.metricFilter === "rack_power_pct" ? "selected" : ""}>Rack Power (%)</option>
          </select>
        `,
        columns: [
          {
            key: "name",
            label: t("rule_name"),
            sortable: true,
            searchValue: (r) => `${r.name} ${r.description || ""} ${r.metric_type} ${r.target_scope}`,
            render: (r) => `
              <div><strong>${esc(r.name)}</strong></div>
              ${r.description ? `<div style="font-size:11.5px;color:var(--text-muted);">${esc(r.description)}</div>` : ""}
            `,
          },
          {
            key: "metric_type",
            label: t("metric"),
            sortable: true,
            render: (r) => `<span class="ms-badge ms-badge-cyan">${esc(r.metric_type)}</span> <span style="font-size:11.5px;color:var(--text-muted);">${esc(r.target_scope)}</span>`,
          },
          {
            key: "critical_threshold",
            label: "Thresholds",
            render: (r) => `
              ${r.warning_threshold != null ? `<span class="ms-badge ms-badge-amber">⚠ ${opLabel[r.operator] || r.operator} ${r.warning_threshold}</span> ` : ""}
              <span class="ms-badge ms-badge-red">🚨 ${opLabel[r.operator] || r.operator} ${r.critical_threshold}</span>
            `,
          },
          { key: "cooldown_minutes", label: "Cooldown", render: (r) => `<span class="ms-code">${r.cooldown_minutes}m</span>` },
          {
            key: "enabled",
            label: "Status",
            sortable: true,
            render: (r) => `<span class="ms-badge ${r.enabled ? "ms-badge-green" : "ms-badge-muted"}">${r.enabled ? t("enabled") : t("disabled")}</span>`,
          },
          {
            key: "_act",
            label: "",
            render: (r) =>
              canWrite
                ? `<div style="display:flex;gap:5px;justify-content:flex-end;">
                    <button type="button" class="ms-btn ms-btn-sm" data-toggle-rule="${esc(r.id)}" data-next="${r.enabled ? "0" : "1"}">${r.enabled ? t("disable") : t("enable")}</button>
                    <button type="button" class="ms-btn ms-btn-sm" data-edit-rule="${esc(r.id)}">${t("edit")}</button>
                  </div>`
                : `<button type="button" class="ms-btn ms-btn-sm" data-edit-rule="${esc(r.id)}">Info</button>`,
          },
        ],
        onRowClick: (r) => openRuleInspector(r),
        onStateChange: (p) => { Object.assign(state.rulesTable, p); render(); },
      });

      host.querySelector("#arMetricFilter")?.addEventListener("change", (e) => {
        state.rulesTable.metricFilter = e.target.value;
        state.rulesTable.page = 1;
        render();
      });
      host.querySelectorAll("[data-bulk-rule]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const action = btn.dataset.bulkRule;
          const ids = [...state.rulesTable.selectedIds];
          if (action === "delete") {
            const ok = await UI.confirm({ title: "Bulk Delete Rules", message: `Delete ${ids.length} selected rule(s)?`, confirmLabel: t("del"), danger: true });
            if (!ok) return;
          }
          try {
            await UI.apiFetch("/api/v1/alerts/rules/bulk", { method: "POST", body: { action, rule_ids: ids } });
            state.rulesTable.selectedIds.clear();
            UI.toast(t("saved_ok"), { type: "ok" });
            await loadAll();
          } catch (err) {
            UI.toast(err.message, { type: "error" });
          }
        });
      });
      host.querySelectorAll("[data-toggle-rule]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          try {
            await UI.apiFetch(`/api/v1/alerts/rules/${encodeURIComponent(btn.dataset.toggleRule)}`, {
              method: "PATCH",
              body: { enabled: btn.dataset.next === "1" },
            });
            await loadAll();
          } catch (err) {
            UI.toast(err.message, { type: "error" });
          }
        });
      });
      host.querySelectorAll("[data-edit-rule]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const r = state.rules.find((x) => x.id === btn.dataset.editRule);
          if (r) openRuleInspector(r);
        });
      });
    }

    function renderIncidentsTable(host) {
      const filtered = state.incidents.filter((i) => {
        if (state.incTable.statusFilter && i.status !== state.incTable.statusFilter) return false;
        if (state.incTable.severityFilter && i.severity !== state.incTable.severityFilter) return false;
        return true;
      });
      const envSelected = [...state.incTable.selectedIds].filter((id) => {
        const row = state.incidents.find((x) => x.id === id);
        return row && row.source === "environment";
      });
      const bulkHtml =
        canWrite && envSelected.length > 0
          ? `
            <button type="button" class="ms-btn ms-btn-sm" data-bulk-inc="acknowledge">✓ ${t("ack")} (${envSelected.length})</button>
            <button type="button" class="ms-btn ms-btn-sm ms-btn-primary" data-bulk-inc="resolve">✔ ${t("resolve")}</button>
            <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-bulk-inc="delete">🗑️ ${t("del")}</button>
          `
          : "";

      UI.renderDataTable(host, {
        rows: filtered,
        rowKey: (i) => i.id,
        selectable: canWrite,
        selectedIds: state.incTable.selectedIds,
        searchQuery: state.incTable.searchQuery,
        sortKey: state.incTable.sortKey,
        sortDir: state.incTable.sortDir,
        page: state.incTable.page,
        pageSize: 20,
        searchPlaceholder: isId ? "Cari insiden, sensor, pesan..." : "Search incidents, sensors, messages...",
        toolbarExtraHtml: `
          ${bulkHtml}
          <select class="ms-select" id="arStatusFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12.5px;">
            <option value="">Status: All</option>
            <option value="active" ${state.incTable.statusFilter === "active" ? "selected" : ""}>${t("active")}</option>
            <option value="acknowledged" ${state.incTable.statusFilter === "acknowledged" ? "selected" : ""}>${t("acknowledged")}</option>
            <option value="resolved" ${state.incTable.statusFilter === "resolved" ? "selected" : ""}>${t("resolved")}</option>
          </select>
          <select class="ms-select" id="arSevFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12.5px;">
            <option value="">Severity: All</option>
            <option value="warning" ${state.incTable.severityFilter === "warning" ? "selected" : ""}>${t("warning")}</option>
            <option value="critical" ${state.incTable.severityFilter === "critical" ? "selected" : ""}>${t("critical")}</option>
          </select>
          ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="arNewIncBtn">+ ${t("log_incident")}</button>` : ""}
        `,
        columns: [
          {
            key: "created_at",
            label: "Time",
            sortable: true,
            render: (i) => `<span class="ms-code" style="font-size:11.5px;color:var(--text-muted);">${i.created_at ? esc(new Date(i.created_at).toLocaleString()) : "—"}</span>`,
          },
          {
            key: "sensor_name",
            label: "Target",
            sortable: true,
            searchValue: (i) => `${i.sensor_name} ${i.message} ${i.metric_type} ${i.source}`,
            render: (i) => `
              <div><strong>${esc(i.sensor_name)}</strong> <span class="ms-badge ${i.source === "security" ? "ms-badge-red" : "ms-badge-cyan"}">${esc(i.source)}</span></div>
              <div style="font-size:12px;color:var(--text-muted);">${esc(i.message)}</div>
            `,
          },
          {
            key: "severity",
            label: "Severity",
            sortable: true,
            render: (i) => `<span class="ms-badge ${i.severity === "critical" ? "ms-badge-red" : "ms-badge-amber"}">${esc(i.severity)}</span>`,
          },
          {
            key: "status",
            label: "Status",
            sortable: true,
            render: (i) => `<span class="ms-badge ${i.status === "resolved" ? "ms-badge-green" : i.status === "acknowledged" ? "ms-badge-cyan" : "ms-badge-red"}">${esc(i.status)}</span>`,
          },
          {
            key: "_act",
            label: "",
            render: (i) => `
              <div style="display:flex;gap:5px;justify-content:flex-end;">
                <button type="button" class="ms-btn ms-btn-sm" data-focus-inc="${esc(i.id)}" title="Focus offending object in 3D scene">🎯 3D</button>
                ${
                  i.source === "environment" && canWrite && i.status !== "resolved"
                    ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary ar-inc-status" data-id="${esc(i.id)}" data-status="resolved">✔ ${t("resolve")}</button>`
                    : ""
                }
                <button type="button" class="ms-btn ms-btn-sm" data-edit-inc="${esc(i.id)}">${canWrite && i.source === "environment" ? t("edit") : "Info"}</button>
              </div>`,
          },
        ],
        onRowClick: (i) => openIncidentInspector(i),
        onStateChange: (p) => { Object.assign(state.incTable, p); render(); },
      });

      host.querySelector("#arStatusFilter")?.addEventListener("change", (e) => { state.incTable.statusFilter = e.target.value; state.incTable.page = 1; render(); });
      host.querySelector("#arSevFilter")?.addEventListener("change", (e) => { state.incTable.severityFilter = e.target.value; state.incTable.page = 1; render(); });
      host.querySelector("#arNewIncBtn")?.addEventListener("click", () => openIncidentInspector(null));
      host.querySelectorAll("[data-bulk-inc]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const action = btn.dataset.bulkInc;
          if (action === "delete") {
            const ok = await UI.confirm({ title: "Bulk Delete Incidents", message: `Delete ${envSelected.length} selected incident(s)?`, confirmLabel: t("del"), danger: true });
            if (!ok) return;
          }
          try {
            await UI.apiFetch("/api/v1/alerts/incidents/bulk", { method: "POST", body: { action, incident_ids: envSelected } });
            state.incTable.selectedIds.clear();
            UI.toast(t("saved_ok"), { type: "ok" });
            await loadAll();
          } catch (err) {
            UI.toast(err.message, { type: "error" });
          }
        });
      });
      host.querySelectorAll(".ar-inc-status").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          try {
            await UI.apiFetch(`/api/v1/alerts/incidents/${encodeURIComponent(btn.dataset.id)}`, { method: "PATCH", body: { status: btn.dataset.status } });
            UI.toast(t("saved_ok"), { type: "ok" });
            await loadAll();
          } catch (err) {
            UI.toast(err.message, { type: "error" });
          }
        });
      });
      host.querySelectorAll("[data-focus-inc]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const inc = state.incidents.find((x) => x.id === btn.dataset.focusInc);
          if (inc) focusObjectIn3D(inc);
        });
      });
      host.querySelectorAll("[data-edit-inc]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const inc = state.incidents.find((x) => x.id === btn.dataset.editInc);
          if (inc) openIncidentInspector(inc);
        });
      });
    }

    function renderReportsTab() {
      const s = state.summary || {};
      const env = s.environment || {};
      const inf = s.infrastructure || {};
      const sec = s.security || {};
      const inc = s.incidents || {};
      return `
        <div class="ms-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <strong>📊 ${t("tab_reports")}</strong>
            <div style="font-size:12px;color:var(--text-muted);">${s.generated_at ? new Date(s.generated_at).toLocaleString() : ""}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a id="arExportCsvBtn" class="ms-btn ms-btn-sm ms-btn-primary" style="text-decoration:none;" href="/api/v1/alerts/reports/export?format=csv" download="server_monits_report.csv">⬇ ${t("export_csv")}</a>
            <a id="arExportJsonBtn" class="ms-btn ms-btn-sm" style="text-decoration:none;" href="/api/v1/alerts/reports/export?format=json" download="server_monits_report.json">⬇ ${t("export_json")}</a>
            <a id="arExportHtmlBtn" class="ms-btn ms-btn-sm" style="text-decoration:none;" href="/api/v1/alerts/reports/export?format=html" target="_blank" rel="noopener">🖨️ ${t("export_html")}</a>
          </div>
        </div>
        <div class="ar-grid-2">
          <div class="ms-card">
            <div class="ms-section-title">🌡️ ${t("env_summary")}</div>
            <div style="font-size:13px;color:var(--text-muted);line-height:1.8;">
              Sensors: <strong style="color:var(--text-main);">${env.sensor_count || 0}</strong><br>
              Avg Temp: <strong style="color:var(--text-main);">${env.avg_temp_c != null ? `${env.avg_temp_c} °C` : "—"}</strong>
              (Min ${env.min_temp_c ?? "—"} / Max ${env.max_temp_c ?? "—"})<br>
              Avg Humidity: <strong style="color:var(--text-main);">${env.avg_humidity_pct != null ? `${env.avg_humidity_pct}%` : "—"}</strong>
            </div>
          </div>
          <div class="ms-card">
            <div class="ms-section-title">🗄️ ${t("infra_summary")}</div>
            <div style="font-size:13px;color:var(--text-muted);line-height:1.8;">
              Racks: <strong style="color:var(--text-main);">${inf.rack_count || 0}</strong> · Mounted Devices: <strong style="color:var(--text-main);">${inf.rack_device_count || 0}</strong><br>
              U-Space Used: <strong style="color:var(--text-main);">${inf.used_u || 0} / ${inf.total_u || 0}U (${inf.u_utilization_pct || 0}%)</strong><br>
              Total Power: <strong style="color:var(--text-main);">${inf.total_power_w || 0} W</strong> · Cables: <strong style="color:var(--text-main);">${inf.structured_cables || 0}</strong>
            </div>
          </div>
          <div class="ms-card">
            <div class="ms-section-title">🛡️ ${t("sec_summary")}</div>
            <div style="font-size:13px;color:var(--text-muted);line-height:1.8;">
              Devices: <strong style="color:var(--text-main);">${sec.device_count || 0}</strong> · CCTV: <strong style="color:var(--text-main);">${sec.cctv_count || 0}</strong> · Access: <strong style="color:var(--text-main);">${sec.door_access_count || 0}</strong><br>
              Active Security Alerts: <strong style="color:${(sec.active_security_alerts || 0) > 0 ? "var(--accent-danger)" : "var(--accent-green)"};">${sec.active_security_alerts || 0}</strong>
            </div>
          </div>
          <div class="ms-card">
            <div class="ms-section-title">🔔 ${t("inc_summary")}</div>
            <div style="font-size:13px;color:var(--text-muted);line-height:1.8;">
              Rules Active: <strong style="color:var(--text-main);">${inc.enabled_rules || 0} / ${inc.rule_count || 0}</strong><br>
              Active: <strong style="color:var(--accent-danger);">${inc.active || 0}</strong> · Acknowledged: <strong style="color:var(--accent-cyan);">${inc.acknowledged || 0}</strong> · Resolved: <strong style="color:var(--accent-green);">${inc.resolved || 0}</strong>
            </div>
          </div>
        </div>
      `;
    }

    function render() {
      const activeCount = state.incidents.filter((i) => i.status === "active").length;
      root.innerHTML = `
        <div class="ms-page-head">
          <div>
            <h2 class="ms-page-title">🔔 ${t("title")}</h2>
            <p class="ms-page-sub">${t("subtitle")}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm" id="arEvalRulesBtn">⚡ ${t("evaluate_now")}</button>` : ""}
            ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="arNewRuleBtn">+ ${t("new_rule")}</button>` : ""}
          </div>
        </div>
        ${renderKpis()}
        <div class="ms-tabs" style="margin-bottom:14px;">
          <button type="button" class="ms-tab ${state.tab === "rules" ? "active" : ""}" data-tab="rules">📏 ${t("tab_rules")} (${state.rules.length})</button>
          <button type="button" class="ms-tab ${state.tab === "incidents" ? "active" : ""}" data-tab="incidents">🕒 ${t("tab_incidents")} (${activeCount}/${state.incidents.length})</button>
          <button type="button" class="ms-tab ${state.tab === "reports" ? "active" : ""}" data-tab="reports">📊 ${t("tab_reports")}</button>
        </div>
        <div id="arTabBody"></div>
      `;

      const tabBody = root.querySelector("#arTabBody");
      if (state.tab === "rules") {
        tabBody.innerHTML = `<div class="ms-card" id="arRulesHost"></div>`;
        renderRulesTable(tabBody.querySelector("#arRulesHost"));
      } else if (state.tab === "incidents") {
        tabBody.innerHTML = `<div class="ms-card" id="arIncHost"></div>`;
        renderIncidentsTable(tabBody.querySelector("#arIncHost"));
      } else {
        tabBody.innerHTML = renderReportsTab();
      }

      root.querySelectorAll("[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.tab = btn.dataset.tab;
          render();
        });
      });
      root.querySelector("#arNewRuleBtn")?.addEventListener("click", () => openRuleInspector(null));
      root.querySelector("#arEvalRulesBtn")?.addEventListener("click", async () => {
        try {
          const res = await UI.apiFetch("/api/v1/alerts/evaluate", { method: "POST" });
          UI.toast(`${t("eval_done")}: ${res.triggered} ${t("triggered")}`, { type: "ok" });
          await loadAll();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
    }

    loadAll();
    return {
      reload: loadAll,
      destroy: () => {
        if (dock?.isOpen?.()) dock.close();
      },
    };
  }

  window.AlertsReportsUI = { mount };
})();
