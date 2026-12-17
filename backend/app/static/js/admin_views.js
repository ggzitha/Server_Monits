/**
 * admin_views.js — Step 2 Unified Admin Workspace Views (Users & Roles, Settings, Audit Logs)
 *
 * Uses ONE Design System (design-system.css + ui_kit.js) inside the persistent SPA shell:
 * - Users & Roles: search, role/status filters, bulk actions (enable/disable/delete),
 *   full CRUD inspector in #monitsDock (edit email, multi-roles, active toggle, password reset,
 *   2FA reset, delete confirm), plus Roles & Permissions CRUD editor.
 * - Settings: tabbed layout (General & Site, Frigate / go2rtc, Mosquitto MQTT with live test,
 *   Sensor & Grafana Data Sources full CRUD), read-only `.env` lock badges, Reload .env.
 * - Audit Logs: server-filtered & paginated table (search, action, resource, date range),
 *   CSV/JSON export, deep links into SPA routes, and JSON Event Inspector in #monitsDock.
 */
(function () {
  "use strict";

  const I18N = {
    en: {
      users_title: "Users & Roles",
      users_sub: "Manage accounts, RBAC roles, permissions, 2FA, and access lifecycle.",
      tab_users: "Users",
      tab_roles: "Roles & Permissions",
      new_user: "+ New User",
      new_role: "+ New Role",
      settings_title: "Settings",
      settings_sub: "Platform defaults, Frigate go2rtc gateway, Mosquitto MQTT, and Sensor/Grafana data sources.",
      tab_general: "General & Site",
      tab_frigate: "Frigate / go2rtc",
      tab_mqtt: "Mosquitto MQTT",
      tab_ds: "Sensor & Grafana Data Sources",
      audit_title: "Audit Logs",
      audit_sub: "Filterable security trail, logins, and administrative changes with deep links.",
      save: "Save Changes",
      cancel: "Cancel",
      del: "Delete",
      edit: "Edit",
      test: "Test",
      enable: "Enable",
      disable: "Disable",
      active: "Active",
      disabled: "Disabled",
      all: "All",
      reload_env: "Reload .env",
      save_settings: "Save Settings",
      unsaved: "Unsaved changes",
      export_csv: "Export CSV",
      export_json: "Export JSON",
    },
    id: {
      users_title: "Pengguna & Peran",
      users_sub: "Kelola akun, peran RBAC, izin, 2FA, dan kontrol akses.",
      tab_users: "Pengguna",
      tab_roles: "Peran & Izin",
      new_user: "+ Pengguna Baru",
      new_role: "+ Peran Baru",
      settings_title: "Pengaturan",
      settings_sub: "Preferensi sistem, gateway Frigate go2rtc, Mosquitto MQTT, dan sumber data sensor/Grafana.",
      tab_general: "Umum & Lokasi",
      tab_frigate: "Frigate / go2rtc",
      tab_mqtt: "Mosquitto MQTT",
      tab_ds: "Sumber Data Sensor & Grafana",
      audit_title: "Log Audit",
      audit_sub: "Jejak keamanan, login, dan perubahan administratif dengan filter dan ekspor.",
      save: "Simpan Perubahan",
      cancel: "Batal",
      del: "Hapus",
      edit: "Ubah",
      test: "Uji",
      enable: "Aktifkan",
      disable: "Nonaktifkan",
      active: "Aktif",
      disabled: "Nonaktif",
      all: "Semua",
      reload_env: "Muat Ulang .env",
      save_settings: "Simpan Pengaturan",
      unsaved: "Belum disimpan",
      export_csv: "Ekspor CSV",
      export_json: "Ekspor JSON",
    },
  };

  function tr(lang, key) {
    const l = (lang || "en").startsWith("id") ? "id" : "en";
    return (I18N[l] && I18N[l][key]) || I18N.en[key] || key;
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 1. USERS & ROLES VIEW (Full CRUD + Bulk + 2FA Reset + Role Editor)
  // ═════════════════════════════════════════════════════════════════════════
  async function mountUsers(host, opts = {}) {
    const { lang = "en", dock, canWriteUsers = false, canWriteRoles = false } = opts;
    const UI = window.MonitsUI;
    const esc = UI.esc;

    const state = {
      tab: "users",
      users: [],
      roles: [],
      availablePermissions: {},
      roleFilter: "",
      statusFilter: "",
      searchQuery: "",
      sortKey: "username",
      sortDir: "asc",
      page: 1,
      selectedIds: new Set(),
      activeUserId: null,
      activeRoleId: null,
    };

    host.innerHTML = `
      <div class="ms-page-head">
        <div>
          <h2 class="ms-page-title">👥 ${tr(lang, "users_title")}</h2>
          <p class="ms-page-sub">${tr(lang, "users_sub")}</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;" id="msUsersHeadActions"></div>
      </div>
      <div class="ms-tabs" id="msUsersTabs">
        <button type="button" class="ms-tab active" data-utab="users">👥 ${tr(lang, "tab_users")}</button>
        <button type="button" class="ms-tab" data-utab="roles">🔑 ${tr(lang, "tab_roles")}</button>
      </div>
      <div id="msUsersContent" class="ms-card">
        <div class="ms-skeleton" style="width:60%;margin-bottom:10px;"></div>
        <div class="ms-skeleton" style="width:90%;"></div>
      </div>
    `;

    const headActions = host.querySelector("#msUsersHeadActions");
    const contentEl = host.querySelector("#msUsersContent");

    async function fetchAll() {
      const [uRes, rRes] = await Promise.all([
        UI.apiFetch("/api/v1/users?limit=200"),
        UI.apiFetch("/api/v1/roles").catch(() => ({ roles: [], available_permissions: {} })),
      ]);
      state.users = uRes.items || [];
      state.roles = rRes.roles || [];
      state.availablePermissions = rRes.available_permissions || {};
      // Prune stale selections
      const validIds = new Set(state.users.map((u) => u.id));
      state.selectedIds = new Set([...state.selectedIds].filter((id) => validIds.has(id)));
      render();
    }

    function openUserDock(user = null) {
      const isEdit = Boolean(user);
      state.activeUserId = user?.id || null;
      const roleOptions = state.roles.length
        ? state.roles.map((r) => r.name)
        : ["Admin", "Operator", "Security Officer", "Viewer"];
      const defaultRole = roleOptions.includes("Viewer") ? "Viewer" : roleOptions[0];
      const userRoles = new Set(user?.roles || [defaultRole]);

      dock.open({
        id: isEdit ? `user_edit_${user.id}` : "user_create",
        title: isEdit ? `User: ${user.username}` : "New User",
        icon: "👤",
        contentHtml: `
          <form id="msUserInspectorForm" style="display:flex;flex-direction:column;gap:12px;">
            <div id="msUserDirtyBadge" class="ms-badge ms-badge-amber" style="display:none;align-self:flex-start;">${tr(lang, "unsaved")}</div>
            <div id="msUserFormErr" class="ms-field-error" style="display:none;"></div>
            <div class="ms-field">
              <label class="ms-field-label">Username</label>
              <input class="ms-input" name="username" value="${esc(user?.username || "")}" ${isEdit ? "disabled" : "required minlength='2'"} placeholder="e.g. operator_01">
            </div>
            <div class="ms-field">
              <label class="ms-field-label">Email</label>
              <input class="ms-input" type="email" name="email" value="${esc(user?.email || "")}" required ${!canWriteUsers ? "disabled" : ""} placeholder="user@datacenter.internal">
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${isEdit ? "Reset Password (leave blank to keep current)" : "Password (min 8 chars)"}</label>
              <input class="ms-input" type="password" name="password" ${isEdit ? "" : "required"} minlength="8" autocomplete="new-password" ${!canWriteUsers ? "disabled" : ""} placeholder="${isEdit ? "Optional new password" : "Minimum 8 characters"}">
            </div>
            <div class="ms-field">
              <label class="ms-field-label">Roles</label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);">
                ${roleOptions
                  .map(
                    (rn) => `
                  <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
                    <input type="checkbox" name="roles" value="${esc(rn)}" ${userRoles.has(rn) ? "checked" : ""} ${!canWriteUsers ? "disabled" : ""}>
                    <span>${esc(rn)}</span>
                  </label>`
                  )
                  .join("")}
              </div>
            </div>
            ${
              isEdit
                ? `
              <div class="ms-field">
                <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
                  <input type="checkbox" name="is_active" ${user.is_active ? "checked" : ""} ${!canWriteUsers ? "disabled" : ""}>
                  <span>Account Active (uncheck to disable login)</span>
                </label>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;padding:10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);">
                <div>
                  <div style="font-size:13px;font-weight:600;">Two-Factor Auth (2FA)</div>
                  <div class="ms-field-hint">${user.is_totp_enabled ? "TOTP 2FA is active for this account." : "Not enrolled."}</div>
                </div>
                ${
                  canWriteUsers
                    ? `<button type="button" class="ms-btn ms-btn-sm" id="msReset2faBtn" ${!user.is_totp_enabled ? "disabled" : ""}>Reset 2FA</button>`
                    : ""
                }
              </div>
              ${
                canWriteUsers
                  ? `<div style="padding-top:8px;border-top:1px solid var(--border-subtle);display:flex;justify-content:space-between;align-items:center;">
                      <span class="ms-field-hint">Permanently removes account & active sessions.</span>
                      <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="msDeleteUserBtn">🗑️ ${tr(lang, "del")}</button>
                    </div>`
                  : ""
              }`
                : ""
            }
          </form>
        `,
        footerHtml: canWriteUsers
          ? `<button type="button" class="ms-btn" id="msUserCancelBtn">${tr(lang, "cancel")}</button>
             <button type="button" class="ms-btn ms-btn-primary" id="msUserSaveBtn">💾 ${tr(lang, "save")}</button>`
          : `<button type="button" class="ms-btn" id="msUserCancelBtn">Close</button>`,
        onClose: () => {
          state.activeUserId = null;
          render();
        },
      });

      const form = dock.bodyEl.querySelector("#msUserInspectorForm");
      const dirtyBadge = dock.bodyEl.querySelector("#msUserDirtyBadge");
      const errBox = dock.bodyEl.querySelector("#msUserFormErr");
      form?.addEventListener("input", () => {
        if (dirtyBadge) dirtyBadge.style.display = "inline-flex";
      });

      dock.footEl.querySelector("#msUserCancelBtn")?.addEventListener("click", () => dock.close());

      dock.bodyEl.querySelector("#msReset2faBtn")?.addEventListener("click", async () => {
        const ok = await UI.confirm({
          title: "Reset Two-Factor Authentication",
          message: `Disable TOTP 2FA and remove recovery codes for "${user.username}"?`,
          confirmLabel: "Reset 2FA",
          danger: true,
        });
        if (!ok) return;
        try {
          await UI.apiFetch(`/api/v1/users/${user.id}/reset-2fa`, { method: "POST" });
          UI.toast(`2FA reset for ${user.username}`, { type: "ok" });
          await fetchAll();
          const refreshed = state.users.find((u) => u.id === user.id);
          if (refreshed) openUserDock(refreshed);
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });

      dock.bodyEl.querySelector("#msDeleteUserBtn")?.addEventListener("click", async () => {
        const ok = await UI.confirm({
          title: "Delete User",
          message: `Delete user "${user.username}"? All sessions and API tokens belonging to this user will be removed.`,
          confirmLabel: "Delete User",
          danger: true,
        });
        if (!ok) return;
        try {
          await UI.apiFetch(`/api/v1/users/${user.id}`, { method: "DELETE" });
          UI.toast(`Deleted user ${user.username}`, { type: "ok" });
          dock.close();
          await fetchAll();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });

      dock.footEl.querySelector("#msUserSaveBtn")?.addEventListener("click", async () => {
        errBox.style.display = "none";
        const fd = new FormData(form);
        const chosenRoles = form.querySelectorAll('input[name="roles"]:checked');
        const roleNames = Array.from(chosenRoles).map((c) => c.value);
        if (roleNames.length === 0) {
          errBox.textContent = "Please select at least one role.";
          errBox.style.display = "block";
          return;
        }
        const pw = String(fd.get("password") || "");
        if ((!isEdit && pw.length < 8) || (isEdit && pw && pw.length < 8)) {
          errBox.textContent = "Password must be at least 8 characters.";
          errBox.style.display = "block";
          return;
        }
        try {
          if (isEdit) {
            const payload = {
              email: String(fd.get("email") || "").trim(),
              role_names: roleNames,
              is_active: Boolean(form.querySelector('input[name="is_active"]')?.checked),
            };
            if (pw) payload.password = pw;
            await UI.apiFetch(`/api/v1/users/${user.id}`, { method: "PUT", body: payload });
            UI.toast(`Updated user ${user.username}`, { type: "ok" });
          } else {
            await UI.apiFetch("/api/v1/users", {
              method: "POST",
              body: {
                username: String(fd.get("username") || "").trim(),
                email: String(fd.get("email") || "").trim(),
                password: pw,
                role_names: roleNames,
              },
            });
            UI.toast("User created", { type: "ok" });
          }
          dock.close();
          await fetchAll();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = "block";
        }
      });
    }

    function openRoleDock(role = null) {
      const isEdit = Boolean(role);
      const isSystem = Boolean(role?.is_system);
      const readOnly = !canWriteRoles || isSystem;
      const rolePerms = new Set(role?.permissions || []);

      // Group permissions by domain prefix (e.g. users:read -> users)
      const groups = {};
      Object.entries(state.availablePermissions).forEach(([pKey, pDesc]) => {
        const grp = pKey.split(":")[0] || "general";
        (groups[grp] = groups[grp] || []).push({ key: pKey, desc: pDesc });
      });

      const permGroupsHtml = Object.entries(groups)
        .map(
          ([grp, list]) => `
          <div style="padding:8px 10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);">
            <div style="font-size:12px;font-weight:600;color:var(--accent-cyan);margin-bottom:6px;text-transform:capitalize;">${esc(grp)}</div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              ${list
                .map(
                  (p) => `
                <label style="display:flex;align-items:flex-start;gap:7px;font-size:12.5px;cursor:pointer;">
                  <input type="checkbox" name="permissions" value="${esc(p.key)}" ${rolePerms.has(p.key) ? "checked" : ""} ${readOnly ? "disabled" : ""}>
                  <span><code class="ms-code">${esc(p.key)}</code> <span style="color:var(--text-muted);">— ${esc(p.desc)}</span></span>
                </label>`
                )
                .join("")}
            </div>
          </div>`
        )
        .join("");

      dock.open({
        id: isEdit ? `role_edit_${role.id}` : "role_create",
        title: isEdit ? `Role: ${role.name}` : "New Custom Role",
        icon: "🔑",
        contentHtml: `
          <form id="msRoleForm" style="display:flex;flex-direction:column;gap:12px;">
            ${isSystem ? `<div class="ms-badge ms-badge-amber" style="align-self:flex-start;">Built-in system role (read-only)</div>` : ""}
            <div id="msRoleErr" class="ms-field-error" style="display:none;"></div>
            <div class="ms-field">
              <label class="ms-field-label">Role Name</label>
              <input class="ms-input" name="name" value="${esc(role?.name || "")}" ${isEdit || readOnly ? "disabled" : "required"} placeholder="e.g. Rack Technician">
            </div>
            <div class="ms-field">
              <label class="ms-field-label">Description</label>
              <input class="ms-input" name="description" value="${esc(role?.description || "")}" ${readOnly ? "disabled" : ""} placeholder="What this role can manage">
            </div>
            <div class="ms-field">
              <label class="ms-field-label">Permissions (${rolePerms.size})</label>
              <div style="display:flex;flex-direction:column;gap:8px;">${permGroupsHtml}</div>
            </div>
            ${
              isEdit && !isSystem && canWriteRoles
                ? `<div style="padding-top:8px;border-top:1px solid var(--border-subtle);display:flex;justify-content:flex-end;">
                    <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="msDelRoleBtn">🗑️ Delete Role</button>
                  </div>`
                : ""
            }
          </form>
        `,
        footerHtml: !readOnly
          ? `<button type="button" class="ms-btn" id="msRoleCancelBtn">${tr(lang, "cancel")}</button>
             <button type="button" class="ms-btn ms-btn-primary" id="msRoleSaveBtn">💾 ${tr(lang, "save")}</button>`
          : `<button type="button" class="ms-btn" id="msRoleCancelBtn">Close</button>`,
      });

      const form = dock.bodyEl.querySelector("#msRoleForm");
      const errBox = dock.bodyEl.querySelector("#msRoleErr");
      dock.footEl.querySelector("#msRoleCancelBtn")?.addEventListener("click", () => dock.close());

      dock.bodyEl.querySelector("#msDelRoleBtn")?.addEventListener("click", async () => {
        const ok = await UI.confirm({
          title: "Delete Role",
          message: `Delete custom role "${role.name}"?`,
          confirmLabel: "Delete",
          danger: true,
        });
        if (!ok) return;
        try {
          await UI.apiFetch(`/api/v1/roles/${role.id}`, { method: "DELETE" });
          UI.toast(`Deleted role ${role.name}`, { type: "ok" });
          dock.close();
          await fetchAll();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });

      dock.footEl.querySelector("#msRoleSaveBtn")?.addEventListener("click", async () => {
        errBox.style.display = "none";
        const fd = new FormData(form);
        const perms = Array.from(form.querySelectorAll('input[name="permissions"]:checked')).map((c) => c.value);
        try {
          if (isEdit) {
            await UI.apiFetch(`/api/v1/roles/${role.id}`, {
              method: "PUT",
              body: { description: String(fd.get("description") || ""), permissions: perms },
            });
            UI.toast(`Updated role ${role.name}`, { type: "ok" });
          } else {
            await UI.apiFetch("/api/v1/roles", {
              method: "POST",
              body: {
                name: String(fd.get("name") || "").trim(),
                description: String(fd.get("description") || ""),
                permissions: perms,
              },
            });
            UI.toast("Custom role created", { type: "ok" });
          }
          dock.close();
          await fetchAll();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = "block";
        }
      });
    }

    async function runBulk(action) {
      const ids = [...state.selectedIds];
      if (!ids.length) return;
      const ok = await UI.confirm({
        title: `Bulk ${action}`,
        message: `Apply "${action}" to ${ids.length} selected user(s)?`,
        confirmLabel: action.charAt(0).toUpperCase() + action.slice(1),
        danger: action === "delete" || action === "disable",
      });
      if (!ok) return;
      try {
        const res = await UI.apiFetch("/api/v1/users/bulk", { method: "POST", body: { action, user_ids: ids } });
        state.selectedIds.clear();
        UI.toast(`Bulk ${action}: ${res.affected} user(s) updated`, { type: "ok" });
        await fetchAll();
      } catch (err) {
        UI.toast(err.message, { type: "error" });
      }
    }

    function render() {
      host.querySelectorAll("#msUsersTabs .ms-tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.utab === state.tab);
      });

      if (state.tab === "users") {
        headActions.innerHTML = canWriteUsers
          ? `<button type="button" class="ms-btn ms-btn-primary" id="msNewUserBtn">${tr(lang, "new_user")}</button>`
          : "";
        headActions.querySelector("#msNewUserBtn")?.addEventListener("click", () => openUserDock(null));

        const filtered = state.users.filter((u) => {
          if (state.roleFilter && !(u.roles || []).includes(state.roleFilter)) return false;
          if (state.statusFilter === "active" && !u.is_active) return false;
          if (state.statusFilter === "disabled" && u.is_active) return false;
          return true;
        });

        const roleOpts = state.roles.map((r) => `<option value="${esc(r.name)}" ${state.roleFilter === r.name ? "selected" : ""}>${esc(r.name)}</option>`).join("");
        const bulkBar =
          canWriteUsers && state.selectedIds.size > 0
            ? `<span class="ms-badge ms-badge-cyan">${state.selectedIds.size} selected</span>
               <button type="button" class="ms-btn ms-btn-sm" data-bulk="enable">${tr(lang, "enable")}</button>
               <button type="button" class="ms-btn ms-btn-sm" data-bulk="disable">${tr(lang, "disable")}</button>
               <button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-bulk="delete">${tr(lang, "del")}</button>`
            : "";

        UI.renderDataTable(contentEl, {
          rows: filtered,
          selectable: canWriteUsers,
          selectedIds: state.selectedIds,
          activeRowId: state.activeUserId,
          searchQuery: state.searchQuery,
          sortKey: state.sortKey,
          sortDir: state.sortDir,
          page: state.page,
          searchPlaceholder: "Search username or email...",
          toolbarExtraHtml: `
            ${bulkBar}
            <select class="ms-select" id="msUserRoleFilter" style="width:auto;min-height:34px;padding:4px 10px;">
              <option value="">Role: ${tr(lang, "all")}</option>
              ${roleOpts}
            </select>
            <select class="ms-select" id="msUserStatusFilter" style="width:auto;min-height:34px;padding:4px 10px;">
              <option value="" ${!state.statusFilter ? "selected" : ""}>Status: ${tr(lang, "all")}</option>
              <option value="active" ${state.statusFilter === "active" ? "selected" : ""}>${tr(lang, "active")}</option>
              <option value="disabled" ${state.statusFilter === "disabled" ? "selected" : ""}>${tr(lang, "disabled")}</option>
            </select>
          `,
          columns: [
            { key: "username", label: "Username", sortable: true, render: (u) => `<strong>${esc(u.username)}</strong>` },
            { key: "email", label: "Email", sortable: true },
            {
              key: "roles",
              label: "Roles",
              searchValue: (u) => (u.roles || []).join(" "),
              render: (u) => (u.roles || []).map((r) => `<span class="ms-badge ms-badge-cyan">${esc(r)}</span>`).join(" "),
            },
            {
              key: "is_totp_enabled",
              label: "2FA",
              render: (u) => (u.is_totp_enabled ? `<span class="ms-badge ms-badge-green">Enabled</span>` : `<span class="ms-badge ms-badge-muted">Off</span>`),
            },
            {
              key: "is_active",
              label: "Status",
              render: (u) => (u.is_active ? `<span class="ms-badge ms-badge-green">${tr(lang, "active")}</span>` : `<span class="ms-badge ms-badge-red">${tr(lang, "disabled")}</span>`),
            },
            {
              key: "created_at",
              label: "Created",
              sortable: true,
              render: (u) => `<span style="color:var(--text-muted);font-size:12px;">${u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</span>`,
            },
            {
              key: "_act",
              label: "Actions",
              render: (u) => `<button type="button" class="ms-btn ms-btn-sm" data-open-user="${esc(u.id)}">${canWriteUsers ? tr(lang, "edit") : "Inspect"}</button>`,
            },
          ],
          onRowClick: (u) => openUserDock(u),
          onStateChange: (patch) => {
            Object.assign(state, patch);
            render();
          },
        });

        contentEl.querySelector("#msUserRoleFilter")?.addEventListener("change", (e) => {
          state.roleFilter = e.target.value;
          state.page = 1;
          render();
        });
        contentEl.querySelector("#msUserStatusFilter")?.addEventListener("change", (e) => {
          state.statusFilter = e.target.value;
          state.page = 1;
          render();
        });
        contentEl.querySelectorAll("[data-bulk]").forEach((btn) => {
          btn.addEventListener("click", () => runBulk(btn.dataset.bulk));
        });
        contentEl.querySelectorAll("[data-open-user]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const u = state.users.find((x) => x.id === btn.dataset.openUser);
            if (u) openUserDock(u);
          });
        });
      } else {
        headActions.innerHTML = canWriteRoles
          ? `<button type="button" class="ms-btn ms-btn-primary" id="msNewRoleBtn">${tr(lang, "new_role")}</button>`
          : "";
        headActions.querySelector("#msNewRoleBtn")?.addEventListener("click", () => openRoleDock(null));

        UI.renderDataTable(contentEl, {
          rows: state.roles,
          searchPlaceholder: "Search roles or permissions...",
          columns: [
            {
              key: "name",
              label: "Role",
              sortable: true,
              render: (r) => `<strong>${esc(r.name)}</strong> ${r.is_system ? `<span class="ms-badge ms-badge-muted">System</span>` : `<span class="ms-badge ms-badge-cyan">Custom</span>`}`,
            },
            { key: "description", label: "Description" },
            {
              key: "permissions",
              label: "Permissions",
              searchValue: (r) => (r.permissions || []).join(" "),
              render: (r) => {
                const p = r.permissions || [];
                const preview = p.slice(0, 4).map((x) => `<span class="ms-badge ms-badge-muted">${esc(x)}</span>`).join(" ");
                return preview + (p.length > 4 ? ` <span class="ms-field-hint">+${p.length - 4} more</span>` : "");
              },
            },
            {
              key: "_act",
              label: "Actions",
              render: (r) => `<button type="button" class="ms-btn ms-btn-sm" data-open-role="${esc(r.id)}">${r.is_system || !canWriteRoles ? "Inspect" : tr(lang, "edit")}</button>`,
            },
          ],
          onRowClick: (r) => openRoleDock(r),
          onStateChange: () => {},
        });

        contentEl.querySelectorAll("[data-open-role]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const r = state.roles.find((x) => x.id === btn.dataset.openRole);
            if (r) openRoleDock(r);
          });
        });
      }
    }

    host.querySelectorAll("#msUsersTabs .ms-tab").forEach((b) => {
      b.addEventListener("click", () => {
        state.tab = b.dataset.utab;
        dock.close();
        render();
      });
    });

    await fetchAll();
    return { destroy: () => {} };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 2. SETTINGS VIEW (Tabbed, .env Lock Badges, Test Actions, Full DS CRUD)
  // ═════════════════════════════════════════════════════════════════════════
  async function mountSettings(host, opts = {}) {
    const { lang = "en", dock, canWrite = false } = opts;
    const UI = window.MonitsUI;
    const esc = UI.esc;

    const state = {
      tab: "general",
      data: {},
      locked: {},
      dataSources: [],
      dsSearch: "",
      dsTypeFilter: "",
      dirty: false,
      mqttTimer: null,
    };

    host.innerHTML = `
      <div class="ms-page-head">
        <div>
          <h2 class="ms-page-title">⚙️ ${tr(lang, "settings_title")}</h2>
          <p class="ms-page-sub">${tr(lang, "settings_sub")}</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <span id="msSettingsDirty" class="ms-badge ms-badge-amber" style="display:none;">${tr(lang, "unsaved")}</span>
          <span id="msSettingsMqttBadge" class="ms-badge ms-badge-muted">MQTT: Checking...</span>
          ${canWrite ? `<button type="button" class="ms-btn" id="msReloadEnvBtn" title="Re-read .env file (Docker requires container restart for env_file changes)">🔄 ${tr(lang, "reload_env")}</button>` : ""}
          ${canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="msSaveSettingsBtn">💾 ${tr(lang, "save_settings")}</button>` : ""}
        </div>
      </div>
      <div class="ms-tabs" id="msSettingsTabs">
        <button type="button" class="ms-tab active" data-stab="general">⚙️ ${tr(lang, "tab_general")}</button>
        <button type="button" class="ms-tab" data-stab="frigate">📹 ${tr(lang, "tab_frigate")}</button>
        <button type="button" class="ms-tab" data-stab="mqtt">📡 ${tr(lang, "tab_mqtt")}</button>
        <button type="button" class="ms-tab" data-stab="datasources">🗄️ ${tr(lang, "tab_ds")}</button>
      </div>
      <div id="msSettingsBody"></div>
    `;

    const bodyEl = host.querySelector("#msSettingsBody");
    const dirtyEl = host.querySelector("#msSettingsDirty");

    function markDirty(val = true) {
      state.dirty = val;
      if (dirtyEl) dirtyEl.style.display = val ? "inline-flex" : "none";
    }

    function lockBadge(key) {
      return state.locked[key]
        ? `<span class="ms-env-lock" title="Precedence: .env > DB > default">Set by .env (${esc(state.locked[key])})</span>`
        : "";
    }

    function disAttr(key) {
      return !canWrite || state.locked[key] ? "disabled" : "";
    }

    async function loadSettingsData() {
      const [sRes, dsRes] = await Promise.all([
        UI.apiFetch("/api/v1/settings"),
        UI.apiFetch("/api/v1/data-sources").catch(() => []),
      ]);
      state.data = sRes || {};
      state.locked = sRes.env_locked || {};
      state.dataSources = Array.isArray(dsRes) ? dsRes : [];
      markDirty(false);
      renderTab();
    }

    function openDataSourceDock(existing = null) {
      const isEdit = Boolean(existing);
      const cfg = existing?.config || {};
      const stype = existing?.source_type || "mysql";
      dock.open({
        id: isEdit ? `ds_edit_${existing.id}` : "ds_create",
        title: isEdit ? `Data Source: ${existing.name}` : "New Data Source",
        icon: "🗄️",
        contentHtml: `
          <form id="msDsForm" style="display:flex;flex-direction:column;gap:12px;">
            ${existing?.env_managed ? `<div class="ms-env-lock" style="align-self:flex-start;">Seeded via .env (DATASOURCE_*)</div>` : ""}
            <div class="ms-field">
              <label class="ms-field-label">Name</label>
              <input class="ms-input" name="name" required value="${esc(existing?.name || "")}" placeholder="e.g. Grafana MySQL Sensor DB">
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
                <div class="ms-field"><label class="ms-field-label">Host / IP</label><input class="ms-input" name="host" value="${esc(cfg.host || "")}" placeholder="10.101.0.1"></div>
                <div class="ms-field"><label class="ms-field-label">Port</label><input class="ms-input" type="number" name="port" value="${esc(cfg.port || (stype === "postgresql" ? 5432 : 3306))}"></div>
              </div>
              <div class="ms-field"><label class="ms-field-label">Database</label><input class="ms-input" name="database" value="${esc(cfg.database || "")}" placeholder="telemetry"></div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div class="ms-field"><label class="ms-field-label">Username</label><input class="ms-input" name="username" value="${esc(cfg.username || "")}" placeholder="grafana_reader"></div>
                <div class="ms-field"><label class="ms-field-label">Password</label><input class="ms-input" type="password" name="password" placeholder="${cfg.password ? "Configured (leave blank to keep)" : "Password"}"></div>
              </div>
            </div>
            <div id="msDsUrlGroup" class="ms-field" style="display:none;">
              <label class="ms-field-label">Endpoint URL / File Path</label>
              <input class="ms-input" name="url" value="${esc(cfg.url || cfg.path || "")}" placeholder="http://10.101.0.1:8080/metrics or ./data.db">
            </div>
            <div class="ms-field">
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
                <input type="checkbox" name="is_active" ${existing?.is_active !== false ? "checked" : ""}>
                <span>Active</span>
              </label>
            </div>
          </form>
        `,
        footerHtml: `
          <button type="button" class="ms-btn" id="msDsCancelBtn">${tr(lang, "cancel")}</button>
          <button type="button" class="ms-btn ms-btn-primary" id="msDsSaveBtn">💾 ${tr(lang, "save")}</button>
        `,
      });

      const form = dock.bodyEl.querySelector("#msDsForm");
      const typeSel = dock.bodyEl.querySelector("#msDsTypeSel");
      const sqlGrp = dock.bodyEl.querySelector("#msDsSqlGroup");
      const urlGrp = dock.bodyEl.querySelector("#msDsUrlGroup");
      const syncType = () => {
        const v = typeSel.value;
        const isSql = v === "mysql" || v === "postgresql";
        sqlGrp.style.display = isSql ? "flex" : "none";
        urlGrp.style.display = isSql ? "none" : "flex";
        if (!isEdit && isSql) {
          const p = form.querySelector('input[name="port"]');
          if (p) p.value = v === "postgresql" ? "5432" : "3306";
        }
      };
      typeSel.addEventListener("change", syncType);
      syncType();

      dock.footEl.querySelector("#msDsCancelBtn")?.addEventListener("click", () => dock.close());
      dock.footEl.querySelector("#msDsSaveBtn")?.addEventListener("click", async () => {
        const fd = new FormData(form);
        const name = String(fd.get("name") || "").trim();
        if (!name) {
          UI.toast("Data source name is required", { type: "error" });
          return;
        }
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
        const isActive = Boolean(form.querySelector('input[name="is_active"]')?.checked);
        try {
          if (isEdit) {
            await UI.apiFetch(`/api/v1/data-sources/${encodeURIComponent(existing.id)}`, {
              method: "PUT",
              body: { name, config: newCfg, is_active: isActive },
            });
            UI.toast("Data source updated", { type: "ok" });
          } else {
            await UI.apiFetch("/api/v1/data-sources", {
              method: "POST",
              body: { name, source_type: t, config: newCfg, is_active: isActive },
            });
            UI.toast("Data source created", { type: "ok" });
          }
          dock.close();
          await loadSettingsData();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
    }

    function renderTab() {
      host.querySelectorAll("#msSettingsTabs .ms-tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.stab === state.tab);
      });
      const d = state.data;

      if (state.tab === "general") {
        bodyEl.innerHTML = `
          <div class="ms-card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;">
            <div class="ms-field">
              <label class="ms-field-label"><span>Default Theme</span>${lockBadge("default_theme")}</label>
              <select class="ms-select" data-skey="default_theme" ${disAttr("default_theme")}>
                <option value="neon" ${d.default_theme !== "light" ? "selected" : ""}>Neon (Dark)</option>
                <option value="light" ${d.default_theme === "light" ? "selected" : ""}>Normal (Light)</option>
              </select>
              <span class="ms-field-hint">Default for new users; each user can still switch their own theme.</span>
            </div>
            <div class="ms-field">
              <label class="ms-field-label"><span>Default Language</span>${lockBadge("default_language")}</label>
              <select class="ms-select" data-skey="default_language" ${disAttr("default_language")}>
                <option value="en" ${d.default_language !== "id" ? "selected" : ""}>English (en)</option>
                <option value="id" ${d.default_language === "id" ? "selected" : ""}>Bahasa Indonesia (id)</option>
              </select>
            </div>
            <div class="ms-field">
              <label class="ms-field-label"><span>Default 3D Quality</span>${lockBadge("ui_default_quality")}</label>
              <select class="ms-select" data-skey="ui_default_quality" ${disAttr("ui_default_quality")}>
                <option value="auto" ${d.ui_default_quality === "auto" || !d.ui_default_quality ? "selected" : ""}>Auto</option>
                <option value="low" ${d.ui_default_quality === "low" ? "selected" : ""}>Low (Wall Tablets)</option>
                <option value="high" ${d.ui_default_quality === "high" ? "selected" : ""}>High</option>
              </select>
            </div>
            <div class="ms-field">
              <label class="ms-field-label"><span>Alert Audio Chime</span>${lockBadge("audio_chime_enabled")}</label>
              <select class="ms-select" data-skey="audio_chime_enabled" ${disAttr("audio_chime_enabled")}>
                <option value="true" ${d.audio_chime_enabled !== "false" ? "selected" : ""}>Enabled</option>
                <option value="false" ${d.audio_chime_enabled === "false" ? "selected" : ""}>Muted</option>
              </select>
            </div>
            <div class="ms-field">
              <label class="ms-field-label"><span>Telemetry Retention (Days)</span>${lockBadge("telemetry_retention_days")}</label>
              <input class="ms-input" type="number" min="1" max="3650" data-skey="telemetry_retention_days" value="${esc(d.telemetry_retention_days || "90")}" ${disAttr("telemetry_retention_days")}>
              <span class="ms-field-hint">Applies only to local telemetry; external SQL data sources are read-only.</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label"><span>Site Latitude</span>${lockBadge("site_latitude")}</label>
                <input class="ms-input" type="number" step="0.000001" data-skey="site_latitude" value="${esc(d.site_latitude || "-2.575550")}" ${disAttr("site_latitude")}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Site Longitude</span>${lockBadge("site_longitude")}</label>
                <input class="ms-input" type="number" step="0.000001" data-skey="site_longitude" value="${esc(d.site_longitude || "140.686402")}" ${disAttr("site_longitude")}>
              </div>
            </div>
          </div>
        `;
      } else if (state.tab === "frigate") {
        bodyEl.innerHTML = `
          <div class="ms-card" style="display:flex;flex-direction:column;gap:14px;max-width:780px;">
            <div class="ms-field">
              <label class="ms-field-label"><span>Frigate / go2rtc API Base URL</span>${lockBadge("go2rtc_url")}</label>
              <div style="display:flex;gap:8px;">
                <input class="ms-input" data-skey="go2rtc_url" value="${esc(d.go2rtc_url || "")}" placeholder="http://frigate:1984 or https://cctv.local" ${disAttr("go2rtc_url")}>
                <button type="button" class="ms-btn" id="msTestGwBtn">🔍 Test Gateway</button>
              </div>
              <span class="ms-field-hint">Keep port 1984 internal (Docker/LAN). Supports Frigate 0.14–0.18 JWT login, Basic Auth, and Bearer tokens.</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
              <div class="ms-field">
                <label class="ms-field-label"><span>Username</span>${lockBadge("go2rtc_username")}</label>
                <input class="ms-input" data-skey="go2rtc_username" value="${esc(d.go2rtc_username || "")}" placeholder="Frigate / Nginx user" ${disAttr("go2rtc_username")}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Password</span>${lockBadge("go2rtc_password")}</label>
                <input class="ms-input" type="password" data-skey="go2rtc_password" value="${d.go2rtc_password_set ? "••••••••" : ""}" placeholder="${d.go2rtc_password_set ? "Configured" : "Optional"}" ${disAttr("go2rtc_password")}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Bearer Token</span>${lockBadge("go2rtc_token")}</label>
                <input class="ms-input" type="password" data-skey="go2rtc_token" value="${d.go2rtc_token_set ? "••••••••" : ""}" placeholder="${d.go2rtc_token_set ? "Configured" : "Optional"}" ${disAttr("go2rtc_token")}>
              </div>
            </div>
            <div id="msGwTestOut" class="ms-code" style="display:none;padding:10px;border-radius:var(--radius-md);background:var(--bg-app);border:1px solid var(--border-subtle);"></div>
          </div>
        `;
        bodyEl.querySelector("#msTestGwBtn")?.addEventListener("click", async () => {
          const out = bodyEl.querySelector("#msGwTestOut");
          out.style.display = "block";
          out.style.color = "var(--text-muted)";
          out.textContent = "Testing Frigate / go2rtc gateway...";
          try {
            const r = await UI.apiFetch("/api/v1/settings/test-gateway", {
              method: "POST",
              body: {
                url: state.data.go2rtc_url || "",
                username: state.data.go2rtc_username || "",
                password: state.data.go2rtc_password || "",
                token: state.data.go2rtc_token || "",
              },
            });
            out.style.color = r.success ? "var(--accent-green)" : "var(--accent-danger)";
            out.textContent = `${r.success ? "✓" : "✕"} ${r.message}` + (r.streams?.length ? `\nStreams: ${r.streams.join(", ")}` : "");
          } catch (err) {
            out.style.color = "var(--accent-danger)";
            out.textContent = `✕ ${err.message}`;
          }
        });
      } else if (state.tab === "mqtt") {
        bodyEl.innerHTML = `
          <div class="ms-card" style="display:flex;flex-direction:column;gap:14px;max-width:780px;">
            <div style="display:grid;grid-template-columns:2fr 1fr;gap:12px;">
              <div class="ms-field">
                <label class="ms-field-label"><span>Broker Host / IP</span>${lockBadge("mqtt_host")}</label>
                <input class="ms-input" data-skey="mqtt_host" value="${esc(d.mqtt_host || "")}" placeholder="mosquitto or 192.168.1.50" ${disAttr("mqtt_host")}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Port</span>${lockBadge("mqtt_port")}</label>
                <input class="ms-input" type="number" data-skey="mqtt_port" value="${esc(d.mqtt_port || "1883")}" ${disAttr("mqtt_port")}>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
              <div class="ms-field">
                <label class="ms-field-label"><span>Username</span>${lockBadge("mqtt_username")}</label>
                <input class="ms-input" data-skey="mqtt_username" value="${esc(d.mqtt_username || "")}" placeholder="monits_reader" ${disAttr("mqtt_username")}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Password (Encrypted at rest)</span>${lockBadge("mqtt_password")}</label>
                <input class="ms-input" type="password" data-skey="mqtt_password" placeholder="${d.mqtt_password_set ? "Configured (leave blank to keep)" : "Optional"}" ${disAttr("mqtt_password")}>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
              <div class="ms-field">
                <label class="ms-field-label"><span>Client ID</span>${lockBadge("mqtt_client_id")}</label>
                <input class="ms-input" data-skey="mqtt_client_id" value="${esc(d.mqtt_client_id || "server_monits_client")}" ${disAttr("mqtt_client_id")}>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>TLS Encryption</span>${lockBadge("mqtt_tls")}</label>
                <select class="ms-select" data-skey="mqtt_tls" ${disAttr("mqtt_tls")}>
                  <option value="false" ${d.mqtt_tls !== "true" ? "selected" : ""}>Disabled (Plain TCP)</option>
                  <option value="true" ${d.mqtt_tls === "true" ? "selected" : ""}>Enabled (TLS/SSL)</option>
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label"><span>Default Topic</span>${lockBadge("mqtt_topics")}</label>
                <input class="ms-input" data-skey="mqtt_topics" value="${esc(d.mqtt_topics || "sensors/#")}" ${disAttr("mqtt_topics")}>
              </div>
            </div>
            <div style="padding:12px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);display:flex;flex-direction:column;gap:8px;">
              <div style="font-size:13px;font-weight:600;">Test MQTT Subscription</div>
              <div style="display:flex;gap:8px;">
                <input class="ms-input" id="msMqttTestTopic" value="${esc(d.mqtt_topics || "sensors/#")}" placeholder="sensors/#">
                <button type="button" class="ms-btn" id="msTestMqttBtn">Test (5s)</button>
              </div>
              <pre id="msMqttTestOut" class="ms-code" style="display:none;margin:0;white-space:pre-wrap;"></pre>
            </div>
          </div>
        `;
        bodyEl.querySelector("#msTestMqttBtn")?.addEventListener("click", async () => {
          const out = bodyEl.querySelector("#msMqttTestOut");
          const hostVal = state.data.mqtt_host || "";
          if (!hostVal) {
            UI.toast("Enter an MQTT Broker Host first", { type: "warn" });
            return;
          }
          out.style.display = "block";
          out.style.color = "var(--text-muted)";
          out.textContent = `Listening on ${hostVal}:${state.data.mqtt_port || 1883}...`;
          try {
            const r = await UI.apiFetch("/api/v1/settings/test-mqtt", {
              method: "POST",
              body: {
                host: hostVal,
                port: parseInt(state.data.mqtt_port || "1883", 10),
                username: state.data.mqtt_username || "",
                password: state.data.mqtt_password || "",
                tls: state.data.mqtt_tls === "true",
                topic: bodyEl.querySelector("#msMqttTestTopic")?.value || "sensors/#",
                timeout: 5.0,
              },
            });
            out.style.color = r.success ? "var(--accent-green)" : "var(--accent-danger)";
            out.textContent = `${r.success ? "✓" : "✕"} ${r.message}` + (r.sample ? `\nTopic: ${r.sample.topic}\nPayload: ${r.sample.payload}` : "");
          } catch (err) {
            out.style.color = "var(--accent-danger)";
            out.textContent = `✕ ${err.message}`;
          }
        });
      } else if (state.tab === "datasources") {
        bodyEl.innerHTML = `
          <div class="ms-card" id="msDataSourcesCard">
            <div class="ms-section-head">
              <div>
                <h3>🗄️ ${tr(lang, "tab_ds")}</h3>
                <div class="ms-field-hint">External read-only SQL/HTTP/MQTT sources for Sensors &amp; Grafana integration. Also configurable via <code class="ms-code">DATASOURCE_1_*</code> / <code class="ms-code">DATASOURCES_JSON</code> in <code class="ms-code">.env</code>.</div>
              </div>
              ${canWrite ? `<button type="button" class="ms-btn ms-btn-primary ms-btn-sm" id="msAddDsBtn">+ New Data Source</button>` : ""}
            </div>
            <div id="msDsTableHost"></div>
          </div>
        `;
        bodyEl.querySelector("#msAddDsBtn")?.addEventListener("click", () => openDataSourceDock(null));

        const dsHost = bodyEl.querySelector("#msDsTableHost");
        const filteredDs = state.dataSources.filter((x) => !state.dsTypeFilter || x.source_type === state.dsTypeFilter);
        UI.renderDataTable(dsHost, {
          rows: filteredDs,
          searchQuery: state.dsSearch,
          searchPlaceholder: "Search data sources by name or host...",
          emptyMessage: "No external data sources configured yet.",
          toolbarExtraHtml: `
            <select class="ms-select" id="msDsTypeFilter" style="width:auto;min-height:34px;padding:4px 10px;">
              <option value="">Type: All</option>
              <option value="mysql" ${state.dsTypeFilter === "mysql" ? "selected" : ""}>MySQL / MariaDB</option>
              <option value="postgresql" ${state.dsTypeFilter === "postgresql" ? "selected" : ""}>PostgreSQL</option>
              <option value="sqlite" ${state.dsTypeFilter === "sqlite" ? "selected" : ""}>SQLite</option>
              <option value="http_poll" ${state.dsTypeFilter === "http_poll" ? "selected" : ""}>HTTP Poll</option>
              <option value="mqtt" ${state.dsTypeFilter === "mqtt" ? "selected" : ""}>MQTT</option>
              <option value="webhook" ${state.dsTypeFilter === "webhook" ? "selected" : ""}>Webhook</option>
            </select>
          `,
          columns: [
            {
              key: "name",
              label: "Name",
              sortable: true,
              render: (x) => `<strong>${esc(x.name)}</strong> ${x.env_managed ? `<span class="ms-env-lock">.env</span>` : ""}`,
            },
            { key: "source_type", label: "Type", sortable: true, render: (x) => `<span class="ms-badge ms-badge-cyan">${esc(x.source_type)}</span>` },
            {
              key: "endpoint",
              label: "Endpoint",
              searchValue: (x) => JSON.stringify(x.config || {}),
              render: (x) => {
                const c = x.config || {};
                const ep = c.host ? `${c.host}${c.port ? ":" + c.port : ""}${c.database ? "/" + c.database : ""}` : (c.path || c.url || "configured");
                return `<span class="ms-code">${esc(ep)}</span>`;
              },
            },
            {
              key: "is_active",
              label: "Status",
              render: (x) => (x.is_active ? `<span class="ms-badge ms-badge-green">Active</span>` : `<span class="ms-badge ms-badge-muted">Paused</span>`),
            },
            {
              key: "_act",
              label: "Actions",
              render: (x) => `
                <div style="display:flex;gap:6px;">
                  <button type="button" class="ms-btn ms-btn-sm" data-ds-test="${esc(x.id)}">${tr(lang, "test")}</button>
                  ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm" data-ds-edit="${esc(x.id)}">${tr(lang, "edit")}</button>` : ""}
                  ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" data-ds-del="${esc(x.id)}">${tr(lang, "del")}</button>` : ""}
                </div>
              `,
            },
          ],
          onStateChange: (p) => {
            if (p.searchQuery !== undefined) state.dsSearch = p.searchQuery;
            renderTab();
          },
        });

        dsHost.querySelector("#msDsTypeFilter")?.addEventListener("change", (e) => {
          state.dsTypeFilter = e.target.value;
          renderTab();
        });
        dsHost.querySelectorAll("[data-ds-test]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            btn.disabled = true;
            btn.textContent = "Testing...";
            try {
              const r = await UI.apiFetch(`/api/v1/data-sources/${encodeURIComponent(btn.dataset.dsTest)}/test`, { method: "POST" });
              const ok = Boolean(r.success ?? r.ok);
              UI.toast(`${ok ? "✓" : "✕"} ${r.message || r.error || "Done"}`, { type: ok ? "ok" : "error" });
            } catch (e) {
              UI.toast(e.message, { type: "error" });
            } finally {
              btn.disabled = false;
              btn.textContent = tr(lang, "test");
            }
          });
        });
        dsHost.querySelectorAll("[data-ds-edit]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const obj = state.dataSources.find((x) => x.id === btn.dataset.dsEdit);
            if (obj) openDataSourceDock(obj);
          });
        });
        dsHost.querySelectorAll("[data-ds-del]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const obj = state.dataSources.find((x) => x.id === btn.dataset.dsDel);
            const ok = await UI.confirm({
              title: "Delete Data Source",
              message: `Delete data source "${obj?.name || btn.dataset.dsDel}"? Linked sensors will switch to local DB until reassigned.`,
              confirmLabel: "Delete",
              danger: true,
            });
            if (!ok) return;
            try {
              await UI.apiFetch(`/api/v1/data-sources/${encodeURIComponent(btn.dataset.dsDel)}`, { method: "DELETE" });
              UI.toast("Data source deleted", { type: "ok" });
              await loadSettingsData();
            } catch (e) {
              UI.toast(e.message, { type: "error" });
            }
          });
        });
      }

      // Bind live data sync for inputs on settings tabs
      bodyEl.querySelectorAll("[data-skey]").forEach((inp) => {
        inp.addEventListener("input", () => {
          state.data[inp.dataset.skey] = inp.value;
          markDirty(true);
        });
        inp.addEventListener("change", () => {
          state.data[inp.dataset.skey] = inp.value;
          markDirty(true);
        });
      });
    }

    host.querySelectorAll("#msSettingsTabs .ms-tab").forEach((b) => {
      b.addEventListener("click", () => {
        state.tab = b.dataset.stab;
        renderTab();
      });
    });

    host.querySelector("#msReloadEnvBtn")?.addEventListener("click", async () => {
      try {
        const r = await UI.apiFetch("/api/v1/settings/reload", { method: "POST" });
        UI.toast(r.message || "Reloaded .env", { type: r.success ? "ok" : "warn" });
        await loadSettingsData();
      } catch (e) {
        UI.toast(e.message, { type: "error" });
      }
    });

    host.querySelector("#msSaveSettingsBtn")?.addEventListener("click", async () => {
      const keys = [
        "default_theme", "default_language", "ui_default_quality", "audio_chime_enabled",
        "telemetry_retention_days", "site_latitude", "site_longitude",
        "go2rtc_url", "go2rtc_username", "go2rtc_password", "go2rtc_token",
        "mqtt_host", "mqtt_port", "mqtt_username", "mqtt_client_id", "mqtt_tls", "mqtt_topics",
      ];
      const payload = {};
      keys.forEach((k) => {
        if (!state.locked[k] && state.data[k] !== undefined) {
          payload[k] = String(state.data[k]);
        }
      });
      if (!state.locked.mqtt_password && state.data.mqtt_password && state.data.mqtt_password !== "••••••••") {
        payload.mqtt_password = String(state.data.mqtt_password);
      }
      try {
        await UI.apiFetch("/api/v1/settings", { method: "PUT", body: { settings: payload } });
        UI.toast("Settings saved successfully", { type: "ok" });
        await loadSettingsData();
      } catch (e) {
        UI.toast(e.message, { type: "error" });
      }
    });

    const pollMqtt = async () => {
      try {
        const st = await UI.apiFetch("/api/v1/settings/mqtt-status");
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

    await loadSettingsData();
    pollMqtt();
    state.mqttTimer = setInterval(pollMqtt, 5000);

    return {
      destroy: () => {
        if (state.mqttTimer) clearInterval(state.mqttTimer);
      },
    };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 3. AUDIT LOGS VIEW (Server Filters, Pagination, Export CSV/JSON, Deep Links)
  // ═════════════════════════════════════════════════════════════════════════
  async function mountAudit(host, opts = {}) {
    const { lang = "en", dock, router } = opts;
    const UI = window.MonitsUI;
    const esc = UI.esc;

    const state = {
      search: "",
      action: "",
      resourceType: "",
      dateFrom: "",
      dateTo: "",
      skip: 0,
      limit: 50,
      total: 0,
      items: [],
      availableActions: [],
      availableResources: [],
      activeId: null,
    };

    function resourceDeepLink(rt, rid) {
      const m = {
        users: "/admin/users",
        roles: "/admin/users",
        settings: "/admin/settings",
        data_sources: "/admin/settings",
        rack: rid ? `/racks?rack=${encodeURIComponent(rid)}` : "/racks",
        rack_device: "/racks",
        rack_cable: "/racks",
        security_device: "/security",
        security_event: "/security",
        alert: "/alerts",
        alert_rule: "/alerts",
        sensor: "/sensors",
        floor_plan: "/editor",
      };
      return m[rt] || null;
    }

    function buildQueryParams(includePaging = true) {
      const p = new URLSearchParams();
      if (state.search.trim()) p.set("search", state.search.trim());
      if (state.action) p.set("action", state.action);
      if (state.resourceType) p.set("resource_type", state.resourceType);
      if (state.dateFrom) p.set("date_from", state.dateFrom);
      if (state.dateTo) p.set("date_to", state.dateTo);
      if (includePaging) {
        p.set("skip", String(state.skip));
        p.set("limit", String(state.limit));
      }
      return p.toString();
    }

    host.innerHTML = `
      <div class="ms-page-head">
        <div>
          <h2 class="ms-page-title">📋 ${tr(lang, "audit_title")}</h2>
          <p class="ms-page-sub">${tr(lang, "audit_sub")}</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <a id="msAuditExportCsv" class="ms-btn ms-btn-sm" href="/api/v1/audit/export?format=csv">⬇ ${tr(lang, "export_csv")}</a>
          <a id="msAuditExportJson" class="ms-btn ms-btn-sm" href="/api/v1/audit/export?format=json">⬇ ${tr(lang, "export_json")}</a>
        </div>
      </div>
      <div class="ms-card">
        <div class="ms-table-toolbar" id="msAuditFilters">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;flex:1;">
            <input type="search" class="ms-input" id="msAuditSearch" placeholder="Search action, resource ID, IP..." style="max-width:240px;">
            <select class="ms-select" id="msAuditActionSel" style="width:auto;min-width:150px;"><option value="">Action: All</option></select>
            <select class="ms-select" id="msAuditResSel" style="width:auto;min-width:140px;"><option value="">Resource: All</option></select>
            <input type="date" class="ms-input" id="msAuditDateFrom" style="width:auto;" title="From date">
            <input type="date" class="ms-input" id="msAuditDateTo" style="width:auto;" title="To date">
            <button type="button" class="ms-btn ms-btn-sm" id="msAuditClearBtn">Reset</button>
          </div>
          <span id="msAuditCount" class="ms-field-hint"></span>
        </div>
        <div class="ms-table-wrap" id="msAuditTableHost"><div class="ms-empty">Loading audit logs...</div></div>
        <div id="msAuditPager" style="display:flex;align-items:center;justify-content:space-between;margin-top:12px;"></div>
      </div>
    `;

    const tableHost = host.querySelector("#msAuditTableHost");
    const pagerEl = host.querySelector("#msAuditPager");
    const countEl = host.querySelector("#msAuditCount");
    const actionSel = host.querySelector("#msAuditActionSel");
    const resSel = host.querySelector("#msAuditResSel");

    function updateExportLinks() {
      const q = buildQueryParams(false);
      host.querySelector("#msAuditExportCsv").href = `/api/v1/audit/export?format=csv${q ? "&" + q : ""}`;
      host.querySelector("#msAuditExportJson").href = `/api/v1/audit/export?format=json${q ? "&" + q : ""}`;
    }

    function openAuditInspector(log) {
      state.activeId = log.id;
      const link = resourceDeepLink(log.resource_type, log.resource_id);
      dock.open({
        id: `audit_${log.id}`,
        title: `Audit Event: ${log.action}`,
        icon: "📋",
        contentHtml: `
          <div style="display:flex;flex-direction:column;gap:10px;font-size:13px;">
            <div><span class="ms-field-label">Timestamp</span><div class="ms-code">${esc(new Date(log.created_at).toLocaleString())}</div></div>
            <div><span class="ms-field-label">Actor</span><div><strong>${esc(log.username || "system")}</strong></div></div>
            <div><span class="ms-field-label">Action</span><div><span class="ms-badge ms-badge-cyan">${esc(log.action)}</span></div></div>
            <div><span class="ms-field-label">Resource</span><div>${esc(log.resource_type || "—")} ${log.resource_id ? `<code class="ms-code">(${esc(log.resource_id)})</code>` : ""}</div></div>
            <div><span class="ms-field-label">IP Address</span><div class="ms-code">${esc(log.ip_address || "—")}</div></div>
            ${log.user_agent ? `<div><span class="ms-field-label">User Agent</span><div class="ms-field-hint" style="word-break:break-all;">${esc(log.user_agent)}</div></div>` : ""}
            <div>
              <span class="ms-field-label">Details (JSON)</span>
              <pre class="ms-code" style="margin:4px 0 0;padding:10px;border-radius:var(--radius-md);background:var(--bg-app);border:1px solid var(--border-subtle);overflow:auto;max-height:260px;">${esc(JSON.stringify(log.details || {}, null, 2))}</pre>
            </div>
          </div>
        `,
        footerHtml: link
          ? `<button type="button" class="ms-btn ms-btn-primary" id="msAuditOpenResBtn">↗ Open ${esc(log.resource_type)}</button>`
          : "",
      });
      dock.footEl.querySelector("#msAuditOpenResBtn")?.addEventListener("click", () => {
        dock.close();
        router?.navigate(link);
      });
    }

    async function loadLogs() {
      updateExportLinks();
      try {
        const res = await UI.apiFetch(`/api/v1/audit/logs?${buildQueryParams(true)}`);
        state.total = res.total || 0;
        state.items = res.items || [];
        state.availableActions = res.available_actions || [];
        state.availableResources = res.available_resources || [];

        // Populate filter dropdowns once or when updated
        actionSel.innerHTML = `<option value="">Action: All</option>` + state.availableActions.map((a) => `<option value="${esc(a)}" ${state.action === a ? "selected" : ""}>${esc(a)}</option>`).join("");
        resSel.innerHTML = `<option value="">Resource: All</option>` + state.availableResources.map((r) => `<option value="${esc(r)}" ${state.resourceType === r ? "selected" : ""}>${esc(r)}</option>`).join("");

        countEl.textContent = `${state.total} event(s)`;

        if (!state.items.length) {
          tableHost.innerHTML = `<div class="ms-empty">No audit events match the active filters.</div>`;
        } else {
          tableHost.innerHTML = `
            <table class="ms-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Resource</th>
                  <th>IP Address</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                ${state.items
                  .map((l) => {
                    const dl = resourceDeepLink(l.resource_type, l.resource_id);
                    const resCell = dl
                      ? `<a href="${esc(dl)}" data-audit-link="${esc(dl)}" style="color:var(--accent-cyan);font-weight:500;">${esc(l.resource_type)} ${l.resource_id ? `(${esc(String(l.resource_id).slice(0, 8))})` : ""} ↗</a>`
                      : `${esc(l.resource_type || "—")} ${l.resource_id ? `(${esc(String(l.resource_id).slice(0, 8))})` : ""}`;
                    return `
                      <tr data-audit-row="${esc(l.id)}" style="cursor:pointer;">
                        <td class="ms-code" style="font-size:12px;color:var(--text-muted);white-space:nowrap;">${esc(new Date(l.created_at).toLocaleString())}</td>
                        <td><strong>${esc(l.username || "system")}</strong></td>
                        <td><span class="ms-badge ms-badge-cyan">${esc(l.action)}</span></td>
                        <td>${resCell}</td>
                        <td class="ms-code" style="font-size:12px;">${esc(l.ip_address || "—")}</td>
                        <td class="ms-code" style="font-size:12px;color:var(--text-muted);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(JSON.stringify(l.details || {}))}</td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          `;

          tableHost.querySelectorAll("[data-audit-link]").forEach((a) => {
            a.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              router?.navigate(a.dataset.auditLink);
            });
          });
          tableHost.querySelectorAll("tr[data-audit-row]").forEach((trEl) => {
            trEl.addEventListener("click", () => {
              const found = state.items.find((x) => x.id === trEl.dataset.auditRow);
              if (found) openAuditInspector(found);
            });
          });
        }

        const start = state.total ? state.skip + 1 : 0;
        const end = Math.min(state.skip + state.limit, state.total);
        pagerEl.innerHTML = `
          <span class="ms-field-hint">Showing ${start}–${end} of ${state.total}</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="ms-btn ms-btn-sm" id="msAuditPrev" ${state.skip <= 0 ? "disabled" : ""}>‹ Prev</button>
            <button type="button" class="ms-btn ms-btn-sm" id="msAuditNext" ${state.skip + state.limit >= state.total ? "disabled" : ""}>Next ›</button>
          </div>
        `;
        pagerEl.querySelector("#msAuditPrev")?.addEventListener("click", () => {
          state.skip = Math.max(0, state.skip - state.limit);
          loadLogs();
        });
        pagerEl.querySelector("#msAuditNext")?.addEventListener("click", () => {
          state.skip += state.limit;
          loadLogs();
        });
      } catch (e) {
        tableHost.innerHTML = `<div class="ms-empty">${esc(e.message)}</div>`;
      }
    }

    let searchDebounce = null;
    host.querySelector("#msAuditSearch")?.addEventListener("input", (e) => {
      state.search = e.target.value;
      state.skip = 0;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(loadLogs, 220);
    });
    actionSel.addEventListener("change", () => {
      state.action = actionSel.value;
      state.skip = 0;
      loadLogs();
    });
    resSel.addEventListener("change", () => {
      state.resourceType = resSel.value;
      state.skip = 0;
      loadLogs();
    });
    host.querySelector("#msAuditDateFrom")?.addEventListener("change", (e) => {
      state.dateFrom = e.target.value;
      state.skip = 0;
      loadLogs();
    });
    host.querySelector("#msAuditDateTo")?.addEventListener("change", (e) => {
      state.dateTo = e.target.value;
      state.skip = 0;
      loadLogs();
    });
    host.querySelector("#msAuditClearBtn")?.addEventListener("click", () => {
      state.search = "";
      state.action = "";
      state.resourceType = "";
      state.dateFrom = "";
      state.dateTo = "";
      state.skip = 0;
      host.querySelector("#msAuditSearch").value = "";
      host.querySelector("#msAuditDateFrom").value = "";
      host.querySelector("#msAuditDateTo").value = "";
      loadLogs();
    });

    await loadLogs();
    return { destroy: () => clearTimeout(searchDebounce) };
  }

  window.AdminViews = {
    mountUsers,
    mountSettings,
    mountAudit,
  };
})();
