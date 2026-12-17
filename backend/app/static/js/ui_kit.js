/**
 * ui_kit.js — Server_Monits Shared Design System Components
 *
 * Provides:
 * - MonitsUI.esc() XSS-safe escaping
 * - MonitsUI.toast(msg, { type, undoLabel, onUndo, duration })
 * - MonitsUI.confirm({ title, message, confirmLabel, cancelLabel, danger })
 * - MonitsUI.createDock(dockEl, stripEl) — unified right dock matching native .fp3d-side
 * - MonitsUI.renderDataTable(container, opts) — shared CRUD table (search, sort, filter, pagination, bulk)
 */
(function () {
  "use strict";

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getCsrfToken() {
    if (typeof window.getCsrfToken === "function") return window.getCsrfToken();
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && meta.content) return meta.content;
    const m = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }

  async function apiFetch(url, options = {}) {
    const opts = { ...options, headers: { ...(options.headers || {}) } };
    const method = (opts.method || "GET").toUpperCase();
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      opts.headers["X-CSRF-Token"] = getCsrfToken();
      if (opts.body && typeof opts.body === "object" && !(opts.body instanceof FormData)) {
        opts.headers["Content-Type"] = "application/json";
        opts.body = JSON.stringify(opts.body);
      }
    }
    const resp = await fetch(url, opts);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.detail || `Request failed (HTTP ${resp.status})`);
      err.status = resp.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // ── Toast Notifications with optional Undo ───────────────────────────────
  function ensureToastStack() {
    let stack = document.getElementById("msToastStack");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "msToastStack";
      stack.className = "ms-toast-stack";
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    return stack;
  }

  function toast(message, opts = {}) {
    const { type = "info", undoLabel = null, onUndo = null, duration = 4200 } = opts;
    const stack = ensureToastStack();
    const el = document.createElement("div");
    el.className = `ms-toast ${type}`;
    el.innerHTML = `<span>${esc(message)}</span>`;
    if (undoLabel && typeof onUndo === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ms-btn ms-btn-sm ms-btn-primary";
      btn.textContent = undoLabel;
      btn.addEventListener("click", () => {
        el.remove();
        onUndo();
      });
      el.appendChild(btn);
    }
    stack.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, duration);
    return el;
  }

  // ── Small Confirmation Modal ─────────────────────────────────────────────
  function confirmDialog(opts = {}) {
    const {
      title = "Confirm action",
      message = "Are you sure you want to continue?",
      confirmLabel = "Confirm",
      cancelLabel = "Cancel",
      danger = false,
    } = opts;

    return new Promise((resolve) => {
      const backdrop = document.createElement("div");
      backdrop.className = "ms-modal-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");
      backdrop.innerHTML = `
        <div class="ms-modal">
          <h3>${esc(title)}</h3>
          <p>${esc(message)}</p>
          <div class="ms-modal-actions">
            <button type="button" class="ms-btn" data-act="cancel">${esc(cancelLabel)}</button>
            <button type="button" class="ms-btn ${danger ? "ms-btn-danger" : "ms-btn-primary"}" data-act="confirm">${esc(confirmLabel)}</button>
          </div>
        </div>
      `;

      const cleanup = (val) => {
        window.removeEventListener("keydown", onKey, true);
        backdrop.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          e.preventDefault();
          cleanup(false);
        }
      };

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) cleanup(false);
      });
      backdrop.querySelector('[data-act="cancel"]').addEventListener("click", () => cleanup(false));
      backdrop.querySelector('[data-act="confirm"]').addEventListener("click", () => cleanup(true));
      window.addEventListener("keydown", onKey, true);
      document.body.appendChild(backdrop);
      backdrop.querySelector('[data-act="confirm"]').focus();
    });
  }

  // ── Unified Dock Controller (matches native .fp3d-side inspector) ────────
  function createDock(dockEl, stripEl) {
    let pinned = true;
    let width = 440;
    let collapsed = false;
    let activeModuleId = null;
    let onCloseCallback = null;

    try {
      const sp = localStorage.getItem("monits.dockPinned");
      if (sp === "0" || sp === "1") pinned = sp === "1";
      const sw = parseInt(localStorage.getItem("monits.dockWidth") || "440", 10);
      if (Number.isFinite(sw) && sw >= 280 && sw <= 680) width = sw;
    } catch (_) {}

    dockEl.style.setProperty("--ms-dock-w", `${width}px`);

    const gripEl = dockEl.querySelector(".ms-dock-grip");
    const titleEl = dockEl.querySelector("#msDockTitle");
    const tabsEl = dockEl.querySelector("#msDockTabs");
    const bodyEl = dockEl.querySelector("#msDockBody");
    const footEl = dockEl.querySelector("#msDockFoot");
    const pinBtn = dockEl.querySelector("#msDockPinBtn");
    const collapseBtn = dockEl.querySelector("#msDockCollapseBtn");
    const expandBtn = stripEl?.querySelector("#msDockExpandBtn");

    function foldNativeEditorInspector() {
      try {
        const panel = document.getElementById("monitPanel");
        const ed = panel?.shadowRoot?.querySelector("fp3d-editor, nf-editor");
        if (ed && typeof ed.setSideFolded === "function") {
          ed.setSideFolded(true);
        }
      } catch (_) {}
    }

    function syncClasses() {
      dockEl.classList.toggle("unpinned", !pinned);
      if (pinBtn) {
        pinBtn.setAttribute("aria-pressed", pinned ? "true" : "false");
        pinBtn.textContent = pinned ? "📌 Pinned" : "📌 Pin";
      }
      if (activeModuleId && !collapsed) {
        dockEl.classList.add("open");
        stripEl?.classList.remove("visible");
      } else if (activeModuleId && collapsed) {
        dockEl.classList.remove("open");
        stripEl?.classList.add("visible");
      } else {
        dockEl.classList.remove("open");
        stripEl?.classList.remove("visible");
      }
      // Notify Three.js viewport to recalculate size on next animation frame
      requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    }

    if (gripEl) {
      let dragState = null;
      gripEl.addEventListener("pointerdown", (e) => {
        dragState = { startX: e.clientX, startW: width };
        gripEl.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      gripEl.addEventListener("pointermove", (e) => {
        if (!dragState) return;
        width = Math.min(680, Math.max(280, Math.round(dragState.startW + (dragState.startX - e.clientX))));
        dockEl.style.setProperty("--ms-dock-w", `${width}px`);
      });
      const finishDrag = (e) => {
        if (!dragState) return;
        dragState = null;
        try {
          gripEl.releasePointerCapture(e.pointerId);
          localStorage.setItem("monits.dockWidth", String(width));
        } catch (_) {}
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
      };
      gripEl.addEventListener("pointerup", finishDrag);
      gripEl.addEventListener("pointercancel", finishDrag);
    }

    pinBtn?.addEventListener("click", () => {
      pinned = !pinned;
      try { localStorage.setItem("monits.dockPinned", pinned ? "1" : "0"); } catch (_) {}
      syncClasses();
    });

    collapseBtn?.addEventListener("click", () => {
      collapsed = true;
      syncClasses();
    });

    expandBtn?.addEventListener("click", () => {
      collapsed = false;
      foldNativeEditorInspector();
      syncClasses();
    });

    return {
      open({ id, title, icon = "", contentNode = null, contentHtml = "", tabsHtml = "", footerHtml = "", onClose = null }) {
        if (activeModuleId && activeModuleId !== id && typeof onCloseCallback === "function") {
          onCloseCallback();
        }
        activeModuleId = id;
        collapsed = false;
        onCloseCallback = onClose;
        if (titleEl) {
          titleEl.innerHTML = `${icon ? `<span>${icon}</span>` : ""}<span>${esc(title)}</span>`;
        }
        if (tabsEl) {
          tabsEl.innerHTML = tabsHtml || "";
          tabsEl.style.display = tabsHtml ? "flex" : "none";
        }
        if (bodyEl) {
          bodyEl.innerHTML = "";
          if (contentNode) bodyEl.appendChild(contentNode);
          else if (contentHtml) bodyEl.innerHTML = contentHtml;
        }
        if (footEl) {
          footEl.innerHTML = footerHtml || "";
          footEl.style.display = footerHtml ? "flex" : "none";
        }
        foldNativeEditorInspector();
        syncClasses();
      },
      close() {
        if (typeof onCloseCallback === "function") {
          const cb = onCloseCallback;
          onCloseCallback = null;
          cb();
        }
        activeModuleId = null;
        collapsed = false;
        syncClasses();
      },
      getActiveId() {
        return activeModuleId;
      },
      isOpen() {
        return Boolean(activeModuleId && !collapsed);
      },
      bodyEl,
      tabsEl,
      footEl,
    };
  }

  // ── Shared DataTable Helper (for Steps 2–8 CRUD views) ───────────────────
  function renderDataTable(container, opts) {
    const {
      columns = [],
      rows = [],
      rowKey = (r) => r.id,
      searchPlaceholder = "Search...",
      emptyMessage = "No records found.",
      pageSize = 25,
      selectable = false,
      selectedIds = new Set(),
      activeRowId = null,
      sortKey = null,
      sortDir = "asc",
      searchQuery = "",
      page = 1,
      toolbarExtraHtml = "",
      onStateChange = () => {},
      onRowClick = null,
    } = opts;

    const q = (searchQuery || "").trim().toLowerCase();
    let filtered = rows.filter((r) => {
      if (!q) return true;
      return columns.some((c) => {
        const raw = typeof c.searchValue === "function" ? c.searchValue(r) : r[c.key];
        return String(raw ?? "").toLowerCase().includes(q);
      });
    });

    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      filtered = [...filtered].sort((a, b) => {
        const av = col?.sortValue ? col.sortValue(a) : a[sortKey];
        const bv = col?.sortValue ? col.sortValue(b) : b[sortKey];
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        const cmp = typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
        return sortDir === "desc" ? -cmp : cmp;
      });
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const curPage = Math.min(Math.max(1, page), totalPages);
    const slice = filtered.slice((curPage - 1) * pageSize, curPage * pageSize);

    const headCols = [
      selectable ? `<th style="width:32px;"><input type="checkbox" data-ms-select-all ${slice.length && slice.every((r) => selectedIds.has(rowKey(r))) ? "checked" : ""}></th>` : "",
      ...columns.map((c) => {
        const cls = c.sortable ? "sortable" : "";
        const arrow = sortKey === c.key ? (sortDir === "desc" ? " ↓" : " ↑") : "";
        return `<th class="${cls}" data-ms-sort="${c.sortable ? esc(c.key) : ""}">${esc(c.label)}${arrow}</th>`;
      }),
    ].join("");

    const bodyRows = slice.length
      ? slice
          .map((r) => {
            const id = rowKey(r);
            const isSel = activeRowId && activeRowId === id;
            const cells = [
              selectable ? `<td><input type="checkbox" data-ms-select-row="${esc(id)}" ${selectedIds.has(id) ? "checked" : ""}></td>` : "",
              ...columns.map((c) => `<td>${typeof c.render === "function" ? c.render(r) : esc(r[c.key])}</td>`),
            ].join("");
            return `<tr data-ms-row-id="${esc(id)}" class="${isSel ? "selected" : ""}">${cells}</tr>`;
          })
          .join("")
      : `<tr><td colspan="${columns.length + (selectable ? 1 : 0)}" class="ms-empty">${esc(emptyMessage)}</td></tr>`;

    container.innerHTML = `
      <div class="ms-table-toolbar">
        <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:200px;max-width:360px;">
          <input type="search" class="ms-input" data-ms-table-search placeholder="${esc(searchPlaceholder)}" value="${esc(searchQuery)}">
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${toolbarExtraHtml}
        </div>
      </div>
      <div class="ms-table-wrap">
        <table class="ms-table">
          <thead><tr>${headCols}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </div>
      ${
        totalPages > 1
          ? `<div style="display:flex;align-items:center;justify-content:space-between;margin-top:10px;font-size:12.5px;color:var(--text-muted);">
              <span>Showing ${(curPage - 1) * pageSize + 1}–${Math.min(curPage * pageSize, filtered.length)} of ${filtered.length}</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="ms-btn ms-btn-sm" data-ms-page="${curPage - 1}" ${curPage <= 1 ? "disabled" : ""}>‹ Prev</button>
                <button type="button" class="ms-btn ms-btn-sm" data-ms-page="${curPage + 1}" ${curPage >= totalPages ? "disabled" : ""}>Next ›</button>
              </div>
            </div>`
          : ""
      }
    `;

    const searchInput = container.querySelector("[data-ms-table-search]");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        onStateChange({ searchQuery: searchInput.value, page: 1 });
      });
    }
    container.querySelectorAll("th[data-ms-sort]").forEach((th) => {
      if (!th.dataset.msSort) return;
      th.addEventListener("click", () => {
        const key = th.dataset.msSort;
        const nextDir = sortKey === key && sortDir === "asc" ? "desc" : "asc";
        onStateChange({ sortKey: key, sortDir: nextDir, page: 1 });
      });
    });
    container.querySelectorAll("button[data-ms-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        onStateChange({ page: parseInt(btn.dataset.msPage, 10) || 1 });
      });
    });
    if (selectable) {
      const selAll = container.querySelector("[data-ms-select-all]");
      selAll?.addEventListener("change", () => {
        const next = new Set(selectedIds);
        slice.forEach((r) => (selAll.checked ? next.add(rowKey(r)) : next.delete(rowKey(r))));
        onStateChange({ selectedIds: next });
      });
      container.querySelectorAll("[data-ms-select-row]").forEach((cb) => {
        cb.addEventListener("click", (e) => e.stopPropagation());
        cb.addEventListener("change", () => {
          const next = new Set(selectedIds);
          if (cb.checked) next.add(cb.dataset.msSelectRow);
          else next.delete(cb.dataset.msSelectRow);
          onStateChange({ selectedIds: next });
        });
      });
    }
    if (typeof onRowClick === "function") {
      container.querySelectorAll("tbody tr[data-ms-row-id]").forEach((tr) => {
        tr.style.cursor = "pointer";
        tr.addEventListener("click", (e) => {
          if (e.target.closest("button, a, input, select")) return;
          const rowObj = slice.find((r) => String(rowKey(r)) === tr.dataset.msRowId);
          if (rowObj) onRowClick(rowObj);
        });
      });
    }
  }

  window.MonitsUI = {
    esc,
    getCsrfToken,
    apiFetch,
    toast,
    confirm: confirmDialog,
    createDock,
    renderDataTable,
  };
})();
