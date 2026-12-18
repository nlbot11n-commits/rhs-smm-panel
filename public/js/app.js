const API = "";

function getUserId() {
  return localStorage.getItem("rhs_user_id") || "";
}

function headers() {
  return {
    "Content-Type": "application/json",
    "x-user-id": getUserId()
  };
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: {
      ...headers(),
      ...(options.headers || {})
    }
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

function requireLogin() {
  if (!getUserId()) {
    window.location.href = "/login.html";
    return false;
  }
  return true;
}

async function loadMe() {
  if (!requireLogin()) return;

  try {
    const data = await api("/api/me");

    const name = document.getElementById("userName");
    const email = document.getElementById("userEmail");
    const balance = document.getElementById("balance");

    if (name) name.textContent = data.user.name;
    if (email) email.textContent = data.user.email;
    if (balance) balance.textContent = Number(data.user.balance).toFixed(2) + " BDT";
  } catch (err) {
    localStorage.removeItem("rhs_user_id");
    window.location.href = "/login.html";
  }
}

async function loadServices() {
  const select = document.getElementById("service");
  if (!select) return;

  try {
    const data = await api("/api/services");

    select.innerHTML = '<option value="">Select a service</option>';

    data.services.forEach(service => {
      const option = document.createElement("option");
      option.value = service.id;
      option.textContent =
        `${service.category} — ${service.name} — ${service.price_per_1000} BDT/1000`;
      option.dataset.price = service.price_per_1000;
      option.dataset.min = service.min_qty;
      option.dataset.max = service.max_qty;
      select.appendChild(option);
    });
  } catch (err) {
    alert(err.message);
  }
}

function calculateCharge() {
  const select = document.getElementById("service");
  const quantity = document.getElementById("quantity");
  const charge = document.getElementById("charge");

  if (!select || !quantity || !charge) return;

  const option = select.options[select.selectedIndex];

  if (!option || !option.dataset.price) {
    charge.value = "";
    return;
  }

  const qty = Number(quantity.value);
  const price = Number(option.dataset.price);

  if (!Number.isFinite(qty) || qty <= 0) {
    charge.value = "";
    return;
  }

  charge.value = (qty * price / 1000).toFixed(2) + " BDT";
}

async function submitOrder(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  const service = document.getElementById("service").value;
  const link = document.getElementById("link").value.trim();
  const quantity = Number(document.getElementById("quantity").value);

  try {
    const data = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        service_id: service,
        link,
        quantity
      })
    });

    alert("Order placed successfully!\nOrder ID: " + data.order_id);
    event.target.reset();

    const charge = document.getElementById("charge");
    if (charge) charge.value = "";

    loadMe();
  } catch (err) {
    alert(err.message);
  }
}

async function loadOrders() {
  const container = document.getElementById("orders");
  if (!container) return;

  if (!requireLogin()) return;

  try {
    const data = await api("/api/orders");

    if (!data.orders.length) {
      container.innerHTML = "<p>No orders yet.</p>";
      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Service</th>
              <th>Link</th>
              <th>Qty</th>
              <th>Charge</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${data.orders.map(o => `
              <tr>
                <td>${escapeHtml(o.service_name)}</td>
                <td>${escapeHtml(o.link)}</td>
                <td>${o.quantity}</td>
                <td>${Number(o.charge).toFixed(2)} BDT</td>
                <td>${escapeHtml(o.status)}</td>
                <td>${escapeHtml(o.created_at)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="alert error">${escapeHtml(err.message)}</div>`;
  }
}

async function submitFund(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  const method = document.getElementById("method").value;
  const amount = Number(document.getElementById("amount").value);
  const transaction_id = document.getElementById("txid").value.trim();

  try {
    await api("/api/deposits", {
      method: "POST",
      body: JSON.stringify({
        method,
        amount,
        transaction_id
      })
    });

    alert("Deposit submitted successfully. Please wait for admin approval.");
    event.target.reset();
  } catch (err) {
    alert(err.message);
  }
}

async function submitTicket(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  const subject = document.getElementById("subject").value.trim();
  const message = document.getElementById("message").value.trim();

  try {
    await api("/api/tickets", {
      method: "POST",
      body: JSON.stringify({
        subject,
        message
      })
    });

    alert("Support ticket submitted successfully.");
    event.target.reset();
  } catch (err) {
    alert(err.message);
  }
}

function logout() {
  localStorage.removeItem("rhs_user_id");
  window.location.href = "/login.html";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.addEventListener("DOMContentLoaded", () => {
  loadMe();
  loadServices();
  loadOrders();

  const orderForm = document.getElementById("orderForm");
  if (orderForm) orderForm.addEventListener("submit", submitOrder);

  const fundForm = document.getElementById("fundForm");
  if (fundForm) fundForm.addEventListener("submit", submitFund);

  const ticketForm = document.getElementById("ticketForm");
  if (ticketForm) ticketForm.addEventListener("submit", submitTicket);

  const service = document.getElementById("service");
  const quantity = document.getElementById("quantity");

  if (service) service.addEventListener("change", calculateCharge);
  if (quantity) quantity.addEventListener("input", calculateCharge);
});
