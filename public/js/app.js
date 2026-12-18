const API_BASE = "";

function getUserId() {
  return localStorage.getItem("rhs_user_id") || "";
}

function getUserHeaders() {
  const userId = getUserId();

  return userId
    ? {
        "Content-Type": "application/json",
        "x-user-id": userId
      }
    : {
        "Content-Type": "application/json"
      };
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...getUserHeaders(),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong");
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

/* =========================
   CUSTOMER PROFILE
========================= */

async function loadMe() {
  try {
    const data = await api("/api/me");

    const nameEl = document.getElementById("userName");
    const emailEl = document.getElementById("userEmail");
    const balanceEl = document.getElementById("userBalance");

    if (nameEl) nameEl.textContent = data.user?.name || "";
    if (emailEl) emailEl.textContent = data.user?.email || "";
    if (balanceEl) {
      balanceEl.textContent =
        Number(data.user?.balance || 0).toFixed(2) + " BDT";
    }
  } catch (error) {
    console.error(error);

    if (error.message.toLowerCase().includes("unauthorized")) {
      logout();
    }
  }
}

/* =========================
   SERVICES
========================= */

async function loadServices() {
  const select = document.getElementById("serviceSelect");
  const container = document.getElementById("servicesList");

  try {
    const data = await api("/api/services");
    const services = data.services || [];

    if (select) {
      select.innerHTML = '<option value="">Select a service</option>';

      services.forEach(service => {
        const option = document.createElement("option");

        option.value = service.id;
        option.textContent =
          `${service.name} — ${Number(service.price_per_1000).toFixed(2)} BDT / 1000`;

        option.dataset.price = service.price_per_1000;
        option.dataset.min = service.min_qty;
        option.dataset.max = service.max_qty;

        select.appendChild(option);
      });
    }

    if (container) {
      if (!services.length) {
        container.innerHTML = "<p>No services available.</p>";
        return;
      }

      container.innerHTML = services.map(service => `
        <div class="card">
          <h3>${escapeHtml(service.name)}</h3>
          <p>${escapeHtml(service.description || "")}</p>
          <p><strong>${Number(service.price_per_1000).toFixed(2)} BDT / 1000</strong></p>
          <p>Min: ${service.min_qty} · Max: ${service.max_qty}</p>
        </div>
      `).join("");
    }
  } catch (error) {
    console.error(error);

    if (container) {
      container.innerHTML =
        `<div class="error">${escapeHtml(error.message)}</div>`;
    }
  }
}

/* =========================
   ORDER CALCULATION
========================= */

function calculateCharge() {
  const select = document.getElementById("serviceSelect");
  const quantityInput = document.getElementById("quantity");
  const chargeEl = document.getElementById("charge");

  if (!select || !quantityInput || !chargeEl) return;

  const option = select.options[select.selectedIndex];

  if (!option || !option.dataset.price) {
    chargeEl.textContent = "0.00 BDT";
    return;
  }

  const price = Number(option.dataset.price || 0);
  const quantity = Number(quantityInput.value || 0);

  const charge = (price * quantity) / 1000;

  chargeEl.textContent = charge.toFixed(2) + " BDT";
}

/* =========================
   PLACE ORDER
========================= */

async function submitOrder(event) {
  event.preventDefault();

  const serviceSelect = document.getElementById("serviceSelect");
  const linkInput = document.getElementById("link");
  const quantityInput = document.getElementById("quantity");
  const messageEl = document.getElementById("orderMessage");

  if (!serviceSelect || !linkInput || !quantityInput) return;

  const serviceId = serviceSelect.value;
  const link = linkInput.value.trim();
  const quantity = Number(quantityInput.value);

  if (!serviceId || !link || !quantity) {
    if (messageEl) {
      messageEl.className = "alert error";
      messageEl.textContent = "Please fill all required fields.";
    }
    return;
  }

  try {
    const data = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        service_id: serviceId,
        link,
        quantity
      })
    });

    if (messageEl) {
      messageEl.className = "alert success";
      messageEl.textContent =
        `Order placed successfully. Order ID: ${data.order?.id || data.order_id || ""}`;
    }

    event.target.reset();
    calculateCharge();

    await loadMe();
    await loadOrders();
  } catch (error) {
    if (messageEl) {
      messageEl.className = "alert error";
      messageEl.textContent = error.message;
    }
  }
}

/* =========================
   ORDERS
========================= */

async function loadOrders() {
  const container = document.getElementById("ordersList");
  const tableBody = document.getElementById("ordersTableBody");

  if (!container && !tableBody) return;

  try {
    const data = await api("/api/orders");
    const orders = data.orders || [];

    if (!orders.length) {
      const empty = "<p>No orders found.</p>";

      if (container) container.innerHTML = empty;
      if (tableBody) tableBody.innerHTML =
        '<tr><td colspan="7">No orders found.</td></tr>';

      return;
    }

    if (container) {
      container.innerHTML = orders.map(order => `
        <div class="card">
          <h3>Order #${escapeHtml(order.id)}</h3>
          <p>Service: ${escapeHtml(order.service_name || order.service_id)}</p>
          <p>Quantity: ${order.quantity}</p>
          <p>Charge: ${Number(order.charge || 0).toFixed(2)} BDT</p>
          <p>Status: <strong>${escapeHtml(order.status)}</strong></p>
          <p>${escapeHtml(order.created_at || "")}</p>
        </div>
      `).join("");
    }

    if (tableBody) {
      tableBody.innerHTML = orders.map(order => `
        <tr>
          <td>${escapeHtml(order.id)}</td>
          <td>${escapeHtml(order.service_name || order.service_id)}</td>
          <td>${escapeHtml(order.link || "")}</td>
          <td>${order.quantity}</td>
          <td>${Number(order.charge || 0).toFixed(2)} BDT</td>
          <td>${escapeHtml(order.status)}</td>
          <td>${escapeHtml(order.created_at || "")}</td>
        </tr>
      `).join("");
    }
  } catch (error) {
    console.error(error);

    const message = `<div class="error">${escapeHtml(error.message)}</div>`;

    if (container) container.innerHTML = message;
    if (tableBody) tableBody.innerHTML =
      `<tr><td colspan="7">${escapeHtml(error.message)}</td></tr>`;
  }
}

/* =========================
   ADD FUNDS
========================= */

async function submitFund(event) {
  event.preventDefault();

  const methodEl = document.getElementById("fundMethod");
  const amountEl = document.getElementById("fundAmount");
  const transactionEl = document.getElementById("transactionId");
  const messageEl = document.getElementById("fundMessage");

  if (!methodEl || !amountEl || !transactionEl) return;

  const method = methodEl.value;
  const amount = Number(amountEl.value);
  const transaction_id = transactionEl.value.trim();

  if (!method || !amount || !transaction_id) {
    if (messageEl) {
      messageEl.className = "alert error";
      messageEl.textContent = "Please fill all required fields.";
    }
    return;
  }

  try {
    await api("/api/deposits", {
      method: "POST",
      body: JSON.stringify({
        method,
        amount,
        transaction_id
      })
    });

    if (messageEl) {
      messageEl.className = "alert success";
      messageEl.textContent =
        "Deposit submitted successfully. Please wait for admin approval.";
    }

    event.target.reset();
  } catch (error) {
    if (messageEl) {
      messageEl.className = "alert error";
      messageEl.textContent = error.message;
    }
  }
}

/* =========================
   SUPPORT TICKET
========================= */

async function submitTicket(event) {
  event.preventDefault();

  const subjectEl = document.getElementById("subject");
  const messageEl = document.getElementById("message");
  const resultEl = document.getElementById("ticketMessage");

  if (!subjectEl || !messageEl) return;

  const subject = subjectEl.value.trim();
  const message = messageEl.value.trim();

  if (!subject || !message) {
    if (resultEl) {
      resultEl.className = "alert error";
      resultEl.textContent = "Please enter subject and message.";
    }
    return;
  }

  try {
    await api("/api/tickets", {
      method: "POST",
      body: JSON.stringify({
        subject,
        message
      })
    });

    if (resultEl) {
      resultEl.className = "alert success";
      resultEl.textContent =
        "Support ticket submitted successfully.";
    }

    event.target.reset();

    await loadTickets();
  } catch (error) {
    if (resultEl) {
      resultEl.className = "alert error";
      resultEl.textContent = error.message;
    }
  }
}

/* =========================
   CUSTOMER TICKET HISTORY
========================= */

async function loadTickets() {
  const container = document.getElementById("ticketsList");
  const tableBody = document.getElementById("ticketsTableBody");

  if (!container && !tableBody) return;

  try {
    const data = await api("/api/tickets");
    const tickets = data.tickets || [];

    if (!tickets.length) {
      const empty = "<p>No support tickets yet.</p>";

      if (container) container.innerHTML = empty;

      if (tableBody) {
        tableBody.innerHTML =
          '<tr><td colspan="6">No support tickets yet.</td></tr>';
      }

      return;
    }

    if (container) {
      container.innerHTML = tickets.map(ticket => `
        <div class="card">
          <h3>${escapeHtml(ticket.subject)}</h3>

          <p>
            <strong>Your message:</strong><br>
            ${escapeHtml(ticket.message)}
          </p>

          ${
            ticket.admin_reply
              ? `
                <div class="alert success">
                  <strong>Admin Reply:</strong><br>
                  ${escapeHtml(ticket.admin_reply)}
                </div>
              `
              : `
                <div class="alert">
                  Waiting for admin reply.
                </div>
              `
          }

          <p>
            <strong>Status:</strong>
            ${escapeHtml(ticket.status)}
          </p>

          <small>${escapeHtml(ticket.created_at || "")}</small>
        </div>
      `).join("");
    }

    if (tableBody) {
      tableBody.innerHTML = tickets.map(ticket => `
        <tr>
          <td>${escapeHtml(ticket.id)}</td>
          <td>${escapeHtml(ticket.subject)}</td>
          <td>${escapeHtml(ticket.message)}</td>
          <td>
            ${
              ticket.admin_reply
                ? escapeHtml(ticket.admin_reply)
                : "Waiting for admin reply"
            }
          </td>
          <td>${escapeHtml(ticket.status)}</td>
          <td>${escapeHtml(ticket.created_at || "")}</td>
        </tr>
      `).join("");
    }
  } catch (error) {
    console.error(error);

    const message =
      `<div class="error">${escapeHtml(error.message)}</div>`;

    if (container) container.innerHTML = message;

    if (tableBody) {
      tableBody.innerHTML =
        `<tr><td colspan="6">${escapeHtml(error.message)}</td></tr>`;
    }
  }
}

/* =========================
   LOGOUT
========================= */

function logout() {
  localStorage.removeItem("rhs_user_id");
  window.location.href = "/login.html";
}

/* =========================
   HTML ESCAPE
========================= */

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* =========================
   PAGE INITIALIZATION
========================= */

document.addEventListener("DOMContentLoaded", () => {
  const protectedPages = [
    "dashboard.html",
    "services.html",
    "orders.html",
    "funds.html",
    "profile.html",
    "support.html"
  ];

  const currentPage =
    window.location.pathname.split("/").pop() || "index.html";

  if (protectedPages.includes(currentPage)) {
    if (!requireLogin()) return;
  }

  loadMe();
  loadServices();
  loadOrders();
  loadTickets();

  const orderForm = document.getElementById("orderForm");
  if (orderForm) {
    orderForm.addEventListener("submit", submitOrder);
  }

  const fundForm = document.getElementById("fundForm");
  if (fundForm) {
    fundForm.addEventListener("submit", submitFund);
  }

  const ticketForm = document.getElementById("ticketForm");
  if (ticketForm) {
    ticketForm.addEventListener("submit", submitTicket);
  }

  const serviceSelect = document.getElementById("serviceSelect");
  const quantityInput = document.getElementById("quantity");

  if (serviceSelect) {
    serviceSelect.addEventListener("change", calculateCharge);
  }

  if (quantityInput) {
    quantityInput.addEventListener("input", calculateCharge);
  }

  const logoutButtons = document.querySelectorAll(
    '[data-action="logout"], #logoutBtn'
  );

  logoutButtons.forEach(button => {
    button.addEventListener("click", logout);
  });

  calculateCharge();
});
