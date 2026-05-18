/* Meal Planner — app.js */
"use strict";

// ── State ─────────────────────────────────────────────────────────────────────
let allMeals          = {};
let currentSchedule   = {};
let currentWeekOffset = 0;
let householdSize     = 4;
let selectedSuggestions = [];
let modalState        = {};   // { day, mealType }
let shoppingChecked   = [];

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  loadSettings().then(() => {
    loadMeals().then(() => getSchedule());
  });
});

// ── API helpers ───────────────────────────────────────────────────────────────
async function loadSettings() {
  const res = await fetch("/api/settings");
  const data = await res.json();
  householdSize = data.household_size || 4;
  document.getElementById("hh-badge").textContent = `${householdSize} people`;
  document.getElementById("hh-info").textContent  = `For ${householdSize}`;
  document.getElementById("hh-size-input").value  = householdSize;
}

async function saveSettingsApi() {
  await fetch("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ household_size: householdSize }),
  });
}

async function loadMeals() {
  const res = await fetch("/api/meals");
  allMeals = await res.json();
}

async function getSchedule() {
  const res          = await fetch("/api/schedule");
  currentSchedule    = await res.json();
  renderWeek();
  renderRecipes();
}

// ── Settings modal ─────────────────────────────────────────────────────────────
function openSettings() {
  document.getElementById("hh-size-input").value = householdSize;
  document.getElementById("settings-modal").style.display = "flex";
}

function closeSettings() {
  document.getElementById("settings-modal").style.display = "none";
}

function saveSettings() {
  const val = parseInt(document.getElementById("hh-size-input").value);
  if (val >= 1 && val <= 12) {
    householdSize = val;
    document.getElementById("hh-badge").textContent = `${householdSize} people`;
    document.getElementById("hh-info").textContent  = `For ${householdSize}`;
    saveSettingsApi();
    closeSettings();
    // Refresh shopping list if on that tab
    if (document.getElementById("shopping-tab").classList.contains("active")) {
      loadShoppingList();
    }
  }
}

// ── Week helpers ──────────────────────────────────────────────────────────────
function getWeekDays(offset = 0) {
  const today  = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - today.getDay() + 1 + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function isoDate(d) { return d.toISOString().slice(0, 10); }

const DAY_NAMES  = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const MONTHS     = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONTHS_L   = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// ── Tab navigation ────────────────────────────────────────────────────────────
function showTab(tab) {
  // Hide all tab contents
  document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
  // Show the target tab
  document.getElementById(`${tab}-tab`).classList.add("active");
  // Update nav button highlights
  document.querySelectorAll("header nav button").forEach(b => b.classList.remove("active"));
  document.querySelectorAll("header nav button").forEach(b => {
    if (b.getAttribute("onclick")?.includes(tab)) b.classList.add("active");
  });
  // Load data for each tab
  if (tab === "shopping") {
    loadShoppingList();
  }
  if (tab === "recipes") {
    renderRecipes();
  }
  // Debug flash
  const dbg = document.getElementById("dbg-bar");
  if (dbg) {
    dbg.textContent = "showTab(" + tab + ") fired";
    dbg.style.display = "block";
    setTimeout(() => dbg.style.display = "none", 3000);
  }
}

// ── Week navigation ───────────────────────────────────────────────────────────
function prevWeek() { currentWeekOffset -= 1; renderWeek(); }
function nextWeek() { currentWeekOffset += 1; renderWeek(); }

// ── Render week grid ──────────────────────────────────────────────────────────
function renderWeek() {
  const days     = getWeekDays(currentWeekOffset);
  const weekStart = days[0];
  const weekEnd   = days[6];

  document.getElementById("week-label").textContent =
    `${weekStart.getDate()} ${MONTHS[weekStart.getMonth()]} – ${weekEnd.getDate()} ${MONTHS[weekEnd.getMonth()]} ${weekEnd.getFullYear()}`;

  const grid     = document.getElementById("week-grid");
  grid.innerHTML = "";
  const todayIso = isoDate(new Date());

  for (const day of days) {
    const dayStr  = isoDate(day);
    const dayData = currentSchedule[dayStr] || { breakfast: null, lunch: null, dinner: null };
    const isToday = dayStr === todayIso;
    const dayName = day.getDay() === 0 ? "Sun" : DAY_NAMES[day.getDay() - 1];

    const card = document.createElement("div");
    card.className = "day-card" + (isToday ? " today" : "");
    card.dataset.day = dayStr;
    card.innerHTML = `
      <div class="day-name">${dayName}</div>
      <div class="day-date">${day.getDate()} ${MONTHS[day.getMonth()]}</div>
      ${renderMealSlot(dayStr, "breakfast", dayData.breakfast)}
      ${renderMealSlot(dayStr, "lunch",     dayData.lunch)}
      ${renderMealSlot(dayStr, "dinner",    dayData.dinner)}
    `;

    card.querySelectorAll(".meal-slot.empty").forEach(slot => {
      slot.addEventListener("click", e => {
        openModal(dayStr, slot.dataset.type);
        e.stopPropagation();
      });
    });

    card.querySelectorAll(".meal-slot:not(.empty)").forEach(slot => {
      slot.addEventListener("click", () => {
        showMealDetail(dayStr, slot.dataset.type, slot.textContent.trim());
      });
    });

    grid.appendChild(card);
  }
}

function renderMealSlot(dayStr, type, mealName) {
  const icons = { breakfast: "🌅", lunch: "☀️", dinner: "🌙" };
  if (mealName) {
    return `<div class="meal-slot ${type}" data-type="${type}">${icons[type]} ${escapeHtml(mealName)}</div>`;
  }
  return `<div class="meal-slot empty" data-type="${type}">${icons[type]} <span class="add-hint">+ Add</span></div>`;
}

// ── Meal detail modal ─────────────────────────────────────────────────────────
function findMeal(name) {
  for (const [type, meals] of Object.entries(allMeals)) {
    const found = meals.find(m => m.name === name);
    if (found) return { ...found, type };
  }
  return null;
}

function showMealDetail(dayStr, mealType, mealName) {
  const meal = findMeal(mealName);
  document.getElementById("detail-meal-name").textContent = mealName;

  const portionEl = document.getElementById("detail-portion");
  if (meal && meal.portion && Object.keys(meal.portion).length) {
    portionEl.innerHTML = Object.entries(meal.portion).map(([ing, amt]) => `
      <div class="portion-item">
        <span class="portion-ing">${escapeHtml(ing)}</span>
        <span class="portion-amt">${escapeHtml(amt)} per person</span>
      </div>
    `).join("");
  } else {
    portionEl.innerHTML = `<p style="color:#888;font-size:0.85em">No portion data</p>`;
  }

  const tagRow = document.getElementById("detail-tags");
  if (meal && meal.tags && meal.tags.length) {
    tagRow.innerHTML = meal.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join("");
  } else {
    tagRow.innerHTML = "";
  }

  // Render description
  const descEl = document.getElementById("detail-description");
  if (descEl) {
    if (meal && meal.description) {
      descEl.textContent = meal.description;
      descEl.style.display = "block";
    } else {
      descEl.style.display = "none";
    }
  }

  // Render steps
  const stepsSection = document.getElementById("detail-steps-section");
  const stepsDiv = document.getElementById("detail-steps");
  const stepsEmpty = document.getElementById("detail-steps-empty");
  if (stepsSection) {
    if (meal && meal.steps && meal.steps.length) {
      stepsDiv.style.display = "block";
      stepsDiv.innerHTML = `<ol style="margin:0;padding-left:20px;line-height:1.6">${
        meal.steps.map(s => `<li style="margin-bottom:4px">${escapeHtml(s)}</li>`).join("")
      }</ol>`;
      stepsEmpty.style.display = "none";
    } else {
      stepsDiv.style.display = "none";
      stepsEmpty.style.display = "block";
    }
  }

  // Render tools
  const toolsSection = document.getElementById("detail-tools-section");
  const toolsDiv = document.getElementById("detail-tools");
  const toolsEmpty = document.getElementById("detail-tools-empty");
  if (toolsSection) {
    if (meal && meal.tools && meal.tools.length) {
      toolsDiv.style.display = "block";
      toolsDiv.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px">${
        meal.tools.map(t => `<span style="background:#e8f5e9;color:#2d6a4f;padding:4px 10px;border-radius:20px;font-size:0.85rem">${escapeHtml(t)}</span>`).join("")
      }</div>`;
      toolsEmpty.style.display = "none";
    } else {
      toolsDiv.style.display = "none";
      toolsEmpty.style.display = "block";
    }
  }

  // Store current meal context for Ori button
  window._currentRecipeMeal = mealName;
  window._currentRecipeType = mealType;

  document.getElementById("detail-modal").style.display = "flex";
}

async function generateRecipeSteps() {
  const mealName = window._currentRecipeMeal;
  const mealType = window._currentRecipeType;
  if (!mealName) return;

  const loading = document.getElementById("detail-loading");
  const btn = document.getElementById("btn-ori-recipe");
  if (loading) loading.style.display = "block";
  if (btn) btn.disabled = true;

  try {
    const res = await fetch("/api/recipes/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ meal_name: mealName, meal_type: mealType }),
    });
    const data = await res.json();
    if (data.error) { alert("Ori error: " + data.error); return; }

    // Persist description, steps + tools on the meal
    await fetch(`/api/meals/${encodeURIComponent(mealName)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: data.description, steps: data.steps, tools: data.tools }),
    }).catch(() => {}); // Best-effort persist

    // Re-find the meal to get updated data
    const meal = findMeal(mealName);

    // Update description display
    const descEl = document.getElementById("detail-description");
    if (descEl && data.description) {
      descEl.textContent = data.description;
      descEl.style.display = "block";
    }

    // Update steps display
    const stepsDiv = document.getElementById("detail-steps");
    const stepsEmpty = document.getElementById("detail-steps-empty");
    if (stepsDiv && stepsEmpty && data.steps && data.steps.length) {
      stepsDiv.style.display = "block";
      stepsDiv.innerHTML = `<ol style="margin:0;padding-left:20px;line-height:1.6">${
        data.steps.map(s => `<li style="margin-bottom:4px">${escapeHtml(s)}</li>`).join("")
      }</ol>`;
      stepsEmpty.style.display = "none";
    }

    // Update tools display
    const toolsDiv = document.getElementById("detail-tools");
    const toolsEmpty = document.getElementById("detail-tools-empty");
    if (toolsDiv && toolsEmpty && data.tools && data.tools.length) {
      toolsDiv.style.display = "block";
      toolsDiv.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px">${
        data.tools.map(t => `<span style="background:#e8f5e9;color:#2d6a4f;padding:4px 10px;border-radius:20px;font-size:0.85rem">${escapeHtml(t)}</span>`).join("")
      }</div>`;
      toolsEmpty.style.display = "none";
    }

    // Reload allMeals so future detail views have the data
    await loadMeals();
  } catch(err) {
    alert("Failed to generate recipe: " + err.message);
  } finally {
    if (loading) loading.style.display = "none";
    if (btn) btn.disabled = false;
  }
}

function closeDetailModal() {
  document.getElementById("detail-modal").style.display = "none";
}

// ── Meal picker modal ──────────────────────────────────────────────────────────
function openModal(dayStr, mealType) {
  modalState = { day: dayStr, mealType };
  const d = new Date(dayStr + "T12:00:00");
  document.getElementById("modal-day-label").textContent =
    `${d.getDate()} ${MONTHS_L[d.getMonth()]} — ${mealType}`;
  document.getElementById("meal-type-select").value = mealType;
  renderMealPicker(mealType);
  document.getElementById("meal-modal").style.display = "flex";
}

function closeModal() {
  document.getElementById("meal-modal").style.display = "none";
  modalState = {};
}

function renderMealPicker(type) {
  const list  = document.getElementById("meal-picker-list");
  const meals = allMeals[type] || [];
  list.innerHTML = meals.map(m => `
    <div class="meal-pick-item" onclick="selectMeal('${m.id}')">
      <div>
        <div class="meal-name">${escapeHtml(m.name)}</div>
        ${m.tags && m.tags.length ? `<div class="meal-tags">${m.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</div>` : ""}
      </div>
    </div>
  `).join("");
  if (!meals.length) {
    list.innerHTML = `<div style="padding:16px;color:#888">No meals found for ${type}.</div>`;
  }
}

document.getElementById("meal-type-select")?.addEventListener("change", e => {
  modalState.mealType = e.target.value;
  renderMealPicker(e.target.value);
});

function selectMeal(mealId) {
  const meals = allMeals[modalState.mealType] || [];
  const meal  = meals.find(m => m.id === mealId);
  if (!meal) return;
  const { day, mealType } = modalState;
  currentSchedule[day] = currentSchedule[day] || { breakfast: null, lunch: null, dinner: null };
  currentSchedule[day][mealType] = meal.name;
  saveSchedule().then(() => { renderWeek(); closeModal(); });
}

function clearMeal(dayStr, mealType) {
  if (!currentSchedule[dayStr]) return;
  currentSchedule[dayStr][mealType] = null;
  saveSchedule().then(renderWeek);
}

async function saveSchedule() {
  await fetch("/api/schedule", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(currentSchedule),
  });
}

// ── Ori AI suggestions ─────────────────────────────────────────────────────────
async function askOri() {
  const statusEl = document.getElementById("ori-status");
  const btn      = document.querySelector(".btn-ori");
  btn.disabled   = true;
  statusEl.textContent = "🌀 Ori is thinking...";

  try {
    const res  = await fetch("/api/suggest");
    const data  = await res.json();
    if (data.error) { statusEl.textContent = data.error; return; }

    selectedSuggestions = data.suggestions.map(s => ({ ...s, checked: true }));
    const listEl = document.getElementById("ori-suggestions-list");
    listEl.innerHTML = data.suggestions.map((s, i) => `
      <div class="sugg-item" data-idx="${i}">
        <input type="checkbox" id="sugg-${i}" checked onchange="toggleSugg(${i})">
        <div class="sugg-info">
          <div class="sugg-type">${escapeHtml(s.type)}</div>
          <div class="sugg-name">${escapeHtml(s.name)}</div>
          ${s.tags && s.tags.length ? `<div class="sugg-tags">${s.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</div>` : ""}
        </div>
      </div>
    `).join("");

    document.getElementById("ori-panel").style.display = "block";
    statusEl.textContent = "";
  } catch(err) {
    statusEl.textContent = "❌ Error: " + err.message;
  } finally {
    btn.disabled = false;
  }
}

function toggleSugg(idx) {
  const cb = document.getElementById("sugg-" + idx);
  if (selectedSuggestions[idx]) {
    selectedSuggestions[idx].checked = cb.checked;
  }
}

async function applySuggestions() {
  const checked = selectedSuggestions.filter(s => s.checked);
  const days    = getWeekDays(currentWeekOffset);

  if (!checked.length) {
    alert("No suggestions selected.");
    return;
  }

  const dayMap = {};
  checked.forEach(s => {
    const slots = s.type === "breakfast" ? ["breakfast"]
               : s.type === "lunch"     ? ["lunch"]
               : ["dinner"];
    slots.forEach(slot => {
      for (const day of days) {
        const key = isoDate(day);
        if (!currentSchedule[key]) currentSchedule[key] = { breakfast: null, lunch: null, dinner: null };
        if (!currentSchedule[key][slot]) {
          currentSchedule[key][slot] = s.name;
          if (!(key in dayMap)) dayMap[key] = [];
          dayMap[key].push(slot);
          break;
        }
      }
    });
  });

  await saveSchedule();
  renderWeek();
  document.getElementById("ori-panel").style.display = "none";
  selectedSuggestions = [];
}

function closeOriPanel() {
  document.getElementById("ori-panel").style.display = "none";
}

// ── Recipes tab ────────────────────────────────────────────────────────────────
function renderRecipes(typeFilter, tagFilter) {
  const grid = document.getElementById("recipe-grid");
  if (!grid) {
    console.warn("[renderRecipes] #recipe-grid not found in DOM");
    return;
  }

  const typeVal = document.getElementById("recipe-filter-type")?.value || "all";
  const tagVal  = document.getElementById("recipe-filter-tag")?.value  || "all";

  let meals = [];
  for (const [type, list] of Object.entries(allMeals)) {
    for (const m of list) {
      meals.push({ ...m, _type: type });
    }
  }

  if (typeVal !== "all") {
    meals = meals.filter(m => m._type === typeVal);
  }
  if (tagVal !== "all") {
    meals = meals.filter(m => m.tags && m.tags.includes(tagVal));
  }

  const icons = { breakfast: "🌅", lunch: "☀️", dinner: "🌙" };
  grid.innerHTML = meals.map(m => `
    <div class="recipe-card" onclick="showMealDetail('', '${m._type}', '${escapeHtml(m.name)}')">
      <div class="recipe-card-type">${icons[m._type] || "🍽"} ${m._type}</div>
      <div class="recipe-card-name">${escapeHtml(m.name)}</div>
      ${m.tags && m.tags.length ? `<div class="recipe-tags">${m.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</div>` : ""}
    </div>
  `).join("");

  if (!meals.length) {
    grid.innerHTML = `<div style="padding:24px;text-align:center;color:#888">No recipes match your filters.</div>`;
  }
}

function populateRecipeTagFilter() {
  const tagSet = new Set();
  for (const meals of Object.values(allMeals)) {
    for (const m of meals) {
      if (m.tags) m.tags.forEach(t => tagSet.add(t));
    }
  }
  const select = document.getElementById("recipe-filter-tag");
  if (!select) return;
  select.innerHTML = `<option value="all">All Tags</option>` +
    Array.from(tagSet).sort().map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
}

document.getElementById("recipe-filter-type")?.addEventListener("change", () => renderRecipes());
document.getElementById("recipe-filter-tag")?.addEventListener("change", () => renderRecipes());

// ── Shopping list ─────────────────────────────────────────────────────────────
async function loadShoppingList() {
  const res  = await fetch("/api/shopping-list");
  const data  = await res.json();
  const list  = document.getElementById("shopping-list");
  if (!list) return;

  const hh = data.household_size || householdSize;
  const checkedSet = new Set(data.checked || []);

  let warningsHtml = "";
  if (data.meals_without_portions && data.meals_without_portions.length) {
    const names = data.meals_without_portions.map(m => m.name).join(", ");
    warningsHtml = `<div class="warning-banner">⚠️ Missing portions: ${escapeHtml(names)}</div>`;
  }

  let itemsHtml = "";
  for (const item of data.items) {
    const checked    = checkedSet.has(item.name);
    const checkId    = "shop-" + escapeHtml(item.name).replace(/\s+/g, "-");
    const crossed    = checked ? "checked" : "";
    itemsHtml += `
      <div class="shop-item ${crossed}">
        <input type="checkbox" id="${checkId}" ${checked ? "checked" : ""} onclick="toggleShopItem('${escapeHtml(item.name)}')">
        <label for="${checkId}">
          <span class="shop-name">${escapeHtml(item.name)}</span>
          ${item.portion ? `<span class="shop-portion">${escapeHtml(item.portion)} × ${hh}</span>` : ""}
        </label>
      </div>`;
  }

  list.innerHTML = `
    <div class="shop-household">Household: ${hh} people</div>
    ${warningsHtml}
    <div class="shop-items">${itemsHtml}</div>
    <div class="shop-footer">
      <button class="btn btn-secondary" onclick="clearChecked()">Clear checked</button>
    </div>
  `;
}

async function toggleShopItem(name) {
  const idx = shoppingChecked.indexOf(name);
  if (idx >= 0) {
    shoppingChecked.splice(idx, 1);
  } else {
    shoppingChecked.push(name);
  }
  await fetch("/api/shopping-list/checked", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ checked: shoppingChecked }),
  });
}

async function clearChecked() {
  shoppingChecked = [];
  await fetch("/api/shopping-list/checked", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ checked: [] }),
  });
  loadShoppingList();
}

// ── Add new meal ───────────────────────────────────────────────────────────────
async function addNewMeal() {
  const type  = document.getElementById("new-meal-type").value;
  const name  = document.getElementById("new-meal-name").value.trim();
  const tagsRaw = document.getElementById("new-meal-tags").value.trim();
  const tags  = tagsRaw ? tagsRaw.split(",").map(t => t.trim()).filter(Boolean) : [];

  if (!name) { alert("Please enter a meal name."); return; }

  const portion = {};
  document.querySelectorAll(".portion-row").forEach(row => {
    const ing = row.querySelector(".portion-ing-input")?.value.trim();
    const amt = row.querySelector(".portion-amt-input")?.value.trim();
    if (ing && amt) portion[ing] = amt;
  });

  const res = await fetch("/api/meals", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, name, tags, portion }),
  });

  if (res.ok) {
    await loadMeals();
    renderMealPicker(type);
    document.getElementById("new-meal-name").value = "";
    document.getElementById("new-meal-tags").value = "";
    document.querySelectorAll(".portion-row").forEach(r => r.querySelector(".portion-ing-input").value = "");
  }
}

function addPortionRow() {
  const container = document.getElementById("portion-rows");
  const row = document.createElement("div");
  row.className = "portion-row";
  row.innerHTML = `
    <input type="text" class="portion-ing-input" placeholder="Ingredient">
    <input type="text" class="portion-amt-input" placeholder="Amount per person">
  `;
  container.appendChild(row);
}

document.getElementById("meal-type-select-new")?.addEventListener("change", e => {
  document.getElementById("new-meal-type").value = e.target.value;
});

// ── Utils ─────────────────────────────────────────────────────────────────────
function escapeHtml(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ── Modal backdrop / close-on-backdrop ────────────────────────────────────────
document.addEventListener("click", e => {
  if (e.target.classList.contains("modal-backdrop")) {
    e.target.style.display = "none";
  }
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    document.getElementById("meal-modal").style.display     = "none";
    document.getElementById("detail-modal").style.display   = "none";
    document.getElementById("settings-modal").style.display = "none";
    document.getElementById("ori-panel").style.display      = "none";
  }
});
