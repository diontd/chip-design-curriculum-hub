/* SkillByte Curriculum Hub — Data-Driven Guide & Progress Tracker */

const state = {
  manifest: [],
  curriculum: null,
  progress: { slug: "", completed_drills: [], completed_gates: [], active_node_id: null },
  selectedNodeId: null,
  overriddenNodes: new Set(),
  energyFilter: "all",
  searchQuery: "",
  viewMode: "tiers",
  serverOnline: false,
  resetArmed: false,
  resetTimer: null,
};

const els = {
  btnLevelMenu: document.getElementById("btn-level-menu"),
  btnLevelMenuLabel: document.getElementById("btn-level-menu-label"),
  levelHubView: document.getElementById("level-hub-view"),
  levelHubGroups: document.getElementById("level-hub-groups"),
  search: document.getElementById("node-search"),
  syncBadge: document.getElementById("sync-badge"),
  banner: document.getElementById("status-banner"),
  bannerText: document.getElementById("status-banner-text"),
  btnRetry: document.getElementById("btn-retry"),
  loading: document.getElementById("loading-view"),
  empty: document.getElementById("empty-view"),
  hub: document.getElementById("hub-view"),
  spotlightCard: document.getElementById("spotlight-card"),
  spotlightEyebrow: document.getElementById("spotlight-eyebrow"),
  spotlightLoadChip: document.getElementById("spotlight-load-chip"),
  spotlightTitle: document.getElementById("spotlight-title"),
  spotlightSummary: document.getElementById("spotlight-summary"),
  spotlightMeta: document.getElementById("spotlight-meta"),
  btnStartNext: document.getElementById("btn-start-next"),
  domainChip: document.getElementById("curriculum-domain-chip"),
  budgetChip: document.getElementById("daily-budget-chip"),
  progressPercent: document.getElementById("progress-percent"),
  progressGates: document.getElementById("progress-gates"),
  progressDrills: document.getElementById("progress-drills"),
  progressFill: document.getElementById("progress-fill"),
  tiersContainer: document.getElementById("roadmap-tiers-container"),
  dagContainer: document.getElementById("roadmap-dag-container"),
  viewTiers: document.getElementById("view-tiers"),
  viewDag: document.getElementById("view-dag"),
  insEmpty: document.getElementById("inspector-empty"),
  insBody: document.getElementById("inspector-body"),
  insId: document.getElementById("ins-id"),
  insStatus: document.getElementById("ins-status"),
  insLoad: document.getElementById("ins-load"),
  insTime: document.getElementById("ins-time"),
  insTitle: document.getElementById("ins-title"),
  insSummary: document.getElementById("ins-summary"),
  insDims: document.getElementById("ins-dims"),
  insPrereqBar: document.getElementById("ins-prereq-bar"),
  insLockedGuard: document.getElementById("ins-locked-guard"),
  insLockedText: document.getElementById("ins-locked-text"),
  chkOverrideLock: document.getElementById("chk-override-lock"),
  insScaffold: document.getElementById("ins-scaffold"),
  insScaffoldText: document.getElementById("ins-scaffold-text"),
  insTakeaway: document.getElementById("ins-takeaway"),
  insConcepts: document.getElementById("ins-concepts"),
  insDrillCount: document.getElementById("ins-drill-count"),
  insDrills: document.getElementById("ins-drills"),
  insProjectTitle: document.getElementById("ins-project-title"),
  insProjectDesc: document.getElementById("ins-project-desc"),
  insProjectConstraints: document.getElementById("ins-project-constraints"),
  insGateCount: document.getElementById("ins-gate-count"),
  insGates: document.getElementById("ins-gates"),
  insResources: document.getElementById("ins-resources"),
  specDialog: document.getElementById("spec-dialog"),
  specBody: document.getElementById("spec-dialog-body"),
  backupDialog: document.getElementById("backup-dialog"),
  backupFeedback: document.getElementById("backup-feedback"),
  btnReset: document.getElementById("btn-reset-progress"),
};

const STORAGE_PREFIX = "skillbyte_progress_v1_";
const LAST_SLUG_KEY = "skillbyte_last_slug";

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setSyncStatus(online, label) {
  state.serverOnline = online;
  els.syncBadge.textContent = label;
  els.syncBadge.classList.toggle("is-offline", !online);
}

function showBanner(msg) {
  els.bannerText.textContent = msg;
  els.banner.classList.remove("hidden");
}

function hideBanner() {
  els.banner.classList.add("hidden");
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat memuat ${url}`);
  }
  return res.json();
}

function loadLocalProgress(slug) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + slug);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { slug, completed_drills: [], completed_gates: [], active_node_id: null };
}

function saveLocalProgress(progress) {
  try {
    localStorage.setItem(STORAGE_PREFIX + progress.slug, JSON.stringify(progress));
  } catch (_) {}
}

async function persistProgress() {
  if (!state.curriculum) return;
  const payload = {
    slug: state.curriculum.slug,
    completed_drills: state.progress.completed_drills,
    completed_gates: state.progress.completed_gates,
    active_node_id: state.progress.active_node_id,
  };
  saveLocalProgress(payload);

  if (!state.serverOnline) {
    setSyncStatus(false, "Tersimpan di browser");
    return;
  }
  try {
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const saved = await res.json();
    state.progress = saved;
    setSyncStatus(true, "Tersimpan ke disk");
  } catch (_) {
    setSyncStatus(false, "Offline · cache browser");
  }
}

function computeStatuses(curriculum, progress) {
  const gateSet = new Set(progress.completed_gates || []);
  const drillSet = new Set(progress.completed_drills || []);
  const nodes = curriculum.nodes || [];
  const mastered = new Map();

  for (const node of nodes) {
    const gates = node.mastery_gates || [];
    const doneGates = gates.filter((g) => gateSet.has(g.id)).length;
    mastered.set(node.id, gates.length > 0 && doneGates === gates.length);
  }

  const statusMap = new Map();
  for (const node of nodes) {
    const prereqs = node.prerequisites || [];
    const missingPrereqs = prereqs.filter((pid) => !mastered.get(pid));
    const unlocked = missingPrereqs.length === 0;
    const gates = node.mastery_gates || [];
    const drills = node.drills || [];
    const doneGates = gates.filter((g) => gateSet.has(g.id)).length;
    const doneDrills = drills.filter((d) => drillSet.has(d.id)).length;

    let status = "locked";
    if (mastered.get(node.id)) {
      status = "mastered";
    } else if (unlocked) {
      status = doneGates > 0 || doneDrills > 0 ? "in_progress" : "ready";
    }
    statusMap.set(node.id, {
      status,
      unlocked,
      missingPrereqs,
      doneDrills,
      totalDrills: drills.length,
      doneGates,
      totalGates: gates.length,
    });
  }
  return statusMap;
}

function statusLabel(status) {
  if (status === "mastered") return "Mastered";
  if (status === "in_progress") return "In Progress";
  if (status === "ready") return "Ready";
  return "Locked";
}

function loadLabel(load) {
  if (load === "ringan") return "Ringan";
  if (load === "sedang") return "Sedang";
  return "Berat";
}

function chooseSpotlightNode(curriculum, statusMap) {
  const nodes = curriculum.nodes || [];
  const energy = state.energyFilter;
  const matchesEnergy = (n) => energy === "all" || n.pedagogy.cognitive_load === energy;

  const activeInProgress = nodes.find((n) => statusMap.get(n.id).status === "in_progress" && matchesEnergy(n));
  if (activeInProgress) return activeInProgress;

  const firstReady = nodes.find((n) => statusMap.get(n.id).status === "ready" && matchesEnergy(n));
  if (firstReady) return firstReady;

  const anyActive = nodes.find((n) => {
    const st = statusMap.get(n.id).status;
    return st === "in_progress" || st === "ready";
  });
  return anyActive || null;
}

function renderSpotlight(curriculum, statusMap) {
  const nextNode = chooseSpotlightNode(curriculum, statusMap);
  const allMastered = (curriculum.nodes || []).every((n) => statusMap.get(n.id).status === "mastered");

  els.spotlightCard.classList.toggle("block-mint", allMastered);
  els.spotlightCard.classList.toggle("block-amber", !allMastered);

  if (allMastered) {
    els.spotlightEyebrow.textContent = "CAPSTONE SELESAI";
    els.spotlightLoadChip.textContent = `${curriculum.nodes.length} MODUL`;
    els.spotlightTitle.textContent = "Seluruh jalur spesialisasi tuntas";
    els.spotlightSummary.textContent = curriculum.mastery_spec.target_output;
    els.spotlightMeta.textContent = "Semua Mastery Gate tercentang";
    els.btnStartNext.textContent = "Tinjau Capstone →";
    const cap = curriculum.nodes.find((n) => n.is_capstone) || curriculum.nodes[curriculum.nodes.length - 1];
    els.btnStartNext.onclick = () => cap && startModuleSession(cap.id);
    return;
  }

  if (!nextNode) return;
  const st = statusMap.get(nextNode.id);
  const ped = nextNode.pedagogy;
  const drillSet = new Set(state.progress.completed_drills || []);
  const nextDrill = (nextNode.drills || []).find((d) => !drillSet.has(d.id));

  els.spotlightLoadChip.textContent = `${nextNode.id} · ${loadLabel(ped.cognitive_load).toUpperCase()}`;

  if (nextDrill) {
    els.spotlightEyebrow.textContent = `NEXT DRILL · ${nextDrill.duration_minutes}M`;
    els.spotlightTitle.textContent = nextDrill.title;
    els.spotlightSummary.textContent = `${nextNode.title} — ${nextDrill.instructions}`;
  } else {
    els.spotlightEyebrow.textContent = "NEXT STEP · MASTERY GATE";
    els.spotlightTitle.textContent = `Uji Mastery Gate ${nextNode.id}`;
    els.spotlightSummary.textContent = nextNode.mastery_gates?.[0]?.criterion || nextNode.summary;
  }

  els.spotlightMeta.textContent = `${ped.session_minutes}m/sesi · ${st.doneDrills}/${st.totalDrills} drills · ${st.doneGates}/${st.totalGates} gates`;
  els.btnStartNext.textContent = st.status === "in_progress" ? "Lanjutkan Sesi →" : "Mulai Sesi →";
  els.btnStartNext.onclick = () => startModuleSession(nextNode.id);
}

function renderProgressCard(curriculum, statusMap) {
  const nodes = curriculum.nodes || [];
  let totalGates = 0;
  let doneGates = 0;
  let totalDrills = 0;
  let doneDrills = 0;
  for (const n of nodes) {
    const st = statusMap.get(n.id);
    totalGates += st.totalGates;
    doneGates += st.doneGates;
    totalDrills += st.totalDrills;
    doneDrills += st.doneDrills;
  }
  const pct = totalGates ? Math.round((doneGates / totalGates) * 100) : 0;
  els.domainChip.textContent = curriculum.domain;
  els.budgetChip.textContent = `${curriculum.learner_profile.daily_session_minutes}m / hari`;
  els.progressPercent.textContent = `${pct}%`;
  els.progressGates.textContent = `${doneGates} / ${totalGates} Mastery Gates`;
  els.progressDrills.textContent = `${doneDrills} / ${totalDrills} Drills selesai`;
  els.progressFill.style.width = `${pct}%`;
}

function matchesSearchAndFilter(node) {
  if (state.energyFilter !== "all" && node.pedagogy.cognitive_load !== state.energyFilter) {
    return false;
  }
  const q = state.searchQuery.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    node.id,
    node.title,
    node.summary,
    ...(node.theory.core_concepts || []),
    ...(node.drills || []).map((d) => d.title),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function renderTiersRoadmap(curriculum, statusMap) {
  const tiers = [...(curriculum.tiers || [])].sort((a, b) => a.order - b.order);
  const nodes = curriculum.nodes || [];
  const filteredNodes = nodes.filter(matchesSearchAndFilter);

  if (filteredNodes.length === 0) {
    els.tiersContainer.innerHTML = `<div class="inspector-empty"><p>Tidak ada modul yang cocok dengan filter atau pencarian saat ini.</p></div>`;
    return;
  }

  els.tiersContainer.innerHTML = tiers
    .map((tier) => {
      const tierNodes = filteredNodes.filter((n) => n.tier_id === tier.id);
      if (tierNodes.length === 0) return "";
      const cardsHtml = tierNodes
        .map((node) => {
          const st = statusMap.get(node.id);
          const selected = node.id === state.selectedNodeId ? "is-selected" : "";
          const capstoneClass = node.is_capstone ? "is-capstone" : "";
          const pct = st.totalGates ? Math.round((st.doneGates / st.totalGates) * 100) : 0;
          const prereqText = (node.prerequisites || []).length
            ? `Prasyarat: ${node.prerequisites.join(", ")}`
            : "Tanpa prasyarat";

          return `
            <button type="button" class="node-card status-${st.status} ${selected} ${capstoneClass}" data-node-id="${escapeHtml(node.id)}">
              <div class="node-card-top">
                <div class="node-card-badges">
                  <span class="mono-badge">${escapeHtml(node.id)}</span>
                  <span class="status-pill ${st.status}">${statusLabel(st.status)}</span>
                  <span class="load-pill ${node.pedagogy.cognitive_load}">${loadLabel(node.pedagogy.cognitive_load)}</span>
                  ${node.is_capstone ? '<span class="cap-pill">Capstone</span>' : ""}
                </div>
                <span class="time-pill">${node.pedagogy.session_minutes}m × ${node.pedagogy.sessions_count}</span>
              </div>
              <h3 class="node-card-title">${escapeHtml(node.title)}</h3>
              <div class="node-card-meta">
                <span>${escapeHtml(prereqText)} · ${st.doneDrills}/${st.totalDrills} drills</span>
                <div class="mini-bar" title="${pct}% gate selesai">
                  <div class="mini-bar-fill" style="width:${pct}%"></div>
                </div>
              </div>
            </button>`;
        })
        .join("");

      return `
        <div class="tier-group">
          <div class="tier-head">
            <span class="tier-name">${escapeHtml(tier.id)} · ${escapeHtml(tier.name)}</span>
            <span class="tier-desc">${escapeHtml(tier.description)}</span>
          </div>
          <div class="node-list">${cardsHtml}</div>
        </div>`;
    })
    .join("");

  els.tiersContainer.querySelectorAll(".node-card").forEach((btn) => {
    btn.addEventListener("click", () => selectNode(btn.dataset.nodeId));
  });
}

function wrapSvgTitle(title, maxChars = 21, maxLines = 3) {
  const words = title.split(/\s+/);
  const lines = [];
  let current = "";
  let usedWords = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!current) {
      current = w;
      usedWords++;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
      usedWords++;
    } else {
      lines.push(current);
      if (lines.length === maxLines) {
        current = "";
        break;
      }
      current = w;
      usedWords++;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (usedWords < words.length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.length >= maxChars ? last.slice(0, maxChars - 1) + "…" : last + "…";
  }
  return lines;
}

function renderDagRoadmap(curriculum, statusMap) {
  const tiers = [...(curriculum.tiers || [])].sort((a, b) => a.order - b.order);
  const nodes = curriculum.nodes || [];
  const colWidth = 190;
  const rowHeight = 108;
  const padX = 14;
  const padY = 44;

  const byTier = tiers.map((t) => nodes.filter((n) => n.tier_id === t.id));
  const maxRows = Math.max(1, ...byTier.map((arr) => arr.length));
  const width = Math.max(520, tiers.length * colWidth + padX * 2 - 24);
  const height = maxRows * rowHeight + padY + 16;

  const coords = new Map();
  byTier.forEach((group, colIdx) => {
    group.forEach((node, rowIdx) => {
      coords.set(node.id, {
        x: padX + colIdx * colWidth,
        y: padY + rowIdx * rowHeight,
        w: 162,
        h: 86,
      });
    });
  });

  const colors = {
    mastered: { fill: "#122a22", stroke: "#2ce59b", text: "#5ef0b4" },
    in_progress: { fill: "#102731", stroke: "#19d3ee", text: "#67e8f9" },
    ready: { fill: "#2c1e0c", stroke: "#ff9f1c", text: "#ffb956" },
    locked: { fill: "#11131a", stroke: "#404659", text: "#9ca3b8" },
  };

  const tierHeaders = tiers
    .map((t, i) => `<text x="${padX + i * colWidth}" y="24" fill="#c2c8d6" font-size="12" font-weight="700">${escapeHtml(t.id + " · " + t.name)}</text>`)
    .join("");

  const matchMap = new Map(nodes.map((n) => [n.id, matchesSearchAndFilter(n)]));

  const edges = [];
  for (const node of nodes) {
    const to = coords.get(node.id);
    for (const pid of node.prerequisites || []) {
      const from = coords.get(pid);
      if (!from || !to) continue;
      const x1 = from.x + from.w;
      const y1 = from.y + from.h / 2;
      const x2 = to.x;
      const y2 = to.y + to.h / 2;
      const mx = (x1 + x2) / 2;
      const activeEdge = matchMap.get(pid) && matchMap.get(node.id);
      const stroke = statusMap.get(pid).status === "mastered" ? "#2ce59b" : "rgba(255,255,255,0.28)";
      edges.push(`<path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="2" opacity="${activeEdge ? 1 : 0.2}" />`);
    }
  }

  const boxes = nodes
    .map((node) => {
      const c = coords.get(node.id);
      const st = statusMap.get(node.id);
      const basePal = colors[st.status];
      const pal = node.is_capstone
        ? {
            fill: st.status === "mastered" ? "#152f27" : "#22143a",
            stroke: st.status === "mastered" ? "#2ce59b" : "#8b5cf6",
            text: st.status === "mastered" ? "#5ef0b4" : "#d8c8ff",
          }
        : basePal;
      const isSelected = node.id === state.selectedNodeId;
      const isMatch = matchMap.get(node.id);
      const titleLines = wrapSvgTitle(node.title, 21, 3);
      const tspans = titleLines
        .map((line, idx) => `<tspan x="${c.x + 10}" dy="${idx === 0 ? 0 : 14}">${escapeHtml(line)}</tspan>`)
        .join("");
      const capTag = node.is_capstone ? " ★" : "";

      return `
        <g class="dag-node-rect" data-node-id="${escapeHtml(node.id)}" opacity="${isMatch ? 1 : 0.22}" tabindex="0" role="button" aria-label="${escapeHtml(node.id + ' ' + node.title)}">
          <title>${escapeHtml(node.id + " · " + node.title + " (" + statusLabel(st.status) + ")")}</title>
          <rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12" fill="${pal.fill}" stroke="${isSelected ? "#ffffff" : pal.stroke}" stroke-width="${isSelected ? 2.5 : 1.6}" />
          <text x="${c.x + 10}" y="${c.y + 19}" fill="${pal.text}" font-size="11" font-weight="700" font-family="monospace">${escapeHtml(node.id + " · " + statusLabel(st.status) + capTag)}</text>
          <text x="${c.x + 10}" y="${c.y + 38}" fill="#f7f8fa" font-size="11.5" font-weight="700">${tspans}</text>
        </g>`;
    })
    .join("");

  els.dagContainer.innerHTML = `<svg class="dag-svg" viewBox="0 0 ${width} ${height}">${tierHeaders}${edges.join("")}${boxes}</svg>`;
  els.dagContainer.querySelectorAll(".dag-node-rect").forEach((el) => {
    el.addEventListener("click", () => selectNode(el.dataset.nodeId));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectNode(el.dataset.nodeId);
      }
    });
  });
}

function renderInspector(curriculum, statusMap) {
  const node = (curriculum.nodes || []).find((n) => n.id === state.selectedNodeId);
  if (!node) {
    els.insEmpty.classList.remove("hidden");
    els.insBody.classList.add("hidden");
    return;
  }

  els.insEmpty.classList.add("hidden");
  els.insBody.classList.remove("hidden");

  const st = statusMap.get(node.id);
  const isLockedAndBlocked = !st.unlocked && !state.overriddenNodes.has(node.id);
  const drillSet = new Set(state.progress.completed_drills || []);
  const gateSet = new Set(state.progress.completed_gates || []);

  els.insId.textContent = node.id;
  els.insStatus.textContent = statusLabel(st.status);
  els.insStatus.className = `status-pill ${st.status}`;
  els.insLoad.textContent = `${loadLabel(node.pedagogy.cognitive_load)} · ${node.pedagogy.new_concepts_count} konsep`;
  els.insLoad.className = `load-pill ${node.pedagogy.cognitive_load}`;
  els.insTime.textContent = `${node.pedagogy.session_minutes}m × ${node.pedagogy.sessions_count} sesi (${node.pedagogy.estimated_hours}j)`;
  els.insTitle.textContent = node.title;
  els.insSummary.textContent = node.summary;

  els.insDims.innerHTML = (node.dimensions || [])
    .map((d) => `<span class="dim-chip">${escapeHtml(d)}</span>`)
    .join("");

  if ((node.prerequisites || []).length > 0) {
    els.insPrereqBar.classList.remove("hidden");
    els.insPrereqBar.innerHTML =
      `<span>Prasyarat:</span>` +
      node.prerequisites
        .map((pid) => `<button type="button" class="prereq-jump" data-jump-id="${escapeHtml(pid)}">${escapeHtml(pid)}</button>`)
        .join("");
    els.insPrereqBar.querySelectorAll(".prereq-jump").forEach((b) => {
      b.addEventListener("click", () => selectNode(b.dataset.jumpId));
    });
  } else {
    els.insPrereqBar.classList.add("hidden");
  }

  // Locked Prerequisite Guardrail
  if (!st.unlocked) {
    els.insLockedGuard.classList.remove("hidden");
    els.chkOverrideLock.checked = state.overriddenNodes.has(node.id);
    els.insLockedText.textContent = `Selesaikan Mastery Gate pada ${st.missingPrereqs.join(", ")} terlebih dahulu untuk membuka modul ini secara normal.`;
  } else {
    els.insLockedGuard.classList.add("hidden");
  }

  if (node.pedagogy.scaffolding_note) {
    els.insScaffold.classList.remove("hidden");
    els.insScaffoldText.textContent = node.pedagogy.scaffolding_note;
  } else {
    els.insScaffold.classList.add("hidden");
  }

  els.insTakeaway.textContent = node.theory.key_takeaway;
  els.insConcepts.innerHTML = (node.theory.core_concepts || [])
    .map((c) => `<li>${escapeHtml(c)}</li>`)
    .join("");

  els.insDrillCount.textContent = `${st.doneDrills}/${st.totalDrills}`;
  els.insDrills.innerHTML = (node.drills || [])
    .map((d) => {
      const done = drillSet.has(d.id);
      const revHtml = (d.spaced_review_of || []).length
        ? `<span class="res-badge">Review: ${escapeHtml(d.spaced_review_of.join(", "))}</span>`
        : "";
      return `
        <label class="check-item ${done ? "is-done" : ""} ${isLockedAndBlocked ? "is-disabled" : ""}">
          <input type="checkbox" data-drill-id="${escapeHtml(d.id)}" ${done ? "checked" : ""} ${isLockedAndBlocked ? "disabled" : ""} />
          <div class="check-content">
            <div class="check-title-row">
              <span class="check-title">${escapeHtml(d.title)}</span>
              <span class="time-pill">${d.duration_minutes}m</span>
              ${revHtml}
            </div>
            <span class="check-desc">${escapeHtml(d.instructions)}</span>
          </div>
        </label>`;
    })
    .join("");

  els.insDrills.querySelectorAll("input[type='checkbox']").forEach((cb) => {
    cb.addEventListener("change", () => toggleProgressItem(node.id, "completed_drills", cb.dataset.drillId, cb.checked));
  });

  els.insProjectTitle.textContent = node.mini_project.title;
  els.insProjectDesc.textContent = node.mini_project.description;
  els.insProjectConstraints.innerHTML = (node.mini_project.constraints || [])
    .map((c) => `<li>${escapeHtml(c)}</li>`)
    .join("");

  els.insGateCount.textContent = `${st.doneGates}/${st.totalGates}`;
  els.insGates.innerHTML = (node.mastery_gates || [])
    .map((g) => {
      const done = gateSet.has(g.id);
      return `
        <label class="check-item gate-item ${done ? "is-done" : ""} ${isLockedAndBlocked ? "is-disabled" : ""}">
          <input type="checkbox" data-gate-id="${escapeHtml(g.id)}" ${done ? "checked" : ""} ${isLockedAndBlocked ? "disabled" : ""} />
          <div class="check-content">
            <div class="check-title-row">
              <span class="mono-badge">${escapeHtml(g.id)}</span>
              <span class="check-title">${escapeHtml(g.criterion)}</span>
            </div>
          </div>
        </label>`;
    })
    .join("");

  els.insGates.querySelectorAll("input[type='checkbox']").forEach((cb) => {
    cb.addEventListener("change", () => toggleProgressItem(node.id, "completed_gates", cb.dataset.gateId, cb.checked));
  });

  els.insResources.innerHTML = (node.resources || [])
    .map((r) => {
      const titleEl = r.url
        ? `<a class="resource-link" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.title)} ↗</a>`
        : `<span class="resource-title-plain">${escapeHtml(r.title)}${r.author ? " — " + escapeHtml(r.author) : ""}</span>`;
      const verBadge = r.verified
        ? `<span class="res-badge verified">verified</span>`
        : `<span class="res-badge unverified">perlu verifikasi</span>`;
      return `
        <div class="resource-item">
          <div class="resource-top">
            ${titleEl}
            <div class="resource-tags">
              <span class="res-badge">${escapeHtml(r.type)}</span>
              ${verBadge}
            </div>
          </div>
          ${r.note ? `<span class="resource-note">${escapeHtml(r.note)}</span>` : ""}
        </div>`;
    })
    .join("");
}

function toggleProgressItem(nodeId, field, id, checked) {
  const list = new Set(state.progress[field] || []);
  if (checked) list.add(id);
  else list.delete(id);
  state.progress[field] = Array.from(list);
  state.progress.active_node_id = nodeId;
  renderAll();
  persistProgress();
}

function selectNode(nodeId) {
  // Peeking at a node updates the inspector without overwriting persisted active_node_id
  state.selectedNodeId = nodeId;
  renderAll();
  if (window.innerWidth <= 720) {
    document.getElementById("section-inspector").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function startModuleSession(nodeId) {
  state.selectedNodeId = nodeId;
  state.progress.active_node_id = nodeId;
  renderAll();
  persistProgress();
  document.getElementById("section-inspector").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderSpecModal(curriculum) {
  const spec = curriculum.mastery_spec;
  els.specBody.innerHTML = `
    <div class="spec-block">
      <h3>Target Mastery Output</h3>
      <p>${escapeHtml(spec.target_output)}</p>
    </div>
    <div class="spec-block">
      <h3>Batasan Dunia Nyata</h3>
      <ul class="concept-list">${(spec.real_world_constraints || []).map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
    </div>
    <div class="spec-block">
      <h3>Entry Baseline</h3>
      <ul class="concept-list">${(spec.entry_baseline || []).map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
    </div>
    <div class="spec-block">
      <h3>Explicit Non-Goals (Di Luar Skop)</h3>
      <div class="nongoal-chips">${(spec.non_goals || []).map((g) => `<span class="nongoal-chip">${escapeHtml(g)}</span>`).join("")}</div>
    </div>`;
}

function renderAll() {
  if (!state.curriculum) return;
  const statusMap = computeStatuses(state.curriculum, state.progress);
  renderSpotlight(state.curriculum, statusMap);
  renderProgressCard(state.curriculum, statusMap);
  renderTiersRoadmap(state.curriculum, statusMap);
  renderDagRoadmap(state.curriculum, statusMap);
  renderInspector(state.curriculum, statusMap);
  renderSpecModal(state.curriculum);
}

async function loadCurriculum(slug) {
  hideBanner();
  els.loading.classList.remove("hidden");
  els.hub.classList.add("hidden");
  els.empty.classList.add("hidden");
  state.overriddenNodes.clear();

  try {
    const curriculum = await fetchJson(`/api/curriculum?slug=${encodeURIComponent(slug)}`);
    let progress = loadLocalProgress(slug);
    try {
      const serverProg = await fetchJson(`/api/progress?slug=${encodeURIComponent(slug)}`);
      progress = serverProg;
      saveLocalProgress(progress);
      setSyncStatus(true, "Tersimpan ke disk");
    } catch (_) {
      setSyncStatus(false, "Cache browser");
    }

    state.curriculum = curriculum;
    state.progress = progress;
    localStorage.setItem(LAST_SLUG_KEY, slug);

    const statusMap = computeStatuses(curriculum, progress);
    const defaultNode =
      (progress.active_node_id && statusMap.has(progress.active_node_id) ? progress.active_node_id : null) ||
      (chooseSpotlightNode(curriculum, statusMap) || curriculum.nodes[0] || {}).id ||
      null;
    state.selectedNodeId = defaultNode;

    els.loading.classList.add("hidden");
    els.hub.classList.remove("hidden");
    renderAll();
  } catch (err) {
    els.loading.classList.add("hidden");
    showBanner(`Gagal memuat kurikulum "${slug}": ${err.message}`);
  }
}

async function boot() {
  hideBanner();
  els.loading.classList.remove("hidden");
  els.hub.classList.add("hidden");
  els.empty.classList.add("hidden");

  try {
    const manifestData = await fetchJson("/api/manifest");
    const list = manifestData.curricula || [];
    state.manifest = list;
    setSyncStatus(true, "Terhubung ke Hub");

    if (list.length === 0) {
      els.loading.classList.add("hidden");
      els.empty.classList.remove("hidden");
      return;
    }

    renderLevelHub(list);
    showLevelHub();
  } catch (err) {
    els.loading.classList.add("hidden");
    els.empty.classList.remove("hidden");
    setSyncStatus(false, "Server Hub offline");
    showBanner(`Tidak dapat terhubung ke server lokal Hub (${err.message}). Jalankan start-hub.py atau muat file JSON lokal.`);
  }
}

const LEVEL_ICONS = {
  1: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  2: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16"/>',
  3: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  4: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  5: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
  6: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5M3 17.5l9 5 9-5"/>',
  7: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  8: '<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M6 7.5v9M8.5 5C14 5 18 7 18 9.5M8.5 19C14 19 18 17 18 14.5"/>',
  9: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M11 7.3L6 16.7M13 7.3l5 9.4M7.5 19h9"/>',
  10: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z"/>',
};

function getLevelIcon(slug) {
  const m = slug.match(/^chip-l(\d+)/i);
  const body = m ? LEVEL_ICONS[Number(m[1])] : LEVEL_ICONS[1];
  return `<svg class="level-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const CARD_STYLES = {
  1: { grad: "linear-gradient(135deg, #2962FF 0%, #00B0FF 100%)", dark: false },
  2: { grad: "linear-gradient(135deg, #00C853 0%, #00BFA5 100%)", dark: false },
  3: { grad: "linear-gradient(135deg, #FF6D00 0%, #FF1744 100%)", dark: false },
  4: { grad: "linear-gradient(135deg, #651FFF 0%, #D500F9 100%)", dark: false },
  5: { grad: "linear-gradient(135deg, #00B0FF 0%, #00E676 100%)", dark: true },
  6: { grad: "linear-gradient(135deg, #FF3D00 0%, #FFAB00 100%)", dark: false },
  7: { grad: "linear-gradient(135deg, #00E5FF 0%, #651FFF 100%)", dark: false },
  8: { grad: "linear-gradient(135deg, #D500F9 0%, #304FFE 100%)", dark: false },
  9: { grad: "linear-gradient(135deg, #F50057 0%, #651FFF 100%)", dark: false },
  10: { grad: "linear-gradient(135deg, #FFD600 0%, #FF3D00 100%)", dark: true },
};

let activeHubFilter = "all";

function getCardStyle(slug) {
  const m = slug.match(/^chip-l(\d+)/i);
  return CARD_STYLES[m ? Number(m[1]) : 1] || CARD_STYLES[1];
}

function getLevelBadge(slug) {
  const m = slug.match(/^chip-l(\d+[a-z]?)-/i);
  return m ? `L${m[1].toUpperCase()}` : "LVL";
}

function showLevelHub() {
  els.loading.classList.add("hidden");
  els.hub.classList.add("hidden");
  els.levelHubView.classList.remove("hidden");
  els.btnLevelMenuLabel.textContent = `Semua Level (${state.manifest.length})`;
  els.btnLevelMenu.classList.add("is-active");
}

function renderLevelHub(list) {
  const allGroups = [
    {
      key: "base",
      tag: "shared",
      title: "Fondasi & Core ASIC (L1–L6)",
      items: list.filter((c) => /^chip-l[1-6]-/.test(c.slug)),
    },
    {
      key: "a",
      tag: "digital",
      title: "Track A · Microarchitecture & RTL (L7A–L10A)",
      items: list.filter((c) => /^chip-l\d+a-/.test(c.slug)),
    },
    {
      key: "b",
      tag: "shared",
      title: "Track B · Design Verification & Formal (L7B–L10B)",
      items: list.filter((c) => /^chip-l\d+b-/.test(c.slug)),
    },
    {
      key: "c",
      tag: "ams",
      title: "Track C · Physical Design & STA (L7C–L10C)",
      items: list.filter((c) => /^chip-l\d+c-/.test(c.slug)),
    },
  ].filter((g) => g.items.length > 0);

  const visibleGroups =
    activeHubFilter === "all" ? allGroups : allGroups.filter((g) => g.key === activeHubFilter);

  const filterBar = `
    <div class="oled-filter-strip" role="tablist" aria-label="Filter Jalur Piramida">
      ${[
        ["all", "All Levels (18)"],
        ["base", "Fondasi L1–L6"],
        ["a", "Track A · RTL"],
        ["b", "Track B · DV"],
        ["c", "Track C · PD"],
      ]
        .map(
          ([k, label]) =>
            `<button type="button" class="oled-pill ${activeHubFilter === k ? "is-active" : ""}" data-hub-filter="${k}">${label}</button>`
        )
        .join("")}
    </div>
  `;

  let cardIndex = 0;
  const groupsHtml = visibleGroups
    .map(
      (g) => `
      <div class="oled-branch-divider">
        <span class="oled-branch-tag tag-${g.tag}">${escapeHtml(g.title)}</span>
        <div class="oled-branch-line"></div>
      </div>
      <div class="oled-cards-stack">
        ${g.items
          .map((item) => {
            const st = getCardStyle(item.slug);
            return `
            <button type="button" class="oled-level-card ${st.dark ? "dark-ink" : ""}" data-slug="${escapeHtml(item.slug)}" style="background:${st.grad};--i:${cardIndex++}">
              <div class="oled-card-art" aria-hidden="true">${getLevelIcon(item.slug)}</div>
              <div class="oled-card-body">
                <div class="oled-meta-row">
                  <span class="oled-level-pill">${escapeHtml(getLevelBadge(item.slug))}</span>
                  <span class="oled-time-pill">${item.node_count} modul · ${item.estimated_hours} jam</span>
                </div>
                <div class="oled-card-title">${escapeHtml(item.title.replace(/^Chip Design L\d+[A-Z]?:\s*/i, ""))}</div>
              </div>
            </button>`;
          })
          .join("")}
      </div>`
    )
    .join("");

  const totalModules = list.reduce((acc, c) => acc + (c.node_count || 0), 0);
  const totalHours = Math.round(list.reduce((acc, c) => acc + (c.estimated_hours || 0), 0));
  const bentoHtml = `
    <div class="oled-bento-row">
      <div class="oled-bento oled-bento-yellow">
        <span class="oled-bento-kicker">Total Pyramid</span>
        <div class="oled-bento-big">${list.length}</div>
        <div class="oled-bento-sub">Level kurikulum (L1–L6 + 3 Track Puncak)</div>
      </div>
      <div class="oled-bento oled-bento-mint">
        <span class="oled-bento-kicker">Kurikulum Inti</span>
        <div class="oled-bento-big">${totalModules}</div>
        <div class="oled-bento-sub">Modul tervalidasi · ~${totalHours} jam belajar</div>
      </div>
    </div>
  `;

  els.levelHubGroups.innerHTML = filterBar + groupsHtml + bentoHtml;

  els.levelHubGroups.querySelectorAll("[data-hub-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeHubFilter = btn.getAttribute("data-hub-filter") || "all";
      renderLevelHub(list);
    });
  });

  els.levelHubGroups.querySelectorAll(".oled-level-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slug = btn.getAttribute("data-slug");
      if (!slug) return;
      els.levelHubView.classList.add("hidden");
      els.btnLevelMenuLabel.textContent = "← Semua Level";
      els.btnLevelMenu.classList.remove("is-active");
      loadCurriculum(slug);
    });
  });
}

function disarmResetButton() {
  state.resetArmed = false;
  if (state.resetTimer) {
    clearTimeout(state.resetTimer);
    state.resetTimer = null;
  }
  els.btnReset.textContent = "Reset Progres Kurikulum Ini";
  els.btnReset.classList.remove("is-armed");
}

// Event Wiring
els.btnLevelMenu.addEventListener("click", () => {
  showLevelHub();
});

els.search.addEventListener("input", () => {
  state.searchQuery = els.search.value;
  renderAll();
});

els.btnRetry.addEventListener("click", boot);

els.chkOverrideLock.addEventListener("change", () => {
  if (!state.selectedNodeId) return;
  if (els.chkOverrideLock.checked) state.overriddenNodes.add(state.selectedNodeId);
  else state.overriddenNodes.delete(state.selectedNodeId);
  renderAll();
});

document.querySelectorAll(".filter-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-pill").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    state.energyFilter = btn.dataset.load;
    renderAll();
  });
});

els.viewTiers.addEventListener("click", () => {
  state.viewMode = "tiers";
  els.viewTiers.classList.add("is-active");
  els.viewDag.classList.remove("is-active");
  els.tiersContainer.classList.remove("hidden");
  els.dagContainer.classList.add("hidden");
});

els.viewDag.addEventListener("click", () => {
  state.viewMode = "dag";
  els.viewDag.classList.add("is-active");
  els.viewTiers.classList.remove("is-active");
  els.dagContainer.classList.remove("hidden");
  els.tiersContainer.classList.add("hidden");
});

document.getElementById("btn-open-spec").addEventListener("click", () => els.specDialog.showModal());
document.getElementById("btn-open-backup").addEventListener("click", () => {
  els.backupFeedback.textContent = "";
  disarmResetButton();
  els.backupDialog.showModal();
});

document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
  btn.addEventListener("click", () => {
    disarmResetButton();
    document.getElementById(btn.dataset.closeDialog).close();
  });
});

// Close dialogs when clicking on backdrop outside dialog box
[els.specDialog, els.backupDialog].forEach((dlg) => {
  dlg.addEventListener("click", (e) => {
    const rect = dlg.getBoundingClientRect();
    const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
    if (!inside) {
      disarmResetButton();
      dlg.close();
    }
  });
});

document.getElementById("btn-export-progress").addEventListener("click", () => {
  if (!state.curriculum) return;
  const blob = new Blob([JSON.stringify(state.progress, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${state.curriculum.slug}-progress.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  els.backupFeedback.textContent = "File progress.json berhasil diekspor.";
});

document.getElementById("import-progress-input").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file || !state.curriculum) return;
  try {
    const parsed = JSON.parse(await file.text());
    state.progress = {
      slug: state.curriculum.slug,
      completed_drills: parsed.completed_drills || [],
      completed_gates: parsed.completed_gates || [],
      active_node_id: parsed.active_node_id || state.selectedNodeId,
    };
    renderAll();
    await persistProgress();
    els.backupFeedback.textContent = "Progres berhasil diimpor.";
  } catch (err) {
    els.backupFeedback.textContent = `Gagal membaca JSON: ${err.message}`;
  } finally {
    e.target.value = "";
  }
});

els.btnReset.addEventListener("click", async () => {
  if (!state.curriculum) return;
  if (!state.resetArmed) {
    state.resetArmed = true;
    els.btnReset.textContent = "Klik sekali lagi untuk konfirmasi reset";
    els.btnReset.classList.add("is-armed");
    els.backupFeedback.textContent = "Peringatan: klik tombol merah sekali lagi dalam 4 detik untuk menghapus seluruh progres kurikulum ini.";
    state.resetTimer = setTimeout(disarmResetButton, 4000);
    return;
  }
  disarmResetButton();
  const firstId = state.curriculum.nodes[0]?.id || null;
  state.progress = { slug: state.curriculum.slug, completed_drills: [], completed_gates: [], active_node_id: firstId };
  state.selectedNodeId = firstId;
  state.overriddenNodes.clear();
  renderAll();
  await persistProgress();
  els.backupFeedback.textContent = "Progres kurikulum ini berhasil direset.";
});

document.getElementById("local-json-input").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    state.curriculum = data;
    state.progress = loadLocalProgress(data.slug || "local");
    state.selectedNodeId = data.nodes?.[0]?.id || null;
    els.select.innerHTML = `<option value="${escapeHtml(data.slug)}">${escapeHtml(data.title)}</option>`;
    syncSelectLabel();
    els.empty.classList.add("hidden");
    els.hub.classList.remove("hidden");
    hideBanner();
    setSyncStatus(false, "Mode file lokal");
    renderAll();
  } catch (err) {
    showBanner(`File JSON tidak valid: ${err.message}`);
  } finally {
    e.target.value = "";
  }
});

document.querySelectorAll(".mnav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mnav-btn").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    const t = btn.dataset.target;
    if (t === "spec") {
      els.specDialog.showModal();
      return;
    }
    if (t === "backup") {
      els.backupFeedback.textContent = "";
      disarmResetButton();
      els.backupDialog.showModal();
      return;
    }
    const map = {
      spotlight: "section-spotlight",
      roadmap: "section-roadmap",
      inspector: "section-inspector",
    };
    document.getElementById(map[t])?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

boot();
