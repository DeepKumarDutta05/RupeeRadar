const API_BASE_URL = "http://127.0.0.1:8000";
const CATEGORIES = [
  "Food",
  "Transport",
  "Housing",
  "Utilities",
  "Shopping",
  "Health",
  "Entertainment",
  "Education",
  "Other",
];

let expenses = []; // filled only from the API

const $ = (id) => document.getElementById(id);
const form = $("expenseForm");
const money = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n,
  );
const sum = (list) => list.reduce((total, e) => total + Number(e.amount), 0);
const dateOf = (e) => String(e.expense_date || "").slice(0, 10);

// Escape API text before putting it into HTML (prevents script injection)
const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ---------- API ---------- */
async function request(path, options) {
  let response;
  try {
    response = await fetch(API_BASE_URL + path, options);
  } catch {
    throw new Error(
      "Cannot reach the API. Check that FastAPI is running and CORS allows this page.",
    );
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    // FastAPI sends "detail" as text, or as a list for validation errors
    const detail = Array.isArray(body?.detail)
      ? body.detail.map((d) => `${d.loc?.at(-1)}: ${d.msg}`).join(", ")
      : body?.detail;
    throw new Error(detail || `Request failed (status ${response.status}).`);
  }
  return body;
}

async function loadExpenses() {
  $("status").textContent = "";
  $("refreshBtn").disabled = true;
  $("refreshBtn").textContent = "Loading…";
  try {
    const body = await request("/expenses");
    // Accept [...], {data: [...]} or {expenses: [...]}
    const list =
      body === null
        ? []
        : Array.isArray(body)
          ? body
          : (body.data ?? body.expenses);
    if (!Array.isArray(list))
      throw new Error("GET /expenses did not return a list.");
    // Use "id" even if the database column is called "expense_id"
    expenses = list.map((e) => ({ ...e, id: e.id ?? e.expense_id }));
    renderDashboard();
    renderTable();
  } catch (error) {
    $("status").textContent = `${error.message} Press Refresh to try again.`;
  } finally {
    $("refreshBtn").disabled = false;
    $("refreshBtn").textContent = "↻ Refresh";
  }
}

/* ---------- Dashboard ---------- */
// Add up amounts for each group, e.g. by category or month
function totalsBy(getKey) {
  const totals = {};
  for (const e of expenses) {
    const key = getKey(e);
    totals[key] = (totals[key] || 0) + Number(e.amount);
  }
  return Object.entries(totals);
}

function drawBars(id, entries) {
  const max = Math.max(...entries.map(([, v]) => v), 1);
  $(id).innerHTML =
    entries
      .map(
        ([label, value]) =>
          `<div class="bar"><span>${esc(label)}</span><div><i style="width:${(value / max) * 100}%"></i></div><span>${money(value)}</span></div>`,
      )
      .join("") || '<p class="muted">No expenses yet.</p>';
}

function renderDashboard() {
  const total = sum(expenses);
  $("total").textContent = money(total);
  $("count").textContent = expenses.length;
  $("average").textContent = money(
    expenses.length ? total / expenses.length : 0,
  );

  drawBars(
    "categories",
    totalsBy((e) => e.category).sort((a, b) => b[1] - a[1]),
  );

  // Latest six months that contain expenses
  const months = totalsBy((e) => dateOf(e).slice(0, 7))
    .sort()
    .slice(-6);
  drawBars(
    "monthly",
    months.map(([month, value]) => [
      new Date(`${month}-01T00:00`).toLocaleDateString("en", {
        month: "short",
        year: "2-digit",
      }),
      value,
    ]),
  );

  const recent = [...expenses]
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))
    .slice(0, 5);
  $("recent").innerHTML =
    recent
      .map(
        (e) =>
          `<li><span>${esc(e.title)} <small class="muted">${esc(e.category)}, ${dateOf(e)}</small></span><span class="amount">${money(e.amount)}</span></li>`,
      )
      .join("") ||
    '<li class="muted">No transactions yet. Add your first expense.</li>';

  fillCategories();
}

// Runs at startup too, so the dropdowns work even when the API is offline
function fillCategories() {
  // Include any category already in the database in both dropdowns
  const all = [...new Set([...CATEGORIES, ...expenses.map((e) => e.category)])];
  for (const select of [$("filterCategory"), form.category]) {
    const chosen = select.value;
    select.length = 1; // keep the placeholder option
    all.forEach((c) => select.add(new Option(c, c)));
    select.value = chosen;
  }
}

/* ---------- Table ---------- */
function renderTable() {
  const text = $("search").value.trim().toLowerCase();
  const category = $("filterCategory").value;
  const from = $("from").value;
  const to = $("to").value;
  const [field, direction] = $("sort").value.split("-");

  const list = expenses
    .filter(
      (e) =>
        `${e.title} ${e.description ?? ""}`.toLowerCase().includes(text) &&
        (!category || e.category === category) &&
        (!from || dateOf(e) >= from) &&
        (!to || dateOf(e) <= to),
    )
    .sort((a, b) => {
      const diff =
        field === "amount"
          ? a.amount - b.amount
          : dateOf(a).localeCompare(dateOf(b));
      return direction === "asc" ? diff : -diff;
    });

  $("rows").innerHTML = list
    .map(
      (e) => `<tr>
    <td>${esc(e.id)}</td><td>${esc(e.title)}</td><td class="amount">${money(e.amount)}</td>
    <td>${esc(e.category)}</td><td>${dateOf(e)}</td><td>${esc(e.description)}</td>
    <td>${["view", "edit", "delete"]
      .map(
        (a) =>
          `<button class="btn ghost small ${a === "delete" ? "danger" : ""}" data-action="${a}" data-id="${esc(e.id)}">${a[0].toUpperCase() + a.slice(1)}</button>`,
      )
      .join("")}</td>
  </tr>`,
    )
    .join("");

  $("empty").textContent = list.length
    ? ""
    : expenses.length
      ? "No expenses match these filters."
      : "No expenses yet. Add your first expense.";
}

$("rows").addEventListener("click", (event) => {
  const { action, id } = event.target.dataset;
  if (!action) return;
  // Edit and delete need backend endpoints that do not exist yet
  if (action === "edit")
    return toast("Editing needs PUT /expenses/{id} in FastAPI.", true);
  if (action === "delete")
    return toast("Deleting needs DELETE /expenses/{id} in FastAPI.", true);

  const expense = expenses.find((e) => String(e.id) === id);
  $("detailsList").innerHTML = [
    ["ID", expense.id],
    ["Title", expense.title],
    ["Amount", money(expense.amount)],
    ["Category", expense.category],
    ["Date", dateOf(expense)],
    ["Description", expense.description || "None"],
  ]
    .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`)
    .join("");
  $("details").showModal();
});

/* ---------- Add expense ---------- */
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.title = data.title.trim();
  data.description = data.description.trim();
  data.amount = Number(data.amount);

  const problem = !data.title
    ? "Enter a title."
    : !(data.amount > 0)
      ? "Enter an amount greater than 0."
      : !data.category
        ? "Choose a category."
        : !data.expense_date
          ? "Choose an expense date."
          : "";
  $("formError").textContent = problem;
  if (problem) return;

  $("saveBtn").disabled = true;
  $("saveBtn").textContent = "Adding…";
  try {
    await request("/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    form.reset();
    toast("Expense added.");
    await loadExpenses();
  } catch (error) {
    $("formError").textContent = error.message;
  } finally {
    $("saveBtn").disabled = false;
    $("saveBtn").textContent = "Add expense";
  }
});

/* ---------- Navigation and controls ---------- */
function toast(message, isError = false) {
  $("toast").textContent = message;
  $("toast").className = isError ? "show bad" : "show";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("toast").className = ""), 3500);
}

function showView() {
  const name = ["add", "expenses"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "dashboard";
  document
    .querySelectorAll(".view")
    .forEach((v) => v.classList.toggle("active", v.id === name));
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === `#${name}`));
  $("pageTitle").textContent = {
    dashboard: "Dashboard",
    add: "Add expense",
    expenses: "Expenses",
  }[name];
  window.scrollTo(0, 0);
}

["search", "filterCategory", "from", "to", "sort"].forEach((id) =>
  $(id).addEventListener("input", renderTable),
);
$("clearBtn").addEventListener("click", () => {
  ["search", "filterCategory", "from", "to"].forEach(
    (id) => ($(id).value = ""),
  );
  renderTable();
});
$("refreshBtn").addEventListener("click", loadExpenses);
window.addEventListener("hashchange", showView);

fillCategories();
showView();
loadExpenses();
