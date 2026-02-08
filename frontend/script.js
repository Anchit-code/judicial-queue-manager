const API = "http://localhost:3000";

// --- State Management ---
let currentState = {
  shortQueue: [],
  longQueue: [],
  avgShort: 20,
  avgLong: 120,
  currentTime: 0,
  timeCredit: 0
};

async function fetchState() {
  try {
    const res = await fetch(`${API}/state`);
    const data = await res.json();
    currentState = data;
    render();
  } catch (e) {
    console.error("Failed to fetch state:", e);
  }
}

// --- Global Render Router ---
function render() {
  if (document.getElementById("dashboard-stats")) renderDashboard();
  if (document.getElementById("judge-dashboard")) renderJudgeDashboard();
}

// --- Dashboard Logic ---
function renderDashboard() {
  // Stats
  document.getElementById("stat-active").innerText = currentState.shortQueue.length + currentState.longQueue.length;
  document.getElementById("stat-short").innerText = currentState.shortQueue.length;
  document.getElementById("stat-long").innerText = currentState.longQueue.length;
  document.getElementById("stat-time").innerText = currentState.currentTime + "m";

  // Main Queue Table (Combined & Sorted by ETA)
  const allCases = [
    ...currentState.shortQueue.map(c => ({ ...c, qType: 'Short' })),
    ...currentState.longQueue.map(c => ({ ...c, qType: 'Long' }))
  ].sort((a, b) => (a.eta || 9999) - (b.eta || 9999));

  const tbody = document.getElementById("queue-body");
  if (!tbody) return;

  tbody.innerHTML = allCases.map(c => `
    <tr>
      <td><span class="badge ${c.qType === 'Short' ? 'badge-short' : 'badge-long'}">${c.qType}</span></td>
      <td><strong>${c.caseNo}</strong><br><span class="text-secondary">${c.name}</span></td>
      <td>${c.crimeType || 'N/A'}</td>
      <td>
        ${c.eta
      ? `<span class="text-navy font-bold">${c.eta}m</span> from now`
      : `<span class="text-secondary">Pending...</span>`}
      </td>
      <td><span class="badge badge-active">Active</span></td>
    </tr>
  `).join('');
}

// --- Registration Logic ---
async function handleRegister(e) {
  e.preventDefault();
  const formData = new FormData(e.target);
  const data = Object.fromEntries(formData.entries());

  try {
    const res = await fetch(`${API}/add-case`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    if (res.ok) {
      alert("Case Registered Successfully!");
      window.location.href = "index.html";
    }
  } catch (err) {
    alert("Error registering case");
  }
}

// --- Admin/Judge Logic ---
function renderJudgeDashboard() {
  const list = document.getElementById("active-case-list");
  if (!list) return;

  const allCases = [...currentState.shortQueue, ...currentState.longQueue];

  if (allCases.length === 0) {
    list.innerHTML = '<p class="text-center text-secondary">No active cases.</p>';
    return;
  }

  list.innerHTML = allCases.map(c => `
    <div class="card">
      <div class="card-header">
        <div>
           <span class="badge ${c.type === 'short' ? 'badge-short' : 'badge-long'}">${c.type.toUpperCase()}</span>
           <span class="h4" style="margin-left: 10px;">${c.caseNo}</span>
        </div>
        <button onclick="completeCase('${c.id}', '${c.type}')" class="btn btn-primary">Mark Complete</button>
      </div>
      <div class="grid-2">
        <div>
            <p><strong>Defendant:</strong> ${c.name}</p>
            <p><strong>Officer:</strong> ${c.arrestingOfficer || 'N/A'}</p>
        </div>
        <div>
            <p><strong>Crime:</strong> ${c.crimeType || 'General'}</p>
            <p><strong>Est. Duration:</strong> ${c.type === 'short' ? currentState.avgShort.toFixed(0) : currentState.avgLong.toFixed(0)}m</p>
        </div>
      </div>
    </div>
  `).join('');
}

async function completeCase(id, type) {
  const actualTime = prompt("Enter actual duration in minutes:");
  if (!actualTime) return;

  await fetch(`${API}/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, type, actualTime: Number(actualTime) })
  });

  fetchState(); // Refresh immediately
}

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
  fetchState();
  setInterval(fetchState, 5000); // Poll every 5s

  const regForm = document.getElementById("register-form");
  if (regForm) regForm.addEventListener("submit", handleRegister);
});
