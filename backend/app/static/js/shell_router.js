/**
 * shell_router.js — Server_Monits Single Unified Application Shell & History API Router
 *
 * - ONE persistent 52px single-row top bar across 3D, Editor, every module, and Admin views.
 * - Zero full-page reloads between views (`pushState` / `popstate`).
 * - Keeps `<neonplan3d-panel>` WebGL 3D scene mounted continuously.
 * - Scene modules (`Sensors & Lights`, `3D Cables`, `Wi-Fi Survey`) open in `#monitsDock`;
 *   wide consoles (`Racks`, `Security`, `Alerts`, `Users & Roles`, `Settings`, `Audit Logs`)
 *   render inside `#monitsWorkspace` below the identical top bar.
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
    const canWriteUsers = isAdmin || perms.has("users:write");
    const canWriteRoles = isAdmin || perms.has("roles:write");
    const canWriteSettings = isAdmin || perms.has("settings:write");

    const topbar = document.getElementById("monitsTopbar");
    const dockEl = document.getElementById("monitsDock");
    const stripEl = document.getElementById("monitsDockStrip");
    const workspaceEl = document.getElementById("monitsWorkspace");
    const workspaceInner = document.getElementById("monitsWorkspaceInner");

    if (!topbar || !dockEl || !workspaceEl) return null;

    const dock = window.MonitsUI.createDock(dockEl, stripEl);

    let currentPath = normalizePath(window.location.pathname);
    let parkedDrawerInfo = null;
    let mountedWorkspaceKey = null;
    let activeWorkspaceHandle = null;
    let activeDockHandle = null;

    function destroyActiveDock() {
      if (activeDockHandle && typeof activeDockHandle.destroy === "function") {
        try { activeDockHandle.destroy(); } catch (_) {}
      }
      activeDockHandle = null;
    }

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

    function destroyActiveWorkspace() {
      if (activeWorkspaceHandle && typeof activeWorkspaceHandle.destroy === "function") {
        try { activeWorkspaceHandle.destroy(); } catch (_) {}
      }
      activeWorkspaceHandle = null;
    }

    function getPanel() {
      return document.getElementById("monitPanel");
    }

    function syncTopbarFromPanel() {
      const panel = getPanel();
      if (!panel) return;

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

      const saveBtn = document.getElementById("btnSavePlan");
      const routeMeta = CANONICAL_ROUTES[currentPath] || CANONICAL_ROUTES["/"];
      if (saveBtn) {
        saveBtn.style.display = routeMeta.mode === "editor" || routeMeta.kind === "dock" ? "inline-flex" : "none";
      }

      const optsWrap = document.getElementById("ms3dOptsWrap");
      if (optsWrap) {
        optsWrap.style.display = routeMeta.kind === "scene" && routeMeta.mode === "view" ? "inline-flex" : "none";
      }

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

      const btnView = document.getElementById("btnViewMode");
      const btnEdit = document.getElementById("btnEditMode");
      const activeMode = meta.kind === "scene" ? meta.mode : null;
      btnView?.setAttribute("aria-pressed", activeMode === "view" ? "true" : "false");
      btnEdit?.setAttribute("aria-pressed", activeMode === "editor" ? "true" : "false");

      const modTrigger = document.getElementById("btnModulesMenu");
      const admTrigger = document.getElementById("btnAdminMenu");
      let isModuleActive = false;
      let isAdminActive = false;

      topbar.querySelectorAll("[data-route]").forEach((el) => {
        const match = el.dataset.route === path;
        el.classList.toggle("active", match);
        if (match && el.closest("#msModulesMenu")) isModuleActive = true;
        if (match && el.closest("#msAdminMenu")) isAdminActive = true;
      });

      modTrigger?.classList.toggle("active", isModuleActive);
      admTrigger?.classList.toggle("active", isAdminActive);
    }

    // ── Route Activation (ZERO full-page reloads) ──────────────────────────
    async function activateRoute(rawPath, { push = true, replace = false } = {}) {
      const u = new URL(rawPath || window.location.pathname, window.location.origin);
      const path = normalizePath(u.pathname);
      const meta = CANONICAL_ROUTES[path];
      currentPath = path;

      closeAllDropdowns();

      if (push && (window.location.pathname !== path || (u.search && window.location.search !== u.search))) {
        const nextUrl = path + (u.search || "");
        if (replace) window.history.replaceState({ path }, "", nextUrl);
        else window.history.pushState({ path }, "", nextUrl);
      }

      updateActiveNav(path);
      const panel = getPanel();

      if (meta.kind === "scene") {
        destroyActiveWorkspace();
        destroyActiveDock();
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
        destroyActiveWorkspace();
        destroyActiveDock();
        workspaceEl.classList.remove("open");
        mountedWorkspaceKey = null;
        returnParkedDrawer();

        if (meta.key === "sensors" && typeof window.SensorsLightsUI?.mount === "function") {
          activeDockHandle = window.SensorsLightsUI.mount(dock, {
            lang,
            canWrite: canWriteAlerts,
          });
          window._sensorsLightsCtrl = activeDockHandle;
          syncTopbarFromPanel();
          return;
        }

        const drawerMap = { cables: "drawerCables", wifi: "drawerWifiSurvey" };
        const drawerEl = document.getElementById(drawerMap[meta.drawer]);
        const bodyEl = drawerEl?.querySelector(".monits-drawer-body");
        if (drawerEl && bodyEl) {
          parkedDrawerInfo = { drawerEl, bodyEl };
          drawerEl.classList.add("open");
          dock.open({
            id: meta.key,
            title: routeTitle(meta),
            icon: meta.icon,
            contentNode: bodyEl,
            onClose: () => {
              returnParkedDrawer();
            },
          });
          if (meta.drawer === "cables") {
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
      destroyActiveDock();
      returnParkedDrawer();
      dock.close();
      workspaceEl.classList.add("open");

      if (mountedWorkspaceKey === meta.key) {
        syncTopbarFromPanel();
        return;
      }
      destroyActiveWorkspace();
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
        activeWorkspaceHandle = await window.AdminViews?.mountUsers(workspaceInner, {
          lang,
          dock,
          canWriteUsers,
          canWriteRoles,
        });
      } else if (meta.key === "settings") {
        activeWorkspaceHandle = await window.AdminViews?.mountSettings(workspaceInner, {
          lang,
          dock,
          canWrite: canWriteSettings,
        });
      } else if (meta.key === "audit") {
        activeWorkspaceHandle = await window.AdminViews?.mountAudit(workspaceInner, {
          lang,
          dock,
          router: api,
        });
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

    document.getElementById("msPlanSelect")?.addEventListener("change", (e) => {
      const p = getPanel();
      if (p && typeof p.pickPlan === "function") p.pickPlan(e.target.value);
    });

    document.getElementById("btnSavePlan")?.addEventListener("click", () => {
      window.saveCurrentBuildingNow?.();
    });

    document.getElementById("ms3dQualitySelect")?.addEventListener("change", (e) => {
      getPanel()?.setQuality?.(e.target.value);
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

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const openMenu = topbar.querySelector(".ms-dropdown.open");
        if (openMenu) {
          closeAllDropdowns();
          return;
        }
        if (dock.isOpen()) {
          if (workspaceEl.classList.contains("open")) {
            dock.close();
          } else {
            activateRoute(getPanel()?._mode === "editor" ? "/editor" : "/", { push: true });
          }
          return;
        }
      }
      if (e.key === "/" && !e.target.closest("input, textarea, select")) {
        const s =
          (workspaceEl.classList.contains("open") && workspaceEl.querySelector("[data-ms-table-search], #msAuditSearch")) ||
          (dock.isOpen() && dockEl.querySelector("[data-ms-table-search]"));
        if (s) {
          e.preventDefault();
          s.focus();
        }
      }
    });

    window.addEventListener("popstate", () => {
      activateRoute(window.location.pathname + window.location.search, { push: false });
    });

    window.toggleMonitsDrawer = function (which) {
      if (!which) {
        activateRoute(getPanel()?._mode === "editor" ? "/editor" : "/", { push: true });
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
      const norm = u.pathname.replace(/\/+$/, "") || "/";
      if (CANONICAL_ROUTES[norm]) {
        activateRoute(norm + u.search, { push: true });
      } else {
        window.location.href = url;
      }
    };

    const api = {
      navigate: (path, opts) => activateRoute(path, { push: true, ...(opts || {}) }),
      getCurrentPath: () => currentPath,
      dock,
      syncTopbarFromPanel,
    };
    window.MonitsRouter = api;
    window.MonitsShell = api;

    setInterval(syncTopbarFromPanel, 600);
    activateRoute((config.initialRoute || window.location.pathname) + window.location.search, { push: false, replace: true });

    return api;
  }

  window.MonitsShellInit = initShell;
})();
