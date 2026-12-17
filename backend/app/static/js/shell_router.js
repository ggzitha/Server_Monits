/**
 * shell_router.js — Server_Monits Single Unified Application Shell & History API Router
 *
 * - ONE persistent top bar across 3D, Editor, Extensions, every module, and Admin views.
 * - Zero full-page reloads between views (`pushState` / `popstate`).
 * - Keeps `<neonplan3d-panel>` WebGL 3D scene mounted continuously (camera, floor, filters,
 *   Time Travel, theme survive view switches).
 * - Scene modules (`Sensors & Lights`, `3D Cables`, `Wi-Fi Survey`) open in the unified
 *   right dock (`#monitsDock`); wide consoles (`Racks`, `Security`, `Alerts`, `Users & Roles`,
 *   `Settings`, `Audit Logs`) render inside `#monitsWorkspace` below the identical top bar.
 */
(function () {
  "use strict";

  const CANONICAL_ROUTES = {
    "/": { kind: "scene", mode: "view", key: "view", titleEn: "3D Floor Plan", titleId: "Denah 3D" },
    "/editor": { kind: "scene", mode: "editor", key: "editor", titleEn: "Editor", titleId: "Editor" },
    "/sensors": { kind: "dock", drawer: "devices", key: "sensors", icon: "💡", titleEn: "Sensors & Lights", titleId: "Sensor & Lampu" },
    "/cables": { kind: "dock", drawer: "cables", key: "cables", icon: "🔌", titleEn: "3D Cables", titleId: "Kabel 3D" },
    "/wifi": { kind: "dock", drawer: "wifi", key: "wifi", icon: "📶", titleEn: "Wi-Fi Survey", titleId: "Survei Wi-Fi" },
    "/racks": { kind: "workspace", key: "racks", icon: "🗄️", titleEn: "Racks", titleId: "Rak Server" },
    "/security": { kind: "workspace", key: "security", icon: "🛡️", titleEn: "Security", titleId: "Keamanan" },
    "/alerts": { kind: "workspace", key: "alerts", icon: "🔔", titleEn: "Alerts", titleId: "Peringatan" },
    "/admin/users": { kind: "workspace", key: "users", icon: "👥", titleEn: "Users & Roles", titleId: "Pengguna & Peran" },
    "/admin/settings": { kind: "workspace", key: "settings", icon: "⚙️", titleEn: "Settings", titleId: "Pengaturan" },
    "/admin/audit": { kind: "workspace", key: "audit", icon: "📋", titleEn: "Audit Logs", titleId: "Log Audit" },
  };

  function normalizePath(rawPath) {
    const u = new URL(rawPath || window.location.pathname, window.location.origin);
    const p = u.pathname.replace(/\/+$/, "") || "/";
    return CANONICAL_ROUTES[p] ? p : "/";
  }

  function initShell(config = {}) {
    const lang = (config.lang || "en").startsWith("id") ? "id" : "en";
    const appName = config.appName || "Server_Monits";
    const perms = new Set(config.permissions || []);
    const isAdmin = Boolean(config.isAdmin);
    const canWriteRacks = isAdmin || perms.has("racks:write");
    const canWriteSecurity = isAdmin || perms.has("security:write");
    const canWriteAlerts = isAdmin || perms.has("sensors:write");

    const topbar = document.getElementById("monitsTopbar");
    const dockEl = document.getElementById("monitsDock");
    const stripEl = document.getElementById("monitsDockStrip");
    const workspaceEl = document.getElementById("monitsWorkspace");
    const workspaceInner = document.getElementById("monitsWorkspaceInner");

    if (!topbar || !dockEl || !workspaceEl) return null;

    const dock = window.MonitsUI.createDock(dockEl, stripEl);

    // Park transitional legacy drawer nodes cleanly in an off-screen slot when closed
    const drawerPark = document.createElement("div");
    drawerPark.id = "msDrawerPark";
    drawerPark.style.display = "none";
    document.body.appendChild(drawerPark);

    let currentPath = normalizePath(window.location.pathname);
    let parkedDrawerInfo = null; // { drawerEl, bodyEl }
    let mountedWorkspaceKey = null;
    let mqttPollTimer = null;

    function routeTitle(meta) {
      return lang === "id" ? meta.titleId : meta.titleEn;
    }

    function closeAllDropdowns() {
      topbar.querySelectorAll(".ms-dropdown.open").forEach((d) => d.classList.remove("open"));
      topbar.querySelectorAll('[aria-expanded="true"]').forEach((b) => b.setAttribute("aria-expanded", "false"));
    }

    function returnParkedDrawer() {
      if (!parkedDrawerInfo) return;
      const { drawerEl, bodyEl } = parkedDrawerInfo;
      if (drawerEl && bodyEl) {
        drawerEl.appendChild(bodyEl);
        drawerEl.classList.remove("open");
      }
      parkedDrawerInfo = null;
    }

    function clearMqttTimer() {
      if (mqttPollTimer) {
        clearInterval(mqttPollTimer);
        mqttPollTimer = null;
      }
    }

    // ── Sync Plan Picker, Save Pill, and 3D View Options with <neonplan3d-panel> ──
    function getPanel() {
      return document.getElementById("monitPanel");
    }

    function syncTopbarFromPanel() {
      const panel = getPanel();
      if (!panel) return;

      // Sync Plan Picker dropdown
      const planSelect = document.getElementById("msPlanSelect");
      const plans = panel.data?.plans || [];
      if (planSelect && plans.length > 0) {
        const sig = plans.map((p) => `${p.id}:${p.name}`).join("|");
        if (planSelect.dataset.sig !== sig) {
          planSelect.dataset.sig = sig;
          planSelect.innerHTML = plans
            .map((p) => `<option value="${window.MonitsUI.esc(p.id)}">${window.MonitsUI.esc(p.name || p.id)}</option>`)
            .join("");
        }
        if (panel.data?.planId && planSelect.value !== panel.data.planId) {
          planSelect.value = panel.data.planId;
        }
      }

      // Sync Save pill visibility (contextual: Editor mode or active dock)
      const saveBtn = document.getElementById("btnSavePlan");
      const routeMeta = CANONICAL_ROUTES[currentPath] || CANONICAL_ROUTES["/"];
      const showSave = routeMeta.mode === "editor" || routeMeta.kind === "dock";
      if (saveBtn) {
        saveBtn.style.display = showSave ? "inline-flex" : "none";
      }

      // Sync 3D Options gear button (contextual: 3D view)
      const optsWrap = document.getElementById("ms3dOptsWrap");
      if (optsWrap) {
        optsWrap.style.display = routeMeta.kind === "scene" && routeMeta.mode === "view" ? "inline-flex" : "none";
      }

      // Sync 3D Options controls from panel state
      const qualitySel = document.getElementById("ms3dQualitySelect");
      if (qualitySel && panel._quality && qualitySel.value !== panel._quality) {
        qualitySel.value = panel._quality;
      }
      const markersSel = document.getElementById("ms3dMarkersSelect");
      if (markersSel && panel._markers && markersSel.value !== panel._markers) {
        markersSel.value = panel._markers;
      }
      const styleSel = document.getElementById("ms3dStyleSelect");
      if (styleSel) {
        if (typeof panel.getStyleOptions === "function" && styleSel.dataset.synced !== "1") {
          const opts = panel.getStyleOptions() || [];
          if (opts.length > 0) {
            styleSel.innerHTML = opts
              .map((o) => `<option value="${window.MonitsUI.esc(o.id)}">${window.MonitsUI.esc(o.label || o.id)}</option>`)
              .join("");
            styleSel.dataset.synced = "1";
          }
        }
        if (panel._theme && Array.from(styleSel.options).some((o) => o.value === panel._theme)) {
          styleSel.value = panel._theme;
        }
      }
      const glassSlider = document.getElementById("ms3dGlassWalls");
      if (glassSlider && panel._glassWalls != null && Number(glassSlider.value) !== Number(panel._glassWalls)) {
        glassSlider.value = String(panel._glassWalls);
      }
      const fpsBtn = document.getElementById("ms3dFpsToggle");
      if (fpsBtn) {
        fpsBtn.setAttribute("aria-pressed", panel._stats ? "true" : "false");
      }
    }

    function updateActiveNav(path) {
      const meta = CANONICAL_ROUTES[path] || CANONICAL_ROUTES["/"];
      document.title = `${routeTitle(meta)} — ${appName}`;

      // Primary mode buttons (3D | Editor)
      const btnView = document.getElementById("btnViewMode");
      const btnEdit = document.getElementById("btnEditMode");
      const activeMode = meta.kind === "scene" ? meta.mode : null;
      btnView?.setAttribute("aria-pressed", activeMode === "view" ? "true" : "false");
      btnEdit?.setAttribute("aria-pressed", activeMode === "editor" ? "true" : "false");

      // Modules & Admin dropdown items + triggers
      const modTrigger = document.getElementById("btnModulesMenu");
      const admTrigger = document.getElementById("btnAdminMenu");
      let isModuleActive = false;
      let isAdminActive = false;

      topbar.querySelectorAll("[data-route]").forEach((el) => {
        const r = el.dataset.route;
        const match = r === path;
        el.classList.toggle("active", match);
        if (match && el.closest("#msModulesMenu")) isModuleActive = true;
        if (match && el.closest("#msAdminMenu")) isAdminActive = true;
      });

      modTrigger?.classList.toggle("active", isModuleActive);
      admTrigger?.classList.toggle("active", isAdminActive);
    }

    // ── Transitional Workspace Mounts for Admin Views (upgraded to full CRUD in Step 2) ──
    async function mountTransitionalUsers(host) {
      host.innerHTML = `
        <div class="ms-page-head">
          <div>
            <h2 class="ms-page-title">👥 ${lang === "id" ? "Pengguna & Peran" : "Users & Roles"}</h2>
            <p class="ms-page-sub">${lang === "id" ? "Kelola akun pengguna, peran RBAC, 2FA, dan kontrol akses." : "Manage user accounts, RBAC roles, 2FA, and access controls."}</p>
          </div>
          <button type="button" class="ms-btn ms-btn-primary" id="msAddUserQuickBtn">+ ${lang === "id" ? "Tambah Pengguna" : "Add User"}</button>
        </div>
        <div class="ms-card" id="msUsersTableHost"><div class="ms-empty">Loading users...</div></div>
      `;
      const tableHost = host.querySelector("#msUsersTableHost");
      const load = async () => {
        try {
          const data = await window.MonitsUI.apiFetch("/api/v1/users");
          window.MonitsUI.renderDataTable(tableHost, {
            rows: data.items || [],
            searchPlaceholder: lang === "id" ? "Cari pengguna atau email..." : "Search username or email...",
            columns: [
              { key: "username", label: "Username", sortable: true, render: (u) => `<strong>${window.MonitsUI.esc(u.username)}</strong>` },
              { key: "email", label: "Email", sortable: true },
              { key: "roles", label: "Roles", render: (u) => (u.roles || []).map((r) => `<span class="ms-badge ms-badge-cyan">${window.MonitsUI.esc(r)}</span>`).join(" ") },
              { key: "is_totp_enabled", label: "2FA", render: (u) => u.is_totp_enabled ? `<span class="ms-badge ms-badge-green">Enabled</span>` : `<span class="ms-badge ms-badge-muted">Off</span>` },
              { key: "is_active", label: "Status", render: (u) => u.is_active ? `<span class="ms-badge ms-badge-green">Active</span>` : `<span class="ms-badge ms-badge-red">Disabled</span>` },
              {
                key: "_actions",
                label: "Actions",
                render: (u) => `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-del-user="${window.MonitsUI.esc(u.id)}" data-del-name="${window.MonitsUI.esc(u.username)}">Delete</button>`,
              },
            ],
            onStateChange: (patch) => {
              // Lightweight re-render
              renderUsersWithState(data.items || [], patch);
            },
          });
          bindUserDeletes(data.items || []);
        } catch (err) {
          tableHost.innerHTML = `<div class="ms-empty">${window.MonitsUI.esc(err.message)}</div>`;
        }
      };
      let tblState = { searchQuery: "", sortKey: "username", sortDir: "asc", page: 1 };
      function renderUsersWithState(items, patch) {
        tblState = { ...tblState, ...patch };
        window.MonitsUI.renderDataTable(tableHost, {
          ...tblState,
          rows: items,
          searchPlaceholder: lang === "id" ? "Cari pengguna atau email..." : "Search username or email...",
          columns: [
            { key: "username", label: "Username", sortable: true, render: (u) => `<strong>${window.MonitsUI.esc(u.username)}</strong>` },
            { key: "email", label: "Email", sortable: true },
            { key: "roles", label: "Roles", render: (u) => (u.roles || []).map((r) => `<span class="ms-badge ms-badge-cyan">${window.MonitsUI.esc(r)}</span>`).join(" ") },
            { key: "is_totp_enabled", label: "2FA", render: (u) => u.is_totp_enabled ? `<span class="ms-badge ms-badge-green">Enabled</span>` : `<span class="ms-badge ms-badge-muted">Off</span>` },
            { key: "is_active", label: "Status", render: (u) => u.is_active ? `<span class="ms-badge ms-badge-green">Active</span>` : `<span class="ms-badge ms-badge-red">Disabled</span>` },
            {
              key: "_actions",
              label: "Actions",
              render: (u) => `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-del-user="${window.MonitsUI.esc(u.id)}" data-del-name="${window.MonitsUI.esc(u.username)}">Delete</button>`,
            },
          ],
          onStateChange: (p) => renderUsersWithState(items, p),
        });
        bindUserDeletes(items);
      }
      function bindUserDeletes() {
        tableHost.querySelectorAll("[data-del-user]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const ok = await window.MonitsUI.confirm({
              title: "Delete User",
              message: `Delete user "${btn.dataset.delName}"? This cannot be undone.`,
              confirmLabel: "Delete",
              danger: true,
            });
            if (!ok) return;
            try {
              await window.MonitsUI.apiFetch(`/api/v1/users/${btn.dataset.delUser}`, { method: "DELETE" });
              window.MonitsUI.toast("User deleted", { type: "ok" });
              load();
            } catch (e) {
              window.MonitsUI.toast(e.message, { type: "error" });
            }
          });
        });
      }
      host.querySelector("#msAddUserQuickBtn")?.addEventListener("click", () => {
        dock.open({
          id: "user_create",
          title: "New User",
          icon: "👤",
          contentHtml: `
            <form id="msQuickUserForm" style="display:flex;flex-direction:column;gap:12px;">
              <div class="ms-field"><label class="ms-field-label">Username</label><input class="ms-input" name="username" required></div>
              <div class="ms-field"><label class="ms-field-label">Email</label><input class="ms-input" type="email" name="email" required></div>
              <div class="ms-field"><label class="ms-field-label">Password (min 8 chars)</label><input class="ms-input" type="password" name="password" minlength="8" required></div>
              <div class="ms-field"><label class="ms-field-label">Role</label>
                <select class="ms-select" name="role">
                  <option value="Viewer">Viewer</option>
                  <option value="Operator">Operator</option>
                  <option value="Security Officer">Security Officer</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <button type="submit" class="ms-btn ms-btn-primary">Create User</button>
            </form>
          `,
        });
        dock.bodyEl.querySelector("#msQuickUserForm")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await window.MonitsUI.apiFetch("/api/v1/users", {
              method: "POST",
              body: {
                username: fd.get("username"),
                email: fd.get("email"),
                password: fd.get("password"),
                role_names: [fd.get("role")],
              },
            });
            dock.close();
            window.MonitsUI.toast("User created", { type: "ok" });
            load();
          } catch (err) {
            window.MonitsUI.toast(err.message, { type: "error" });
          }
        });
      });
      await load();
    }

    async function mountTransitionalSettings(host) {
      host.innerHTML = `
        <div class="ms-page-head">
          <div>
            <h2 class="ms-page-title">⚙️ ${lang === "id" ? "Pengaturan" : "Settings"}</h2>
            <p class="ms-page-sub">${lang === "id" ? "Konfigurasi sistem, Frigate go2rtc, Mosquitto MQTT, dan sumber data. Nilai yang diatur via .env terkunci (read-only)." : "System preferences, Frigate go2rtc gateway, Mosquitto MQTT, and external data sources. Values set via .env are read-only."}</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <span id="msSettingsMqttBadge" class="ms-badge ms-badge-muted">MQTT: Checking...</span>
            <button type="button" class="ms-btn" id="msReloadEnvBtn">🔄 Reload .env</button>
            <button type="button" class="ms-btn ms-btn-primary" id="msSaveSettingsBtn">💾 Save Settings</button>
          </div>
        </div>
        <div class="ms-card" id="msSettingsBody"><div class="ms-empty">Loading settings...</div></div>

        <!-- Grafana / External Sensor Data Sources (Full CRUD + Test) -->
        <div class="ms-card" id="msDataSourcesCard">
          <div class="ms-section-head" style="margin-bottom:12px;">
            <div>
              <h3 style="margin:0;">🗄️ ${lang === "id" ? "Sumber Data Sensor & Grafana (SQL / HTTP / MQTT / Webhook)" : "Sensor & Grafana Data Sources (SQL / HTTP / MQTT / Webhook)"}</h3>
              <div class="ms-field-hint">${lang === "id" ? "Hubungkan database eksternal (MySQL, MariaDB, PostgreSQL, SQLite) atau endpoint HTTP/MQTT untuk memuat data sensor tambahan. Juga bisa diatur via .env (DATASOURCE_1_* / DATASOURCES_JSON)." : "Connect external read-only databases (MySQL, MariaDB, PostgreSQL, SQLite) or HTTP/MQTT endpoints to load extra sensor telemetry. Also configurable via .env (DATASOURCE_1_* / DATASOURCES_JSON)."}</div>
            </div>
            <button type="button" class="ms-btn ms-btn-primary ms-btn-sm" id="msAddDsBtn">+ ${lang === "id" ? "Tambah Sumber Data" : "New Data Source"}</button>
          </div>
          <div id="msDsTableHost"><div class="ms-empty">Loading data sources...</div></div>
        </div>
      `;

      const body = host.querySelector("#msSettingsBody");
      const dsHost = host.querySelector("#msDsTableHost");
      let cachedDs = [];
      let dsTblState = { searchQuery: "", sortKey: "name", sortDir: "asc", page: 1 };

      function openDataSourceEditor(existing = null) {
        const isEdit = Boolean(existing);
        const cfg = existing?.config || {};
        const stype = existing?.source_type || "mysql";
        dock.open({
          id: isEdit ? `ds_edit_${existing.id}` : "ds_create",
          title: isEdit ? `Edit Data Source: ${existing.name}` : "New Data Source",
          icon: "🗄️",
          contentHtml: `
            <form id="msDsForm" style="display:flex;flex-direction:column;gap:12px;">
              <div class="ms-field">
                <label class="ms-field-label">Name</label>
                <input class="ms-input" name="name" required value="${window.MonitsUI.esc(existing?.name || "")}" placeholder="e.g. Grafana MySQL Sensor DB">
              </div>
              <div class="ms-field">
                <label class="ms-field-label">Type</label>
                <select class="ms-select" name="source_type" id="msDsTypeSel" ${isEdit ? "disabled" : ""}>
                  <option value="mysql" ${stype === "mysql" ? "selected" : ""}>MySQL / MariaDB</option>
                  <option value="postgresql" ${stype === "postgresql" ? "selected" : ""}>PostgreSQL</option>
                  <option value="sqlite" ${stype === "sqlite" ? "selected" : ""}>SQLite</option>
                  <option value="http_poll" ${stype === "http_poll" ? "selected" : ""}>HTTP Poll</option>
                  <option value="mqtt" ${stype === "mqtt" ? "selected" : ""}>MQTT</option>
                  <option value="webhook" ${stype === "webhook" ? "selected" : ""}>Webhook</option>
                  <option value="manual_csv" ${stype === "manual_csv" ? "selected" : ""}>Manual CSV</option>
                </select>
              </div>
              <div id="msDsSqlGroup" style="display:flex;flex-direction:column;gap:10px;">
                <div style="display:grid;grid-template-columns:2fr 1fr;gap:8px;">
                  <div class="ms-field">
                    <label class="ms-field-label">Host / IP</label>
                    <input class="ms-input" name="host" value="${window.MonitsUI.esc(cfg.host || "")}" placeholder="10.101.0.1">
                  </div>
                  <div class="ms-field">
                    <label class="ms-field-label">Port</label>
                    <input class="ms-input" type="number" name="port" value="${window.MonitsUI.esc(cfg.port || (stype === "postgresql" ? 5432 : 3306))}">
                  </div>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label">Database</label>
                  <input class="ms-input" name="database" value="${window.MonitsUI.esc(cfg.database || "")}" placeholder="telemetry">
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div class="ms-field">
                    <label class="ms-field-label">Username</label>
                    <input class="ms-input" name="username" value="${window.MonitsUI.esc(cfg.username || "")}" placeholder="grafana_reader">
                  </div>
                  <div class="ms-field">
                    <label class="ms-field-label">Password</label>
                    <input class="ms-input" type="password" name="password" placeholder="${cfg.password ? "Leave blank to keep existing" : "Password"}">
                  </div>
                </div>
              </div>
              <div id="msDsUrlGroup" class="ms-field" style="display:none;">
                <label class="ms-field-label">Endpoint URL / File Path</label>
                <input class="ms-input" name="url" value="${window.MonitsUI.esc(cfg.url || cfg.path || "")}" placeholder="http://10.101.0.1:8080/metrics or ./data.db">
              </div>
              <div id="msDsFormMsg" class="ms-field-hint"></div>
              <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
                <button type="button" class="ms-btn" id="msDsCancelBtn">Cancel</button>
                <button type="submit" class="ms-btn ms-btn-primary">💾 ${isEdit ? "Save Changes" : "Create Data Source"}</button>
              </div>
            </form>
          `,
        });

        const form = dock.bodyEl.querySelector("#msDsForm");
        const typeSel = dock.bodyEl.querySelector("#msDsTypeSel");
        const sqlGrp = dock.bodyEl.querySelector("#msDsSqlGroup");
        const urlGrp = dock.bodyEl.querySelector("#msDsUrlGroup");
        const syncTypeVisibility = () => {
          const v = typeSel.value;
          const isSql = v === "mysql" || v === "postgresql";
          sqlGrp.style.display = isSql ? "flex" : "none";
          urlGrp.style.display = isSql ? "none" : "flex";
          if (!isEdit && isSql) {
            const pInput = form.querySelector('input[name="port"]');
            if (pInput) pInput.value = v === "postgresql" ? "5432" : "3306";
          }
        };
        typeSel.addEventListener("change", syncTypeVisibility);
        syncTypeVisibility();

        dock.bodyEl.querySelector("#msDsCancelBtn")?.addEventListener("click", () => dock.close());
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const t = isEdit ? existing.source_type : String(fd.get("source_type"));
          const newCfg = {};
          if (t === "mysql" || t === "postgresql") {
            newCfg.host = String(fd.get("host") || "").trim();
            newCfg.port = Number(fd.get("port") || (t === "postgresql" ? 5432 : 3306));
            newCfg.database = String(fd.get("database") || "").trim();
            newCfg.username = String(fd.get("username") || "").trim();
            const pw = String(fd.get("password") || "");
            if (pw) newCfg.password = pw;
            else if (isEdit && cfg.password) newCfg.password = cfg.password;
          } else if (t === "sqlite") {
            newCfg.path = String(fd.get("url") || "").trim();
          } else {
            newCfg.url = String(fd.get("url") || "").trim();
          }
          try {
            if (isEdit) {
              await window.MonitsUI.apiFetch(`/api/v1/data-sources/${encodeURIComponent(existing.id)}`, {
                method: "PUT",
                body: { name: String(fd.get("name") || "").trim(), config: newCfg, is_active: true },
              });
              window.MonitsUI.toast("Data source updated", { type: "ok" });
            } else {
              await window.MonitsUI.apiFetch("/api/v1/data-sources", {
                method: "POST",
                body: { name: String(fd.get("name") || "").trim(), source_type: t, config: newCfg, is_active: true },
              });
              window.MonitsUI.toast("Data source created", { type: "ok" });
            }
            dock.close();
            await loadDataSources();
          } catch (err) {
            window.MonitsUI.toast(err.message, { type: "error" });
          }
        });
      }

      function renderDataSourcesTable(patch = {}) {
        dsTblState = { ...dsTblState, ...patch };
        window.MonitsUI.renderDataTable(dsHost, {
          ...dsTblState,
          rows: cachedDs,
          searchPlaceholder: "Search data sources by name or type...",
          emptyMessage: "No external sensor/Grafana data sources yet. Click '+ New Data Source' or configure DATASOURCE_1_* in .env.",
          columns: [
            { key: "name", label: "Name", sortable: true, render: (d) => `<strong>${window.MonitsUI.esc(d.name)}</strong>` },
            { key: "source_type", label: "Type", sortable: true, render: (d) => `<span class="ms-badge ms-badge-cyan">${window.MonitsUI.esc(d.source_type)}</span>` },
            {
              key: "endpoint",
              label: "Endpoint",
              searchValue: (d) => JSON.stringify(d.config || {}),
              render: (d) => {
                const c = d.config || {};
                const ep = c.host ? `${c.host}${c.port ? ":" + c.port : ""}${c.database ? "/" + c.database : ""}` : (c.path || c.url || "configured");
                return `<span class="ms-code">${window.MonitsUI.esc(ep)}</span>`;
              },
            },
            {
              key: "is_active",
              label: "Status",
              render: (d) => d.is_active ? `<span class="ms-badge ms-badge-green">Active</span>` : `<span class="ms-badge ms-badge-muted">Paused</span>`,
            },
            {
              key: "_actions",
              label: "Actions",
              render: (d) => `
                <div style="display:flex;gap:6px;">
                  <button type="button" class="ms-btn ms-btn-sm" data-ds-test="${window.MonitsUI.esc(d.id)}">Test</button>
                  <button type="button" class="ms-btn ms-btn-sm" data-ds-edit="${window.MonitsUI.esc(d.id)}">Edit</button>
                  <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-ds-del="${window.MonitsUI.esc(d.id)}">Delete</button>
                </div>
              `,
            },
          ],
          onStateChange: renderDataSourcesTable,
        });

        dsHost.querySelectorAll("[data-ds-test]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            btn.disabled = true;
            btn.textContent = "Testing...";
            try {
              const r = await window.MonitsUI.apiFetch(`/api/v1/data-sources/${encodeURIComponent(btn.dataset.dsTest)}/test`, { method: "POST" });
              const ok = Boolean(r.success ?? r.ok);
              window.MonitsUI.toast(`${ok ? "✓" : "✕"} ${r.message || r.error || "Done"}`, { type: ok ? "ok" : "error" });
            } catch (e) {
              window.MonitsUI.toast(e.message, { type: "error" });
            } finally {
              btn.disabled = false;
              btn.textContent = "Test";
            }
          });
        });
        dsHost.querySelectorAll("[data-ds-edit]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const obj = cachedDs.find((x) => x.id === btn.dataset.dsEdit);
            if (obj) openDataSourceEditor(obj);
          });
        });
        dsHost.querySelectorAll("[data-ds-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const obj = cachedDs.find((x) => x.id === btn.dataset.dsDel);
            const ok = await window.MonitsUI.confirm({
              title: "Delete Data Source",
              message: `Delete data source "${obj?.name || btn.dataset.dsDel}"?`,
              confirmLabel: "Delete",
              danger: true,
            });
            if (!ok) return;
            try {
              await window.MonitsUI.apiFetch(`/api/v1/data-sources/${encodeURIComponent(btn.dataset.dsDel)}`, { method: "DELETE" });
              window.MonitsUI.toast("Data source deleted", { type: "ok" });
              await loadDataSources();
            } catch (e) {
              window.MonitsUI.toast(e.message, { type: "error" });
            }
          });
        });
      }

      async function loadDataSources() {
        try {
          cachedDs = await window.MonitsUI.apiFetch("/api/v1/data-sources");
          renderDataSourcesTable();
        } catch (e) {
          dsHost.innerHTML = `<div class="ms-empty">${window.MonitsUI.esc(e.message)}</div>`;
        }
      }

      host.querySelector("#msAddDsBtn")?.addEventListener("click", () => openDataSourceEditor(null));
      const lockBadge = (locked, key) =>
        locked && locked[key]
          ? `<span class="ms-env-lock" title="Controlled by .env (${window.MonitsUI.esc(locked[key])})">Set by .env (${window.MonitsUI.esc(locked[key])})</span>`
          : "";

      async function renderSettings() {
        const data = await window.MonitsUI.apiFetch("/api/v1/settings");
        const locked = data.env_locked || {};
        const dis = (k) => (locked[k] ? "disabled" : "");
        body.innerHTML = `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px;">
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="ms-section-head"><h3>📹 Stream Gateway (Frigate / go2rtc)</h3></div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Gateway Base URL</span>${lockBadge(locked, "go2rtc_url")}</label>
                <div style="display:flex;gap:8px;">
                  <input class="ms-input" id="msSetGo2rtcUrl" value="${window.MonitsUI.esc(data.go2rtc_url || "")}" ${dis("go2rtc_url")}>
                  <button type="button" class="ms-btn" id="msTestGwBtn">Test</button>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label"><span>Username</span>${lockBadge(locked, "go2rtc_username")}</label>
                  <input class="ms-input" id="msSetGo2rtcUser" value="${window.MonitsUI.esc(data.go2rtc_username || "")}" ${dis("go2rtc_username")}>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label"><span>Password</span>${lockBadge(locked, "go2rtc_password")}</label>
                  <input class="ms-input" type="password" id="msSetGo2rtcPass" value="${data.go2rtc_password_set ? "••••••••" : ""}" placeholder="Optional" ${dis("go2rtc_password")}>
                </div>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Bearer Token</span>${lockBadge(locked, "go2rtc_token")}</label>
                <input class="ms-input" type="password" id="msSetGo2rtcToken" value="${data.go2rtc_token_set ? "••••••••" : ""}" placeholder="Optional" ${dis("go2rtc_token")}>
              </div>
              <div id="msGwTestOut" class="ms-field-hint"></div>
            </div>

            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="ms-section-head"><h3>📡 External Mosquitto MQTT</h3></div>
              <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label"><span>Broker Host</span>${lockBadge(locked, "mqtt_host")}</label>
                  <input class="ms-input" id="msSetMqttHost" value="${window.MonitsUI.esc(data.mqtt_host || "")}" placeholder="mosquitto" ${dis("mqtt_host")}>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label"><span>Port</span>${lockBadge(locked, "mqtt_port")}</label>
                  <input class="ms-input" type="number" id="msSetMqttPort" value="${window.MonitsUI.esc(data.mqtt_port || "1883")}" ${dis("mqtt_port")}>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label"><span>Username</span>${lockBadge(locked, "mqtt_username")}</label>
                  <input class="ms-input" id="msSetMqttUser" value="${window.MonitsUI.esc(data.mqtt_username || "")}" ${dis("mqtt_username")}>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label"><span>Password</span>${lockBadge(locked, "mqtt_password")}</label>
                  <input class="ms-input" type="password" id="msSetMqttPass" placeholder="${data.mqtt_password_set ? "Configured" : "Optional"}" ${dis("mqtt_password")}>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label"><span>Client ID</span>${lockBadge(locked, "mqtt_client_id")}</label>
                  <input class="ms-input" id="msSetMqttClient" value="${window.MonitsUI.esc(data.mqtt_client_id || "")}" ${dis("mqtt_client_id")}>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label"><span>TLS</span>${lockBadge(locked, "mqtt_tls")}</label>
                  <select class="ms-select" id="msSetMqttTls" ${dis("mqtt_tls")}>
                    <option value="false" ${data.mqtt_tls !== "true" ? "selected" : ""}>Disabled</option>
                    <option value="true" ${data.mqtt_tls === "true" ? "selected" : ""}>Enabled</option>
                  </select>
                </div>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:12px;">
              <div class="ms-section-head"><h3>⚙️ General &amp; Retention Defaults</h3></div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label"><span>Default Theme</span>${lockBadge(locked, "default_theme")}</label>
                  <select class="ms-select" id="msSetTheme" ${dis("default_theme")}>
                    <option value="neon" ${data.default_theme !== "light" ? "selected" : ""}>Neon (Dark)</option>
                    <option value="light" ${data.default_theme === "light" ? "selected" : ""}>Normal (Light)</option>
                  </select>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label"><span>Default Language</span>${lockBadge(locked, "default_language")}</label>
                  <select class="ms-select" id="msSetLang" ${dis("default_language")}>
                    <option value="en" ${data.default_language !== "id" ? "selected" : ""}>English</option>
                    <option value="id" ${data.default_language === "id" ? "selected" : ""}>Bahasa Indonesia</option>
                  </select>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label"><span>Retention (Days)</span>${lockBadge(locked, "telemetry_retention_days")}</label>
                  <input class="ms-input" type="number" min="1" max="3650" id="msSetRetention" value="${window.MonitsUI.esc(data.telemetry_retention_days || "90")}" ${dis("telemetry_retention_days")}>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label"><span>Alert Chime</span>${lockBadge(locked, "audio_chime_enabled")}</label>
                  <select class="ms-select" id="msSetChime" ${dis("audio_chime_enabled")}>
                    <option value="true" ${data.audio_chime_enabled !== "false" ? "selected" : ""}>Enabled</option>
                    <option value="false" ${data.audio_chime_enabled === "false" ? "selected" : ""}>Muted</option>
                  </select>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label"><span>Site Latitude</span>${lockBadge(locked, "site_latitude")}</label>
                  <input class="ms-input" type="number" step="0.000001" id="msSetLat" value="${window.MonitsUI.esc(data.site_latitude || "-2.575550")}" ${dis("site_latitude")}>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label"><span>Site Longitude</span>${lockBadge(locked, "site_longitude")}</label>
                  <input class="ms-input" type="number" step="0.000001" id="msSetLon" value="${window.MonitsUI.esc(data.site_longitude || "140.686402")}" ${dis("site_longitude")}>
                </div>
              </div>
            </div>
          </div>
        `;

        body.querySelector("#msTestGwBtn")?.addEventListener("click", async () => {
          const out = body.querySelector("#msGwTestOut");
          out.textContent = "Testing gateway...";
          try {
            const r = await window.MonitsUI.apiFetch("/api/v1/settings/test-gateway", {
              method: "POST",
              body: {
                url: body.querySelector("#msSetGo2rtcUrl")?.value || "",
                username: body.querySelector("#msSetGo2rtcUser")?.value || "",
                password: body.querySelector("#msSetGo2rtcPass")?.value || "",
                token: body.querySelector("#msSetGo2rtcToken")?.value || "",
              },
            });
            out.textContent = `${r.success ? "✓" : "✕"} ${r.message}`;
            out.style.color = r.success ? "var(--accent-green)" : "var(--accent-danger)";
          } catch (err) {
            out.textContent = `✕ ${err.message}`;
            out.style.color = "var(--accent-danger)";
          }
        });
      }

      host.querySelector("#msReloadEnvBtn")?.addEventListener("click", async () => {
        try {
          const r = await window.MonitsUI.apiFetch("/api/v1/settings/reload", { method: "POST" });
          window.MonitsUI.toast(r.message || "Reloaded", { type: r.success ? "ok" : "warn" });
          await renderSettings();
        } catch (e) {
          window.MonitsUI.toast(e.message, { type: "error" });
        }
      });

      host.querySelector("#msSaveSettingsBtn")?.addEventListener("click", async () => {
        const payload = {
          go2rtc_url: body.querySelector("#msSetGo2rtcUrl")?.value || "",
          go2rtc_username: body.querySelector("#msSetGo2rtcUser")?.value || "",
          go2rtc_password: body.querySelector("#msSetGo2rtcPass")?.value || "",
          go2rtc_token: body.querySelector("#msSetGo2rtcToken")?.value || "",
          mqtt_host: body.querySelector("#msSetMqttHost")?.value || "",
          mqtt_port: body.querySelector("#msSetMqttPort")?.value || "1883",
          mqtt_username: body.querySelector("#msSetMqttUser")?.value || "",
          mqtt_client_id: body.querySelector("#msSetMqttClient")?.value || "",
          mqtt_tls: body.querySelector("#msSetMqttTls")?.value || "false",
          default_theme: body.querySelector("#msSetTheme")?.value || "neon",
          default_language: body.querySelector("#msSetLang")?.value || "en",
          telemetry_retention_days: body.querySelector("#msSetRetention")?.value || "90",
          audio_chime_enabled: body.querySelector("#msSetChime")?.value || "true",
          site_latitude: body.querySelector("#msSetLat")?.value || "-2.575550",
          site_longitude: body.querySelector("#msSetLon")?.value || "140.686402",
        };
        const mp = body.querySelector("#msSetMqttPass")?.value;
        if (mp) payload.mqtt_password = mp;
        try {
          await window.MonitsUI.apiFetch("/api/v1/settings", { method: "PUT", body: { settings: payload } });
          window.MonitsUI.toast("Settings saved", { type: "ok" });
          await renderSettings();
        } catch (e) {
          window.MonitsUI.toast(e.message, { type: "error" });
        }
      });

      const pollMqtt = async () => {
        try {
          const st = await window.MonitsUI.apiFetch("/api/v1/settings/mqtt-status");
          const b = host.querySelector("#msSettingsMqttBadge");
          if (!b) return;
          if (st.is_connected) {
            b.className = "ms-badge ms-badge-green";
            b.textContent = "● MQTT Online";
          } else {
            b.className = "ms-badge ms-badge-muted";
            b.textContent = `○ MQTT ${st.status || "Disconnected"}`;
          }
        } catch (_) {}
      };
      await renderSettings();
      await loadDataSources();
      pollMqtt();
      mqttPollTimer = setInterval(pollMqtt, 5000);
    }

    async function mountTransitionalAudit(host) {
      host.innerHTML = `
        <div class="ms-page-head">
          <div>
            <h2 class="ms-page-title">📋 ${lang === "id" ? "Log Audit" : "Audit Logs"}</h2>
            <p class="ms-page-sub">${lang === "id" ? "Peristiwa keamanan, login pengguna, dan modifikasi administratif." : "Security events, user logins, and administrative modifications."}</p>
          </div>
        </div>
        <div class="ms-card" id="msAuditTableHost"><div class="ms-empty">Loading audit logs...</div></div>
      `;
      const tableHost = host.querySelector("#msAuditTableHost");
      try {
        const data = await window.MonitsUI.apiFetch("/api/v1/audit/logs?limit=100");
        let tblState = { searchQuery: "", sortKey: "created_at", sortDir: "desc", page: 1 };
        const render = (patch = {}) => {
          tblState = { ...tblState, ...patch };
          window.MonitsUI.renderDataTable(tableHost, {
            ...tblState,
            rows: data.items || [],
            searchPlaceholder: "Search action, resource, IP...",
            columns: [
              { key: "created_at", label: "Timestamp", sortable: true, render: (l) => `<span class="ms-code">${window.MonitsUI.esc(new Date(l.created_at).toLocaleString())}</span>` },
              { key: "action", label: "Action", sortable: true, render: (l) => `<span class="ms-badge ms-badge-cyan">${window.MonitsUI.esc(l.action)}</span>` },
              { key: "resource_type", label: "Resource", sortable: true, render: (l) => window.MonitsUI.esc(`${l.resource_type || "-"} ${l.resource_id ? "(" + String(l.resource_id).slice(0, 8) + ")" : ""}`) },
              { key: "ip_address", label: "IP Address", render: (l) => `<span class="ms-code">${window.MonitsUI.esc(l.ip_address || "-")}</span>` },
              { key: "details", label: "Details", searchValue: (l) => JSON.stringify(l.details || {}), render: (l) => `<span class="ms-code" style="color:var(--text-muted);">${window.MonitsUI.esc(JSON.stringify(l.details || {}).slice(0, 120))}</span>` },
            ],
            onStateChange: render,
          });
        };
        render();
      } catch (e) {
        tableHost.innerHTML = `<div class="ms-empty">${window.MonitsUI.esc(e.message)}</div>`;
      }
    }

    // ── Route Activation (ZERO full-page reloads) ──────────────────────────
    async function activateRoute(rawPath, { push = true, replace = false } = {}) {
      const path = normalizePath(rawPath);
      const meta = CANONICAL_ROUTES[path];
      currentPath = path;

      closeAllDropdowns();
      clearMqttTimer();

      if (push && window.location.pathname !== path) {
        const nextUrl = path + (path === "/racks" && window.location.search ? window.location.search : "");
        if (replace) window.history.replaceState({ path }, "", nextUrl);
        else window.history.pushState({ path }, "", nextUrl);
      }

      updateActiveNav(path);
      const panel = getPanel();

      if (meta.kind === "scene") {
        workspaceEl.classList.remove("open");
        mountedWorkspaceKey = null;
        returnParkedDrawer();
        dock.close();
        if (panel && typeof panel.setMode === "function" && panel._mode !== meta.mode) {
          panel.setMode(meta.mode);
        }
        syncTopbarFromPanel();
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
        return;
      }

      if (meta.kind === "dock") {
        workspaceEl.classList.remove("open");
        mountedWorkspaceKey = null;
        returnParkedDrawer();
        const drawerMap = { devices: "drawerDevices", cables: "drawerCables", wifi: "drawerWifiSurvey" };
        const drawerEl = document.getElementById(drawerMap[meta.drawer]);
        const bodyEl = drawerEl?.querySelector(".monits-drawer-body");
        if (drawerEl && bodyEl) {
          parkedDrawerInfo = { drawerEl, bodyEl };
          drawerEl.classList.add("open"); // keeps selectors like #drawerWifiSurvey.open compatible while body lives inside docked panel
          dock.open({
            id: meta.key,
            title: routeTitle(meta),
            icon: meta.icon,
            contentNode: bodyEl,
            onClose: () => {
              returnParkedDrawer();
            },
          });
          // Trigger existing refresh hooks for the docked module
          if (meta.drawer === "devices") {
            window.refreshDbSensorsPanel?.();
            window.refreshVirtualLightsPanel?.();
          } else if (meta.drawer === "cables") {
            window.refreshCableLayersPanel?.();
            window.refreshExistingCablesList?.();
            window.populateCableRackEndpoints?.();
          } else if (meta.drawer === "wifi") {
            window.refreshWifiSurveyPanel?.();
          }
        }
        syncTopbarFromPanel();
        return;
      }

      // Full-width Workspace view inside the SAME shell
      returnParkedDrawer();
      dock.close();
      workspaceEl.classList.add("open");

      if (mountedWorkspaceKey === meta.key) {
        syncTopbarFromPanel();
        return;
      }
      mountedWorkspaceKey = meta.key;
      workspaceInner.innerHTML = "";

      if (meta.key === "racks") {
        const rackId = new URLSearchParams(window.location.search).get("rack") || null;
        workspaceInner.innerHTML = `
          <div class="ms-page-head">
            <div>
              <h2 class="ms-page-title">🗄️ ${routeTitle(meta)}</h2>
              <p class="ms-page-sub">${lang === "id" ? "Kelola rak 4U–70U, elevasi depan/belakang, perangkat, daya, dan jejak kabel." : "Manage 4U–70U racks, front/rear elevation, hardware, power, and cable traces."}</p>
            </div>
          </div>
          <div id="racksAppRoot"></div>
        `;
        window._racksCtrl = window.RackElevationUI?.mount(document.getElementById("racksAppRoot"), {
          lang,
          rackId,
          canWrite: canWriteRacks,
          compact: false,
        });
      } else if (meta.key === "security") {
        workspaceInner.innerHTML = `
          <div class="ms-page-head">
            <div>
              <h2 class="ms-page-title">🛡️ ${routeTitle(meta)}</h2>
              <p class="ms-page-sub">${lang === "id" ? "Dinding Kamera CCTV, Akses Pintu Biometrik, Sensor Gerak & Kontak, dan Peringatan." : "CCTV Camera Wall, Biometric Door Access, Motion & Contact Sensors, and Alerts."}</p>
            </div>
          </div>
          <div id="securityAppRoot"></div>
        `;
        window._secCtrl = window.SecurityConsoleUI?.mount(document.getElementById("securityAppRoot"), {
          lang,
          canWrite: canWriteSecurity,
        });
      } else if (meta.key === "alerts") {
        workspaceInner.innerHTML = `
          <div class="ms-page-head">
            <div>
              <h2 class="ms-page-title">🔔 ${routeTitle(meta)}</h2>
              <p class="ms-page-sub">${lang === "id" ? "Aturan Ambang Batas, Linimasa Insiden Terpadu & Laporan Eksekutif." : "Threshold Rules, Unified Incident Timeline & Executive Reports."}</p>
            </div>
          </div>
          <div id="alertsAppRoot"></div>
        `;
        window._alertsCtrl = window.AlertsReportsUI?.mount(document.getElementById("alertsAppRoot"), {
          lang,
          canWrite: canWriteAlerts,
        });
      } else if (meta.key === "users") {
        await mountTransitionalUsers(workspaceInner);
      } else if (meta.key === "settings") {
        await mountTransitionalSettings(workspaceInner);
      } else if (meta.key === "audit") {
        await mountTransitionalAudit(workspaceInner);
      }

      syncTopbarFromPanel();
    }

    // ── Bind Top Bar Controls ──────────────────────────────────────────────
    topbar.querySelectorAll("[data-route]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        activateRoute(el.dataset.route, { push: true });
      });
    });

    // Dropdown toggle helper
    function bindDropdown(btnId, menuId) {
      const btn = document.getElementById(btnId);
      const menu = document.getElementById(menuId);
      if (!btn || !menu) return;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = menu.classList.contains("open");
        closeAllDropdowns();
        if (!wasOpen) {
          menu.classList.add("open");
          btn.setAttribute("aria-expanded", "true");
          if (menuId === "ms3dOptsMenu") syncTopbarFromPanel();
        }
      });
    }

    bindDropdown("btnModulesMenu", "msModulesMenu");
    bindDropdown("btnAdminMenu", "msAdminMenu");
    bindDropdown("btn3dOpts", "ms3dOptsMenu");
    bindDropdown("btnUserMenu", "msUserMenu");

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".ms-menu-wrap")) closeAllDropdowns();
    });

    // Plan picker select -> NeonPlan3D pickPlan
    document.getElementById("msPlanSelect")?.addEventListener("change", (e) => {
      const p = getPanel();
      if (p && typeof p.pickPlan === "function") p.pickPlan(e.target.value);
    });

    // Save button -> saveCurrentBuildingNow
    document.getElementById("btnSavePlan")?.addEventListener("click", () => {
      window.saveCurrentBuildingNow?.();
    });

    // 3D Options popover -> NeonPlan3D controls
    document.getElementById("ms3dQualitySelect")?.addEventListener("change", (e) => {
      const p = getPanel();
      p?.setQuality?.(e.target.value);
    });
    document.getElementById("ms3dStyleSelect")?.addEventListener("change", (e) => {
      const st = e.target.value;
      const p = getPanel();
      if (!p) return;
      p._theme = st;
      try { localStorage.setItem("neonplan3d.theme", st); } catch (_) {}
      window.__monitsCustom3dStyle = st;
      const v = p.shadowRoot?.querySelector("fp3d-view3d, nf-view3d");
      if (v) {
        v.theme = st;
        v.requestUpdate?.();
      }
      p.requestUpdate?.();
    });
    document.getElementById("ms3dMarkersSelect")?.addEventListener("change", (e) => {
      const p = getPanel();
      if (!p) return;
      p._markers = e.target.value;
      try { localStorage.setItem("neonplan3d.markers", e.target.value); } catch (_) {}
      p.requestUpdate?.();
    });
    document.getElementById("ms3dGlassWalls")?.addEventListener("input", (e) => {
      const p = getPanel();
      if (!p) return;
      p._glassWalls = Number(e.target.value);
      try { localStorage.setItem("neonplan3d.glass_walls", String(p._glassWalls)); } catch (_) {}
      p.requestUpdate?.();
    });
    document.getElementById("ms3dFpsToggle")?.addEventListener("click", (e) => {
      const p = getPanel();
      if (!p) return;
      p._stats = !p._stats;
      try { localStorage.setItem("neonplan3d.stats", p._stats ? "1" : "0"); } catch (_) {}
      e.currentTarget.setAttribute("aria-pressed", p._stats ? "true" : "false");
      p.requestUpdate?.();
    });

    // Global keyboard shortcuts (Esc closes topmost menu/dock; / focuses search)
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const openMenu = topbar.querySelector(".ms-dropdown.open");
        if (openMenu) {
          closeAllDropdowns();
          return;
        }
        if (dock.isOpen()) {
          activateRoute(getPanel()?._mode === "editor" ? "/editor" : "/", { push: true });
          return;
        }
      }
      if (e.key === "/" && !e.target.closest("input, textarea, select")) {
        const s = workspaceEl.querySelector("[data-ms-table-search]");
        if (s && workspaceEl.classList.contains("open")) {
          e.preventDefault();
          s.focus();
        }
      }
    });

    // Browser Back / Forward
    window.addEventListener("popstate", () => {
      activateRoute(window.location.pathname, { push: false });
    });

    // Override legacy toggleMonitsDrawer & navigateWithSave to route seamlessly inside ONE shell!
    window.toggleMonitsDrawer = function (which) {
      if (!which) {
        const target = getPanel()?._mode === "editor" ? "/editor" : "/";
        activateRoute(target, { push: true });
        return;
      }
      const map = { devices: "/sensors", cables: "/cables", wifi: "/wifi" };
      const targetPath = map[which] || "/";
      if (currentPath === targetPath && dock.isOpen()) {
        activateRoute(getPanel()?._mode === "editor" ? "/editor" : "/", { push: true });
      } else {
        activateRoute(targetPath, { push: true });
      }
    };

    window.navigateWithSave = async function (url) {
      try {
        if (getPanel()?._mode === "editor" && typeof window.saveCurrentBuildingNow === "function") {
          await window.saveCurrentBuildingNow(true);
        }
      } catch (_) {}
      const u = new URL(url, window.location.origin);
      if (CANONICAL_ROUTES[u.pathname.replace(/\/+$/, "") || "/"]) {
        if (u.search) window.history.replaceState({}, "", u.pathname + u.search);
        activateRoute(u.pathname, { push: true });
      } else {
        window.location.href = url;
      }
    };

    // Keep top bar synchronized with NeonPlan3D panel state
    setInterval(syncTopbarFromPanel, 600);

    // Activate initial route on boot
    activateRoute(config.initialRoute || window.location.pathname, { push: false, replace: true });

    const api = {
      navigate: (path, opts) => activateRoute(path, { push: true, ...(opts || {}) }),
      getCurrentPath: () => currentPath,
      dock,
      syncTopbarFromPanel,
    };
    window.MonitsRouter = api;
    window.MonitsShell = api;
    return api;
  }

  window.MonitsShellInit = initShell;
})();
