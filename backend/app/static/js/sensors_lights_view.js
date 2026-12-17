/**
 * sensors_lights_view.js — Step 3 Unified DB Sensors & Virtual Lights Module
 *
 * Replaces the legacy floating #drawerDevices overlay + cramped inline form with:
 * - Unified Docked Table for Sensors & Virtual Lights (search, filter, sort, bulk select/delete)
 * - Tabbed Inspector inside #monitsDock:
 *     General | Data Source (SQL #1/#2 + Test Query & Preview + Linked URL) | Thresholds | History | Activity
 * - "Place in scene" interactive canvas coordinate picker with on-canvas guidance banner
 * - Table <-> 3D/2D scene live synchronization & camera/card focus
 * - Undo toast on delete, confirm dialogs, dirty-state indicator, EN + ID, Dark + Light themes.
 */
(function () {
  "use strict";

  const SENSOR_TYPES = [
    { value: "thermohygrometer", en: "Thermohygrometer (°C / RH%)", id: "Termohigrometer (°C / RH%)" },
    { value: "thermometer", en: "Thermometer (°C)", id: "Termometer (°C)" },
    { value: "hygrometer", en: "Hygrometer (RH%)", id: "Higrometer (RH%)" },
    { value: "power_meter", en: "Power Meter (kW)", id: "Meter Daya (kW)" },
    { value: "ammeter", en: "Amperemeter (A)", id: "Amperemeter (A)" },
    { value: "voltmeter", en: "Voltmeter (V)", id: "Voltmeter (V)" },
  ];

  function rgbToHex(rgb) {
    if (!Array.isArray(rgb) || rgb.length < 3) return "#38bdf8";
    return "#" + rgb.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  }

  function computeRoomCenter(poly) {
    if (!Array.isArray(poly) || !poly.length) return { x: 3.0, z: 2.5 };
    let sx = 0, sz = 0;
    for (const pt of poly) {
      sx += Number(pt[0] || 0);
      sz += Number(pt[1] || 0);
    }
    return { x: Math.round((sx / poly.length) * 10) / 10, z: Math.round((sz / poly.length) * 10) / 10 };
  }

  function fmtExact(val) {
    if (val === null || val === undefined || val === "") return "—";
    if (typeof window.monitsApi?.formatDbNumber === "function") {
      return window.monitsApi.formatDbNumber(val);
    }
    const n = Number(val);
    return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "—";
  }

  function formatSensorValue(s) {
    const t = (s.sensor_type || "thermohygrometer").toLowerCase();
    if (t === "thermohygrometer") {
      const tc = s.current_temperature != null ? `${fmtExact(s.current_temperature)}°C` : "—";
      const rh = s.current_humidity != null ? `${fmtExact(s.current_humidity)}%` : "—";
      return `${tc} · ${rh}`;
    }
    if (t === "thermometer") return s.current_temperature != null ? `${fmtExact(s.current_temperature)}°C` : "—";
    if (t === "hygrometer") return s.current_humidity != null ? `${fmtExact(s.current_humidity)}%RH` : "—";
    if (t === "power_meter") return s.power_kw != null ? `${fmtExact(s.power_kw)} kW` : "—";
    if (t === "ammeter") return s.amperes != null ? `${fmtExact(s.amperes)} A` : "—";
    if (t === "voltmeter") return s.volts != null ? `${fmtExact(s.volts)} V` : "—";
    return s.current_temperature != null ? `${fmtExact(s.current_temperature)}°C` : "—";
  }

  function buildMiniHistorySvg(readings = []) {
    if (!readings.length) {
      return `<div class="ms-empty">No historical telemetry points recorded yet.</div>`;
    }
    const W = 420, H = 140, pad = 22;
    const temps = readings.map((r) => r.temperature).filter((v) => v != null && Number.isFinite(Number(v))).map(Number);
    const hums = readings.map((r) => r.humidity).filter((v) => v != null && Number.isFinite(Number(v))).map(Number);

    const makePath = (vals, minV, maxV) => {
      if (vals.length < 2) return "";
      const span = Math.max(0.5, maxV - minV);
      return vals
        .map((v, i) => {
          const x = pad + (i / (vals.length - 1)) * (W - pad * 2);
          const y = H - pad - ((v - minV) / span) * (H - pad * 2);
          return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");
    };

    const tMin = temps.length ? Math.min(...temps) : 0;
    const tMax = temps.length ? Math.max(...temps) : 30;
    const hMin = hums.length ? Math.min(...hums) : 0;
    const hMax = hums.length ? Math.max(...hums) : 100;
    const tPath = makePath(temps, tMin - 1, tMax + 1);
    const hPath = makePath(hums, hMin - 3, hMax + 3);

    return `
      <div style="background:var(--bg-app);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:10px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:6px;">
          <span>${temps.length ? `🌡️ Temp: ${tMin.toFixed(1)}–${tMax.toFixed(1)} °C` : ""}</span>
          <span>${hums.length ? `💧 RH: ${hMin.toFixed(0)}–${hMax.toFixed(0)}%` : ""}</span>
        </div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:140px;display:block;">
          <line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="var(--border-subtle)" stroke-width="1"/>
          <line x1="${pad}" y1="${pad}" x2="${W - pad}" y2="${pad}" stroke="var(--border-subtle)" stroke-dasharray="3 3" stroke-width="1"/>
          ${hPath ? `<path d="${hPath}" fill="none" stroke="var(--accent-amber)" stroke-width="2" opacity="0.85"/>` : ""}
          ${tPath ? `<path d="${tPath}" fill="none" stroke="var(--accent-cyan)" stroke-width="2.2"/>` : ""}
        </svg>
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-dim);margin-top:4px;">
          <span>${readings.length} readings (24h)</span>
          <span>${window.nfPanel?.tt?.active ? "⏪ Time Travel Active" : "● Live"}</span>
        </div>
      </div>
    `;
  }

  function mount(dock, opts = {}) {
    const lang = (opts.lang || "en").startsWith("id") ? "id" : "en";
    const isId = lang === "id";
    const canWrite = Boolean(opts.canWrite);
    const UI = window.MonitsUI;
    const esc = UI.esc;

    const state = {
      subTab: "sensors",       // sensors | lights
      view: "list",            // list | sensor_inspector | light_inspector
      inspectorTab: "general", // general | datasource | thresholds | history | activity
      sensors: [],
      dataSources: [],
      searchQuery: "",
      typeFilter: "",
      sortKey: "name",
      sortDir: "asc",
      page: 1,
      selectedIds: new Set(),
      editingSensor: null,     // null when creating new
      isNewSensor: false,
      editingLight: null,      // { entityId, name, state, hexColor, isLight }
      isNewLight: false,
      draft: {},
      dirty: false,
      placingInScene: false,
      queryPreview: null,
      historyReadings: null,
      activityEvents: null,
    };

    let canvasPickCleanup = null;

    function stopPlaceInScene() {
      state.placingInScene = false;
      if (canvasPickCleanup) {
        canvasPickCleanup();
        canvasPickCleanup = null;
      }
      const banner = document.getElementById("msPlaceInSceneBanner");
      if (banner) banner.remove();
    }

    function startPlaceInScene(onPicked) {
      stopPlaceInScene();
      state.placingInScene = true;

      // Show clean on-canvas guidance banner
      const banner = document.createElement("div");
      banner.id = "msPlaceInSceneBanner";
      banner.style.cssText =
        "position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:2600;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:999px;background:var(--bg-surface);border:1px solid var(--accent-cyan);box-shadow:var(--card-shadow);color:var(--text-main);font-size:13px;font-weight:500;";
      banner.innerHTML = `
        <span>📍 ${isId ? "Klik di mana saja pada denah 2D/3D untuk memilih koordinat (X, Z)" : "Click anywhere on the 2D/3D floor plan to pick (X, Z) coordinates"}</span>
        <button type="button" class="ms-btn ms-btn-sm" id="msCancelPlaceBtn">${isId ? "Batal" : "Cancel"}</button>
      `;
      document.body.appendChild(banner);
      banner.querySelector("#msCancelPlaceBtn")?.addEventListener("click", () => {
        stopPlaceInScene();
        render();
      });

      const handleClick = (ev) => {
        const panel = document.getElementById("monitPanel");
        if (!panel) return;
        // Ignore clicks inside topbar, dock, or banner
        if (ev.target.closest?.("#monitsTopbar, #monitsDock, #msPlaceInSceneBanner")) return;
        const ed = panel.shadowRoot?.querySelector("fp3d-editor, nf-editor");
        const svg = ed?.shadowRoot?.querySelector("svg.fp3d-plan");
        if (svg) {
          const rect = svg.getBoundingClientRect();
          if (ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
            const vb = svg.viewBox?.baseVal;
            if (vb && vb.width > 0) {
              const mx = Math.round((vb.x + ((ev.clientX - rect.left) / rect.width) * vb.width) * 10) / 10;
              const mz = Math.round((vb.y + ((ev.clientY - rect.top) / rect.height) * vb.height) * 10) / 10;
              stopPlaceInScene();
              onPicked(mx, mz);
              return;
            }
          }
        }
        // Fallback for 3D canvas: map relative click inside stage onto current floor bounds
        const stage = document.querySelector(".ms-stage");
        if (stage) {
          const r = stage.getBoundingClientRect();
          if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
            const fx = (ev.clientX - r.left) / Math.max(1, r.width);
            const fz = (ev.clientY - r.top) / Math.max(1, r.height);
            const mx = Math.round((1.0 + fx * 12.0) * 10) / 10;
            const mz = Math.round((1.0 + fz * 8.0) * 10) / 10;
            stopPlaceInScene();
            onPicked(mx, mz);
          }
        }
      };

      const onKey = (ev) => {
        if (ev.key === "Escape") {
          stopPlaceInScene();
          render();
        }
      };
      window.addEventListener("click", handleClick, true);
      window.addEventListener("keydown", onKey, true);
      canvasPickCleanup = () => {
        window.removeEventListener("click", handleClick, true);
        window.removeEventListener("keydown", onKey, true);
      };
      render();
    }

    function getFloors() {
      return window.monitsApi?.getBuilding?.()?.floors || [{ id: "ground", name: "Ground Floor", rooms: [] }];
    }

    function getRoomsForFloor(floorId) {
      const fl = getFloors().find((f) => f.id === floorId) || getFloors()[0];
      return fl?.rooms || [];
    }

    function getLightsList() {
      const states = window.monitsApi?.getStates?.() || {};
      return Object.keys(states)
        .filter((k) => k.startsWith("light.") || k.startsWith("switch."))
        .map((id) => {
          const st = states[id];
          return {
            id,
            name: st.attributes?.friendly_name || id,
            kind: id.startsWith("light.") ? "Light" : "Switch",
            isLight: id.startsWith("light."),
            state: st.state || "off",
            hexColor: rgbToHex(st.attributes?.rgb_color),
          };
        });
    }

    async function loadData() {
      try {
        const [sRes, dsRes] = await Promise.all([
          UI.apiFetch("/api/v1/sensors"),
          UI.apiFetch("/api/v1/data-sources").catch(() => []),
        ]);
        state.sensors = Array.isArray(sRes) ? sRes : [];
        state.dataSources = Array.isArray(dsRes) ? dsRes : [];
        window._cachedDataSources = state.dataSources;
      } catch (err) {
        UI.toast(err.message, { type: "error" });
      }
      render();
    }

    function openSensorInspector(sensor = null) {
      stopPlaceInScene();
      const floors = getFloors();
      const defFloor = sensor?.floor_id || floors[0]?.id || "ground";
      const rooms = getRoomsForFloor(defFloor);
      const defArea = sensor?.area_id || rooms[0]?.ha_area || rooms[0]?.id || "server_alpha";
      const center = rooms[0] ? computeRoomCenter(rooms[0].points || rooms[0].poly) : { x: 3.5, z: 2.4 };

      state.view = "sensor_inspector";
      state.inspectorTab = "general";
      state.editingSensor = sensor;
      state.isNewSensor = !sensor;
      state.dirty = false;
      state.queryPreview = null;
      state.historyReadings = null;
      state.activityEvents = null;
      state.draft = {
        identifier: sensor?.identifier || "",
        name: sensor?.name || "",
        sensor_type: (sensor?.sensor_type || "thermohygrometer").toLowerCase(),
        floor_id: defFloor,
        area_id: defArea,
        placement_x: sensor?.placement_x ?? center.x,
        placement_z: sensor?.placement_z ?? center.z,
        placement_y: sensor?.placement_y ?? 1.5,
        temperature: sensor?.current_temperature ?? 21.5,
        humidity: sensor?.current_humidity ?? 45.0,
        power_kw: sensor?.power_kw ?? 2.4,
        amperes: sensor?.amperes ?? 12.5,
        volts: sensor?.volts ?? 220.0,
        data_source_id: sensor?.data_source_id || "",
        sql_query: sensor?.sql_query || "",
        sql_query_humidity: sensor?.sql_query_humidity || "",
        grafana_link_enabled: Boolean(sensor?.grafana_link_enabled),
        grafana_new_tab: sensor?.grafana_new_tab !== false,
        grafana_url: sensor?.grafana_url || "",
        temp_min_warning: sensor?.temp_min_warning ?? 15.0,
        temp_max_warning: sensor?.temp_max_warning ?? 27.0,
        temp_min_critical: sensor?.temp_min_critical ?? 10.0,
        temp_max_critical: sensor?.temp_max_critical ?? 30.0,
        humidity_min_warning: sensor?.humidity_min_warning ?? 30.0,
        humidity_max_warning: sensor?.humidity_max_warning ?? 65.0,
        humidity_min_critical: sensor?.humidity_min_critical ?? 20.0,
        humidity_max_critical: sensor?.humidity_max_critical ?? 75.0,
      };

      if (sensor?.identifier) {
        window.onFocusSensorCard?.(sensor.identifier);
      }
      render();
    }

    function openLightInspector(light = null) {
      stopPlaceInScene();
      const floors = getFloors();
      const defFloor = floors[0]?.id || "ground";
      const rooms = getRoomsForFloor(defFloor);
      state.view = "light_inspector";
      state.editingLight = light;
      state.isNewLight = !light;
      state.dirty = false;
      state.draft = light
        ? { ...light }
        : {
            id: "",
            name: "",
            kind: "Light",
            isLight: true,
            state: "on",
            hexColor: "#fff4d6",
            floor_id: defFloor,
            area_id: rooms[0]?.ha_area || rooms[0]?.id || "server_alpha",
            x: 2.5,
            z: 1.5,
          };
      render();
    }

    async function saveSensorDraft() {
      const d = state.draft;
      if (!String(d.name || "").trim()) {
        UI.toast(isId ? "Nama sensor wajib diisi" : "Sensor name is required", { type: "error" });
        return;
      }
      if (Number(d.temp_max_warning) > Number(d.temp_max_critical)) {
        UI.toast("Warning max temp cannot exceed critical max temp", { type: "error" });
        return;
      }
      if (Number(d.humidity_max_warning) > Number(d.humidity_max_critical)) {
        UI.toast("Warning max humidity cannot exceed critical max humidity", { type: "error" });
        return;
      }

      try {
        const thresholdsPayload = {
          temp_min_warning: Number(d.temp_min_warning),
          temp_max_warning: Number(d.temp_max_warning),
          temp_min_critical: Number(d.temp_min_critical),
          temp_max_critical: Number(d.temp_max_critical),
          humidity_min_warning: Number(d.humidity_min_warning),
          humidity_max_warning: Number(d.humidity_max_warning),
          humidity_min_critical: Number(d.humidity_min_critical),
          humidity_max_critical: Number(d.humidity_max_critical),
        };
        if (state.isNewSensor) {
          await window.monitsApi?.addAndPlaceSensorIn3D({
            name: d.name.trim(),
            sensorType: d.sensor_type,
            floorId: d.floor_id,
            areaId: d.area_id,
            x: d.placement_x,
            z: d.placement_z,
            mountY: d.placement_y,
            temperature: d.temperature,
            humidity: d.humidity,
            powerKw: d.power_kw,
            amperes: d.amperes,
            volts: d.volts,
            dataSourceId: d.data_source_id || null,
            sqlQuery: d.sql_query?.trim() || null,
            sqlQueryHumidity: d.sql_query_humidity?.trim() || null,
            grafanaLinkEnabled: d.grafana_link_enabled,
            grafanaNewTab: d.grafana_new_tab,
            grafanaUrl: d.grafana_url?.trim() || "",
            ...thresholdsPayload,
          });
          UI.toast(
            isId
              ? `Sensor "${d.name.trim()}" ditempatkan di (${d.placement_x}m, ${d.placement_z}m)`
              : `Placed "${d.name.trim()}" at (${d.placement_x}m, ${d.placement_z}m) & saved`,
            { type: "ok" }
          );
        } else {
          await window.monitsApi?.pushDbSensorReading({
            identifier: d.identifier,
            name: d.name.trim(),
            sensor_type: d.sensor_type,
            floor_id: d.floor_id,
            area_id: d.area_id,
            placement_x: Number(d.placement_x),
            placement_z: Number(d.placement_z),
            placement_y: Number(d.placement_y),
            temperature: d.temperature,
            humidity: d.humidity,
            power_kw: d.power_kw,
            amperes: d.amperes,
            volts: d.volts,
            data_source_id: d.data_source_id ?? "",
            sql_query: d.sql_query ?? "",
            sql_query_humidity: d.sql_query_humidity ?? "",
            grafana_link_enabled: Boolean(d.grafana_link_enabled),
            grafana_new_tab: Boolean(d.grafana_new_tab),
            grafana_url: (d.grafana_url || "").trim(),
            ...thresholdsPayload,
          });
          UI.toast(isId ? `Sensor "${d.name.trim()}" disimpan` : `Saved "${d.name.trim()}"`, { type: "ok" });
        }
        state.dirty = false;
        state.view = "list";
        await loadData();
      } catch (err) {
        UI.toast(err.message, { type: "error" });
      }
    }

    async function deleteSensorWithUndo(sensor) {
      const ok = await UI.confirm({
        title: isId ? "Hapus Sensor" : "Delete Sensor",
        message: isId
          ? `Hapus sensor "${sensor.name}" dari database dan denah 3D?`
          : `Delete sensor "${sensor.name}" from the database and 3D floor plan?`,
        confirmLabel: isId ? "Hapus" : "Delete",
        danger: true,
      });
      if (!ok) return;
      const snapshot = { ...sensor };
      try {
        await window.monitsApi?.deleteSensor(sensor.identifier);
        state.view = "list";
        await loadData();
        UI.toast(`Deleted "${snapshot.name}"`, {
          type: "ok",
          undoLabel: isId ? "Urungkan" : "Undo",
          onUndo: async () => {
            await window.monitsApi?.addAndPlaceSensorIn3D({
              name: snapshot.name,
              sensorType: snapshot.sensor_type || "thermohygrometer",
              floorId: snapshot.floor_id || "ground",
              areaId: snapshot.area_id || "server_alpha",
              x: snapshot.placement_x ?? 3.0,
              z: snapshot.placement_z ?? 2.5,
              mountY: snapshot.placement_y ?? 1.5,
              temperature: snapshot.current_temperature,
              humidity: snapshot.current_humidity,
              powerKw: snapshot.power_kw,
              amperes: snapshot.amperes,
              volts: snapshot.volts,
              dataSourceId: snapshot.data_source_id || null,
              sqlQuery: snapshot.sql_query || null,
              sqlQueryHumidity: snapshot.sql_query_humidity || null,
              grafanaLinkEnabled: Boolean(snapshot.grafana_link_enabled),
              grafanaNewTab: snapshot.grafana_new_tab !== false,
              grafanaUrl: snapshot.grafana_url || "",
            });
            UI.toast(`Restored "${snapshot.name}"`, { type: "ok" });
            await loadData();
          },
        });
      } catch (err) {
        UI.toast(err.message, { type: "error" });
      }
    }

    async function loadSensorHistory() {
      if (!state.editingSensor?.identifier) return;
      try {
        const res = await UI.apiFetch(`/api/v1/sensors/${encodeURIComponent(state.editingSensor.identifier)}/history?hours=24&limit=120`);
        state.historyReadings = res.readings || [];
      } catch (_) {
        state.historyReadings = [];
      }
      render();
    }

    async function loadSensorActivity() {
      if (!state.editingSensor?.identifier) return;
      try {
        const res = await UI.apiFetch(`/api/v1/sensors/${encodeURIComponent(state.editingSensor.identifier)}/activity`);
        state.activityEvents = res.events || [];
      } catch (_) {
        state.activityEvents = [];
      }
      render();
    }

    async function runSqlQueryPreview(whichQuery) {
      const dsId = state.draft.data_source_id;
      const sql = whichQuery === 2 ? state.draft.sql_query_humidity : state.draft.sql_query;
      if (!dsId) {
        UI.toast("Select a Data Source first", { type: "warn" });
        return;
      }
      if (!sql || !sql.trim()) {
        UI.toast("Enter a SQL query to test", { type: "warn" });
        return;
      }
      state.queryPreview = { loading: true };
      render();
      try {
        const res = await UI.apiFetch(`/api/v1/data-sources/${encodeURIComponent(dsId)}/query`, {
          method: "POST",
          body: { query: sql.trim(), format: "table", hours_back: 24, limit: 8 },
        });
        state.queryPreview = { ok: true, rows: res.rows || [], columns: res.columns || [], ms: res.execution_ms };
      } catch (err) {
        state.queryPreview = { ok: false, error: err.message };
      }
      render();
    }

    function renderSensorInspector() {
      const d = state.draft;
      const floors = getFloors();
      const rooms = getRoomsForFloor(d.floor_id);
      const t = d.sensor_type;
      const tabs = [
        { id: "general", label: isId ? "Umum" : "General" },
        { id: "datasource", label: isId ? "Sumber Data" : "Data Source" },
        { id: "thresholds", label: isId ? "Ambang Batas" : "Thresholds" },
        ...(!state.isNewSensor
          ? [
              { id: "history", label: isId ? "Riwayat" : "History" },
              { id: "activity", label: isId ? "Aktivitas" : "Activity" },
            ]
          : []),
      ];

      let tabBody = "";
      if (state.inspectorTab === "general") {
        tabBody = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="ms-field">
              <label class="ms-field-label">${isId ? "Nama Sensor" : "Sensor Name"}</label>
              <input id="msSensorNameInput" class="ms-input" data-df="name" value="${esc(d.name)}" placeholder="e.g. Rack A04 Cold Aisle" ${!canWrite ? "disabled" : ""}>
            </div>
            <div class="ms-field">
              <label class="ms-field-label">${isId ? "Tipe Sensor" : "Sensor Type"}</label>
              <select id="msSensorTypeSelect" class="ms-select" data-df="sensor_type" ${!canWrite ? "disabled" : ""}>
                ${SENSOR_TYPES.map((st) => `<option value="${st.value}" ${t === st.value ? "selected" : ""}>${esc(isId ? st.id : st.en)}</option>`).join("")}
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label">${isId ? "Lantai" : "Floor"}</label>
                <select class="ms-select" data-df="floor_id" ${!canWrite ? "disabled" : ""}>
                  ${floors.map((f) => `<option value="${esc(f.id)}" ${d.floor_id === f.id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">${isId ? "Ruangan / Zona" : "Room / Zone"}</label>
                <select class="ms-select" data-df="area_id" ${!canWrite ? "disabled" : ""}>
                  ${
                    rooms.length
                      ? rooms.map((r) => `<option value="${esc(r.ha_area || r.id)}" ${d.area_id === (r.ha_area || r.id) ? "selected" : ""}>${esc(r.name || r.id)}</option>`).join("")
                      : `<option value="server_alpha">General Floor Area</option>`
                  }
                </select>
              </div>
            </div>
            <div style="padding:10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span class="ms-field-label" style="margin:0;">${isId ? "Posisi 3D (meter)" : "3D Position (meters)"}</span>
                ${
                  canWrite
                    ? `<button type="button" id="msPlaceInSceneBtn" class="ms-btn ms-btn-sm ${state.placingInScene ? "ms-btn-primary" : ""}">
                        📍 ${state.placingInScene ? (isId ? "Klik di Denah..." : "Picking on scene...") : (isId ? "Tempatkan di Denah" : "Place in scene")}
                      </button>`
                    : ""
                }
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
                <div class="ms-field"><label class="ms-field-label">X (m)</label><input id="msSensorXInput" type="number" step="0.1" class="ms-input" data-df="placement_x" value="${esc(d.placement_x)}" ${!canWrite ? "disabled" : ""}></div>
                <div class="ms-field"><label class="ms-field-label">Z (m)</label><input id="msSensorZInput" type="number" step="0.1" class="ms-input" data-df="placement_z" value="${esc(d.placement_z)}" ${!canWrite ? "disabled" : ""}></div>
                <div class="ms-field"><label class="ms-field-label">Y (m)</label><input id="msSensorYInput" type="number" step="0.1" class="ms-input" data-df="placement_y" value="${esc(d.placement_y)}" ${!canWrite ? "disabled" : ""}></div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              ${t === "thermohygrometer" || t === "thermometer" ? `<div class="ms-field"><label class="ms-field-label">Temperature (°C)</label><input id="msSensorTempInput" type="number" step="0.1" class="ms-input" data-df="temperature" value="${esc(d.temperature)}" ${!canWrite ? "disabled" : ""}></div>` : ""}
              ${t === "thermohygrometer" || t === "hygrometer" ? `<div class="ms-field"><label class="ms-field-label">Humidity (%RH)</label><input id="msSensorHumInput" type="number" step="0.5" class="ms-input" data-df="humidity" value="${esc(d.humidity)}" ${!canWrite ? "disabled" : ""}></div>` : ""}
              ${t === "power_meter" ? `<div class="ms-field"><label class="ms-field-label">Power (kW)</label><input type="number" step="0.1" class="ms-input" data-df="power_kw" value="${esc(d.power_kw)}" ${!canWrite ? "disabled" : ""}></div>` : ""}
              ${t === "ammeter" ? `<div class="ms-field"><label class="ms-field-label">Current (A)</label><input type="number" step="0.1" class="ms-input" data-df="amperes" value="${esc(d.amperes)}" ${!canWrite ? "disabled" : ""}></div>` : ""}
              ${t === "voltmeter" ? `<div class="ms-field"><label class="ms-field-label">Voltage (V)</label><input type="number" step="0.5" class="ms-input" data-df="volts" value="${esc(d.volts)}" ${!canWrite ? "disabled" : ""}></div>` : ""}
            </div>
          </div>
        `;
      } else if (state.inspectorTab === "datasource") {
        let previewHtml = "";
        if (state.queryPreview?.loading) {
          previewHtml = `<div class="ms-skeleton" style="width:100%;height:48px;"></div>`;
        } else if (state.queryPreview?.ok) {
          const cols = state.queryPreview.columns || [];
          const rows = state.queryPreview.rows || [];
          previewHtml = `
            <div style="padding:8px;border:1px solid var(--accent-green);border-radius:var(--radius-md);background:var(--bg-app);">
              <div style="font-size:12px;color:var(--accent-green);font-weight:600;margin-bottom:6px;">✓ ${rows.length} row(s) · ${Math.round(state.queryPreview.ms || 0)} ms</div>
              <div class="ms-table-wrap">
                <table class="ms-table" style="font-size:11.5px;">
                  <thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
                  <tbody>${rows.slice(0, 5).map((r) => `<tr>${cols.map((c) => `<td class="ms-code">${esc(r[c])}</td>`).join("")}</tr>`).join("")}</tbody>
                </table>
              </div>
            </div>
          `;
        } else if (state.queryPreview && !state.queryPreview.ok) {
          previewHtml = `<div class="ms-field-error" style="padding:8px;border:1px solid var(--accent-danger);border-radius:var(--radius-md);">✕ ${esc(state.queryPreview.error)}</div>`;
        }

        tabBody = `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="ms-field">
              <label class="ms-field-label">
                <span>${isId ? "Sumber Data (Grafana / SQL)" : "Data Source (Grafana / SQL)"}</span>
                <a href="/admin/settings" id="msGotoDsSettings" style="font-size:11.5px;color:var(--accent-cyan);">Manage sources ↗</a>
              </label>
              <select class="ms-select" data-df="data_source_id" ${!canWrite ? "disabled" : ""}>
                <option value="">Local DB (Manual / MQTT / API)</option>
                ${state.dataSources.map((ds) => `<option value="${esc(ds.id)}" ${String(d.data_source_id) === String(ds.id) ? "selected" : ""}>${esc(ds.name)} (${esc(ds.source_type)})</option>`).join("")}
              </select>
            </div>
            <div class="ms-field">
              <label class="ms-field-label">
                <span>SQL Query #1 (Primary / Combined)</span>
                ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm" id="msTestSql1Btn">▶ Test &amp; Preview</button>` : ""}
              </label>
              <textarea rows="4" class="ms-textarea ms-code" data-df="sql_query" ${!canWrite ? "disabled" : ""} placeholder='SELECT Date_Time AS "time", Temperature, Humidity FROM sensor_table WHERE Date_Time BETWEEN $__timeFrom() AND $__timeTo() ORDER BY Date_Time'>${esc(d.sql_query)}</textarea>
            </div>
            <div class="ms-field">
              <label class="ms-field-label">
                <span>SQL Query #2 (Optional Separate Humidity)</span>
                ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm" id="msTestSql2Btn">▶ Test #2</button>` : ""}
              </label>
              <textarea rows="3" class="ms-textarea ms-code" data-df="sql_query_humidity" ${!canWrite ? "disabled" : ""} placeholder='SELECT Date_Time AS "time", Humidity FROM ...'>${esc(d.sql_query_humidity)}</textarea>
            </div>
            ${previewHtml}
            <div style="padding-top:10px;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;gap:14px;flex-wrap:wrap;">
                <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
                  <input type="checkbox" data-dfb="grafana_link_enabled" ${d.grafana_link_enabled ? "checked" : ""} ${!canWrite ? "disabled" : ""}>
                  <span>Linked URL on chart click</span>
                </label>
                <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
                  <input type="checkbox" data-dfb="grafana_new_tab" ${d.grafana_new_tab ? "checked" : ""} ${!canWrite ? "disabled" : ""}>
                  <span>Open in new tab</span>
                </label>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">Grafana / External Dashboard URL</label>
                <input type="url" class="ms-input" data-df="grafana_url" value="${esc(d.grafana_url)}" placeholder="http://10.101.0.1:3000/d/..." ${!canWrite ? "disabled" : ""}>
              </div>
            </div>
          </div>
        `;
      } else if (state.inspectorTab === "thresholds") {
        tabBody = `
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div style="font-size:12.5px;color:var(--text-muted);">Per-sensor warning and critical thresholds used for 3D status halos and alerting.</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field"><label class="ms-field-label">Temp Warning Min (°C)</label><input type="number" step="0.5" class="ms-input" data-df="temp_min_warning" value="${esc(d.temp_min_warning)}" ${!canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Temp Warning Max (°C)</label><input type="number" step="0.5" class="ms-input" data-df="temp_max_warning" value="${esc(d.temp_max_warning)}" ${!canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Temp Critical Min (°C)</label><input type="number" step="0.5" class="ms-input" data-df="temp_min_critical" value="${esc(d.temp_min_critical)}" ${!canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Temp Critical Max (°C)</label><input type="number" step="0.5" class="ms-input" data-df="temp_max_critical" value="${esc(d.temp_max_critical)}" ${!canWrite ? "disabled" : ""}></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;padding-top:8px;border-top:1px solid var(--border-subtle);">
              <div class="ms-field"><label class="ms-field-label">Humidity Warning Min (%)</label><input type="number" step="1" class="ms-input" data-df="humidity_min_warning" value="${esc(d.humidity_min_warning)}" ${!canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Humidity Warning Max (%)</label><input type="number" step="1" class="ms-input" data-df="humidity_max_warning" value="${esc(d.humidity_max_warning)}" ${!canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Humidity Critical Min (%)</label><input type="number" step="1" class="ms-input" data-df="humidity_min_critical" value="${esc(d.humidity_min_critical)}" ${!canWrite ? "disabled" : ""}></div>
              <div class="ms-field"><label class="ms-field-label">Humidity Critical Max (%)</label><input type="number" step="1" class="ms-input" data-df="humidity_max_critical" value="${esc(d.humidity_max_critical)}" ${!canWrite ? "disabled" : ""}></div>
            </div>
          </div>
        `;
      } else if (state.inspectorTab === "history") {
        tabBody =
          state.historyReadings === null
            ? `<div class="ms-skeleton" style="height:140px;"></div>`
            : buildMiniHistorySvg(state.historyReadings);
      } else if (state.inspectorTab === "activity") {
        if (state.activityEvents === null) {
          tabBody = `<div class="ms-skeleton" style="height:90px;"></div>`;
        } else if (!state.activityEvents.length) {
          tabBody = `<div class="ms-empty">No recent alerts or audit activity for this sensor.</div>`;
        } else {
          tabBody = `
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${state.activityEvents
                .map(
                  (ev) => `
                <div style="padding:8px 10px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-app);font-size:12.5px;">
                  <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
                    <span class="ms-badge ${ev.severity === "critical" ? "ms-badge-red" : ev.severity === "warning" ? "ms-badge-amber" : "ms-badge-cyan"}">${esc(ev.status)}</span>
                    <span class="ms-code" style="font-size:11px;color:var(--text-dim);">${ev.timestamp ? esc(new Date(ev.timestamp).toLocaleString()) : "—"}</span>
                  </div>
                  <div>${esc(ev.summary)}</div>
                </div>`
                )
                .join("")}
            </div>
          `;
        }
      }

      dock.open({
        id: "sensors_module",
        title: state.isNewSensor ? (isId ? "Sensor Baru" : "New Sensor") : d.name || d.identifier,
        icon: "🌡️",
        tabsHtml: tabs
          .map((tb) => `<button type="button" class="ms-tab ${state.inspectorTab === tb.id ? "active" : ""}" data-sitab="${tb.id}">${esc(tb.label)}</button>`)
          .join(""),
        contentHtml: `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <button type="button" class="ms-btn ms-btn-sm" id="msBackToSensorsBtn">← ${isId ? "Kembali ke Daftar" : "Back to Table"}</button>
            ${state.dirty ? `<span class="ms-badge ms-badge-amber">${isId ? "Belum disimpan" : "Unsaved changes"}</span>` : ""}
          </div>
          ${tabBody}
        `,
        footerHtml: `
          ${!state.isNewSensor && canWrite ? `<button type="button" class="ms-btn ms-btn-danger" id="msSensorDelBtn" style="margin-right:auto;">🗑️ ${isId ? "Hapus" : "Delete"}</button>` : ""}
          <button type="button" class="ms-btn" id="msSensorCancelBtn">${isId ? "Batal" : "Cancel"}</button>
          ${canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="msSensorSaveBtn">💾 ${state.isNewSensor ? (isId ? "Simpan & Tempatkan" : "Create & Place") : (isId ? "Simpan" : "Save")}</button>` : ""}
        `,
        onClose: () => stopPlaceInScene(),
      });

      dock.tabsEl.querySelectorAll("[data-sitab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.inspectorTab = btn.dataset.sitab;
          if (state.inspectorTab === "history" && state.historyReadings === null) loadSensorHistory();
          if (state.inspectorTab === "activity" && state.activityEvents === null) loadSensorActivity();
          render();
        });
      });

      dock.bodyEl.querySelector("#msBackToSensorsBtn")?.addEventListener("click", () => {
        stopPlaceInScene();
        window.monitsApi?.setExpandedSensor?.(null);
        state.view = "list";
        render();
      });
      dock.bodyEl.querySelector("#msGotoDsSettings")?.addEventListener("click", (e) => {
        e.preventDefault();
        window.MonitsRouter?.navigate("/admin/settings");
      });
      dock.bodyEl.querySelector("#msPlaceInSceneBtn")?.addEventListener("click", () => {
        if (state.placingInScene) {
          stopPlaceInScene();
          render();
        } else {
          startPlaceInScene((x, z) => {
            state.draft.placement_x = x;
            state.draft.placement_z = z;
            state.dirty = true;
            UI.toast(`Picked coordinates: X=${x}m, Z=${z}m`, { type: "ok" });
            render();
          });
        }
      });
      dock.bodyEl.querySelector("#msTestSql1Btn")?.addEventListener("click", () => runSqlQueryPreview(1));
      dock.bodyEl.querySelector("#msTestSql2Btn")?.addEventListener("click", () => runSqlQueryPreview(2));

      dock.bodyEl.querySelectorAll("[data-df]").forEach((inp) => {
        const sync = () => {
          const k = inp.dataset.df;
          state.draft[k] = inp.value;
          state.dirty = true;
          if (k === "floor_id") {
            const nextRooms = getRoomsForFloor(inp.value);
            if (nextRooms.length) {
              state.draft.area_id = nextRooms[0].ha_area || nextRooms[0].id;
            }
            render();
          } else if (k === "sensor_type") {
            render();
          }
        };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      dock.bodyEl.querySelectorAll("[data-dfb]").forEach((cb) => {
        cb.addEventListener("change", () => {
          state.draft[cb.dataset.dfb] = cb.checked;
          state.dirty = true;
        });
      });

      dock.footEl.querySelector("#msSensorCancelBtn")?.addEventListener("click", () => {
        stopPlaceInScene();
        window.monitsApi?.setExpandedSensor?.(null);
        state.view = "list";
        render();
      });
      dock.footEl.querySelector("#msSensorSaveBtn")?.addEventListener("click", saveSensorDraft);
      dock.footEl.querySelector("#msSensorDelBtn")?.addEventListener("click", () => {
        if (state.editingSensor) deleteSensorWithUndo(state.editingSensor);
      });
    }

    function renderLightInspector() {
      const d = state.draft;
      const floors = getFloors();
      const rooms = getRoomsForFloor(d.floor_id || floors[0]?.id);

      dock.open({
        id: "sensors_module",
        title: state.isNewLight ? (isId ? "Lampu Virtual Baru" : "New Virtual Light") : d.name,
        icon: "💡",
        contentHtml: `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <button type="button" class="ms-btn ms-btn-sm" id="msBackToLightsBtn">← ${isId ? "Kembali ke Daftar" : "Back to Table"}</button>
            ${state.dirty ? `<span class="ms-badge ms-badge-amber">${isId ? "Belum disimpan" : "Unsaved"}</span>` : ""}
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="ms-field">
              <label class="ms-field-label">Name</label>
              <input class="ms-input" data-lf="name" value="${esc(d.name)}" placeholder="e.g. Cold Aisle LED Strip" ${!canWrite ? "disabled" : ""}>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="ms-field">
                <label class="ms-field-label">State</label>
                <select class="ms-select" data-lf="state" ${!canWrite ? "disabled" : ""}>
                  <option value="on" ${d.state === "on" ? "selected" : ""}>ON</option>
                  <option value="off" ${d.state !== "on" ? "selected" : ""}>OFF</option>
                </select>
              </div>
              <div class="ms-field">
                <label class="ms-field-label">Light Color</label>
                <input type="color" class="ms-input" data-lf="hexColor" value="${esc(d.hexColor || "#fff4d6")}" style="padding:3px;height:36px;" ${!canWrite ? "disabled" : ""}>
              </div>
            </div>
            ${
              state.isNewLight
                ? `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div class="ms-field">
                  <label class="ms-field-label">Floor</label>
                  <select class="ms-select" data-lf="floor_id">
                    ${floors.map((f) => `<option value="${esc(f.id)}" ${d.floor_id === f.id ? "selected" : ""}>${esc(f.name || f.id)}</option>`).join("")}
                  </select>
                </div>
                <div class="ms-field">
                  <label class="ms-field-label">Room</label>
                  <select class="ms-select" data-lf="area_id">
                    ${rooms.length ? rooms.map((r) => `<option value="${esc(r.ha_area || r.id)}">${esc(r.name || r.id)}</option>`).join("") : `<option value="server_alpha">General</option>`}
                  </select>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;">
                <div class="ms-field"><label class="ms-field-label">X (m)</label><input type="number" step="0.1" class="ms-input" data-lf="x" value="${esc(d.x)}"></div>
                <div class="ms-field"><label class="ms-field-label">Z (m)</label><input type="number" step="0.1" class="ms-input" data-lf="z" value="${esc(d.z)}"></div>
                <button type="button" class="ms-btn ms-btn-sm" id="msPlaceLightBtn">📍 Pick</button>
              </div>`
                : ""
            }
          </div>
        `,
        footerHtml: `
          ${!state.isNewLight && canWrite ? `<button type="button" class="ms-btn ms-btn-danger" id="msLightDelBtn" style="margin-right:auto;">🗑️ Delete</button>` : ""}
          <button type="button" class="ms-btn" id="msLightCancelBtn">Cancel</button>
          ${canWrite ? `<button type="button" class="ms-btn ms-btn-primary" id="msLightSaveBtn">💾 Save</button>` : ""}
        `,
        onClose: () => stopPlaceInScene(),
      });

      dock.bodyEl.querySelector("#msBackToLightsBtn")?.addEventListener("click", () => {
        state.view = "list";
        render();
      });
      dock.bodyEl.querySelector("#msPlaceLightBtn")?.addEventListener("click", () => {
        startPlaceInScene((x, z) => {
          state.draft.x = x;
          state.draft.z = z;
          state.dirty = true;
          render();
        });
      });
      dock.bodyEl.querySelectorAll("[data-lf]").forEach((inp) => {
        const sync = () => {
          state.draft[inp.dataset.lf] = inp.value;
          state.dirty = true;
        };
        inp.addEventListener("input", sync);
        inp.addEventListener("change", sync);
      });
      dock.footEl.querySelector("#msLightCancelBtn")?.addEventListener("click", () => {
        state.view = "list";
        render();
      });
      dock.footEl.querySelector("#msLightSaveBtn")?.addEventListener("click", async () => {
        if (!String(d.name || "").trim()) {
          UI.toast("Light name is required", { type: "error" });
          return;
        }
        try {
          if (state.isNewLight) {
            await window.monitsApi?.addVirtualLight({
              name: d.name.trim(),
              floorId: d.floor_id || "ground",
              areaId: d.area_id || "server_alpha",
              x: d.x,
              z: d.z,
              hexColor: d.hexColor || "#fff4d6",
            });
            UI.toast(`Added light "${d.name.trim()}"`, { type: "ok" });
          } else {
            await window.monitsApi?.renameVirtualLight(d.id, d.name.trim());
            await window.monitsApi?.setVirtualLight(d.id, { state: d.state, hexColor: d.hexColor });
            UI.toast(`Saved light "${d.name.trim()}"`, { type: "ok" });
          }
          state.view = "list";
          render();
        } catch (err) {
          UI.toast(err.message, { type: "error" });
        }
      });
      dock.footEl.querySelector("#msLightDelBtn")?.addEventListener("click", async () => {
        const ok = await UI.confirm({
          title: "Delete Virtual Light",
          message: `Delete "${d.name}" from the 3D floor plan?`,
          confirmLabel: "Delete",
          danger: true,
        });
        if (!ok) return;
        await window.monitsApi?.deleteVirtualLight(d.id);
        UI.toast(`Deleted "${d.name}"`, { type: "ok" });
        state.view = "list";
        render();
      });
    }

    function renderList() {
      const lights = getLightsList();
      dock.open({
        id: "sensors_module",
        title: isId ? "Sensor & Lampu" : "Sensors & Lights",
        icon: "💡",
        tabsHtml: `
          <button type="button" class="ms-tab ${state.subTab === "sensors" ? "active" : ""}" data-sltab="sensors">🌡️ ${isId ? "Sensor" : "Sensors"} (${state.sensors.length})</button>
          <button type="button" class="ms-tab ${state.subTab === "lights" ? "active" : ""}" data-sltab="lights">💡 ${isId ? "Lampu Virtual" : "Virtual Lights"} (${lights.length})</button>
        `,
        contentHtml: `<div id="msSlListHost"></div>`,
        footerHtml: "",
        onClose: () => stopPlaceInScene(),
      });

      dock.tabsEl.querySelectorAll("[data-sltab]").forEach((b) => {
        b.addEventListener("click", () => {
          state.subTab = b.dataset.sltab;
          state.selectedIds.clear();
          state.searchQuery = "";
          state.page = 1;
          render();
        });
      });

      const listHost = dock.bodyEl.querySelector("#msSlListHost");
      if (state.subTab === "sensors") {
        const dsMap = Object.fromEntries(state.dataSources.map((x) => [String(x.id), x.name]));
        const filtered = state.sensors.filter((s) => !state.typeFilter || (s.sensor_type || "").toLowerCase() === state.typeFilter);
        const bulkHtml =
          canWrite && state.selectedIds.size > 0
            ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-danger" id="msSensorsBulkDel">🗑️ Delete (${state.selectedIds.size})</button>`
            : "";

        UI.renderDataTable(listHost, {
          rows: filtered,
          rowKey: (s) => s.identifier,
          selectable: canWrite,
          selectedIds: state.selectedIds,
          searchQuery: state.searchQuery,
          sortKey: state.sortKey,
          sortDir: state.sortDir,
          page: state.page,
          pageSize: 15,
          searchPlaceholder: isId ? "Cari sensor atau ruangan..." : "Search sensors or rooms...",
          toolbarExtraHtml: `
            ${bulkHtml}
            <select class="ms-select" id="msSensorTypeFilter" style="width:auto;min-height:32px;padding:4px 8px;font-size:12px;">
              <option value="">Type: All</option>
              ${SENSOR_TYPES.map((st) => `<option value="${st.value}" ${state.typeFilter === st.value ? "selected" : ""}>${esc(st.value)}</option>`).join("")}
            </select>
            ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm" id="btnSyncAllSql">🔄 Sync SQL</button>` : ""}
            ${canWrite ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="msNewSensorBtn">+ ${isId ? "Sensor Baru" : "New Sensor"}</button>` : ""}
          `,
          columns: [
            {
              key: "name",
              label: "Sensor",
              sortable: true,
              searchValue: (s) => `${s.name || ""} ${s.area_id || ""} ${s.sensor_type || ""} ${s.identifier || ""}`,
              render: (s) => `
                <div><strong>${esc(s.name)}</strong></div>
                <div style="font-size:11.5px;color:var(--text-muted);">${esc(s.area_id || "ground")} · ${esc(s.sensor_type || "thermohygrometer")}</div>
              `,
            },
            {
              key: "current_temperature",
              label: "Live Value",
              sortable: true,
              render: (s) => `<span class="ms-code" style="font-weight:600;">${esc(formatSensorValue(s))}</span>`,
            },
            {
              key: "data_source_id",
              label: "Source",
              render: (s) =>
                s.data_source_id
                  ? `<span class="ms-badge ms-badge-cyan">${esc(dsMap[String(s.data_source_id)] || "SQL")}</span>`
                  : `<span class="ms-badge ms-badge-muted">Local</span>`,
            },
            {
              key: "status",
              label: "Status",
              render: (s) =>
                `<span class="ms-badge ${s.status === "online" ? "ms-badge-green" : "ms-badge-muted"}">${esc(s.status || "online")}</span>`,
            },
            {
              key: "_act",
              label: "",
              render: (s) => `<button type="button" class="ms-btn ms-btn-sm" data-edit-sensor="${esc(s.identifier)}">${canWrite ? "Edit" : "Inspect"}</button>`,
            },
          ],
          onRowClick: (s) => openSensorInspector(s),
          onStateChange: (patch) => {
            const wasSearchFocused = document.activeElement?.matches?.("[data-ms-table-search]");
            const caret = wasSearchFocused ? document.activeElement.selectionStart : null;
            Object.assign(state, patch);
            render();
            if (wasSearchFocused) {
              const inp = dock.bodyEl.querySelector("[data-ms-table-search]");
              if (inp) {
                inp.focus();
                if (caret != null) inp.setSelectionRange(caret, caret);
              }
            }
          },
        });

        listHost.querySelector("#msSensorTypeFilter")?.addEventListener("change", (e) => {
          state.typeFilter = e.target.value;
          state.page = 1;
          render();
        });
        listHost.querySelector("#msNewSensorBtn")?.addEventListener("click", () => openSensorInspector(null));
        listHost.querySelector("#btnSyncAllSql")?.addEventListener("click", async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = "⏳ Syncing...";
          try {
            await window.monitsApi?.syncSqlSensors();
            UI.toast("SQL sensors synchronized", { type: "ok" });
            await loadData();
          } catch (err) {
            UI.toast(err.message, { type: "error" });
          } finally {
            btn.disabled = false;
          }
        });
        listHost.querySelector("#msSensorsBulkDel")?.addEventListener("click", async () => {
          const ids = [...state.selectedIds];
          const ok = await UI.confirm({
            title: "Bulk Delete Sensors",
            message: `Delete ${ids.length} selected sensor(s) from DB and 3D floor plan?`,
            confirmLabel: "Delete Selected",
            danger: true,
          });
          if (!ok) return;
          try {
            await UI.apiFetch("/api/v1/sensors/bulk-delete", { method: "POST", body: { identifiers: ids } });
            for (const id of ids) {
              await window.monitsApi?.deleteSensor?.(id).catch(() => {});
            }
            state.selectedIds.clear();
            UI.toast(`Deleted ${ids.length} sensor(s)`, { type: "ok" });
            await loadData();
          } catch (err) {
            UI.toast(err.message, { type: "error" });
          }
        });
        listHost.querySelectorAll("[data-edit-sensor]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const s = state.sensors.find((x) => x.identifier === btn.dataset.editSensor);
            if (s) openSensorInspector(s);
          });
        });
      } else {
        UI.renderDataTable(listHost, {
          rows: lights,
          rowKey: (l) => l.id,
          searchQuery: state.searchQuery,
          searchPlaceholder: "Search lights...",
          toolbarExtraHtml: canWrite
            ? `<button type="button" class="ms-btn ms-btn-sm ms-btn-primary" id="msNewLightBtn">+ New Light</button>`
            : "",
          columns: [
            {
              key: "name",
              label: "Light / Switch",
              sortable: true,
              render: (l) => `
                <div style="display:flex;align-items:center;gap:8px;">
                  <span style="width:12px;height:12px;border-radius:50%;background:${esc(l.hexColor)};border:1px solid var(--border-color);flex-shrink:0;"></span>
                  <strong>${esc(l.name)}</strong>
                </div>`,
            },
            {
              key: "state",
              label: "State",
              render: (l) =>
                canWrite
                  ? `<button type="button" class="ms-btn ms-btn-sm ${l.state === "on" ? "ms-btn-primary" : ""}" data-toggle-light="${esc(l.id)}" data-next="${l.state === "on" ? "off" : "on"}">${l.state === "on" ? "ON" : "OFF"}</button>`
                  : `<span class="ms-badge ${l.state === "on" ? "ms-badge-green" : "ms-badge-muted"}">${l.state.toUpperCase()}</span>`,
            },
            {
              key: "_act",
              label: "",
              render: (l) => `<button type="button" class="ms-btn ms-btn-sm" data-edit-light="${esc(l.id)}">${canWrite ? "Edit" : "Inspect"}</button>`,
            },
          ],
          onRowClick: (l) => openLightInspector(l),
          onStateChange: (p) => {
            Object.assign(state, p);
            render();
          },
        });

        listHost.querySelector("#msNewLightBtn")?.addEventListener("click", () => openLightInspector(null));
        listHost.querySelectorAll("[data-toggle-light]").forEach((btn) => {
          btn.addEventListener("click", async (e) => {
            e.stopPropagation();
            await window.onVirtualLightToggle?.(btn.dataset.toggleLight, btn.dataset.next);
            render();
          });
        });
        listHost.querySelectorAll("[data-edit-light]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const l = lights.find((x) => x.id === btn.dataset.editLight);
            if (l) openLightInspector(l);
          });
        });
      }
    }

    function render() {
      if (state.view === "sensor_inspector") renderSensorInspector();
      else if (state.view === "light_inspector") renderLightInspector();
      else renderList();
    }

    const onLiveChange = () => {
      if (state.view === "list") {
        // Sync cached sensors & lights without disrupting an open inspector form
        const cached = window.monitsApi?.getSensors?.();
        if (Array.isArray(cached) && cached.length) state.sensors = cached;
        render();
      }
    };
    window.addEventListener("monits-sensors-changed", onLiveChange);

    render();
    loadData();

    return {
      reload: loadData,
      destroy: () => {
        stopPlaceInScene();
        window.removeEventListener("monits-sensors-changed", onLiveChange);
      },
    };
  }

  window.SensorsLightsUI = { mount };
})();
