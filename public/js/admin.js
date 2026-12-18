let adminId = localStorage.getItem("rhs_admin_id");

function adminHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-id": adminId || ""
  };
}

async function adminApi(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...adminHeaders(),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

async function adminLogin() {
  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Invalid admin credentials.");
    }

    adminId = result.admin.id;
    localStorage.setItem("rhs_admin_id", adminId);

    document.getElementById("adminLoginPanel").style.display = "none";
    document.getElementById("adminPanel").style.display = "block";

    loadAdminDashboard();

  } catch (error) {
    alert(error.message);
  }
}

function adminLogout() {
  localStorage.removeItem("rhs_admin_id");
  adminId = "";
  window.location.reload();
}

async function loadAdminDashboard() {
  if (!adminId) return;

  try {
    const stats = await adminApi("/api/admin/stats");

    setText("users", stats.users);
    setText("orders", stats.orders);
    setText("pendingOrders", stats.pending_orders);
    setText("pendingDeposits", stats.pending_deposits);
    setText("openTickets", stats.open_tickets || 0);

    await loadAdminDeposits();
    await loadAdminOrders();
    await loadAdminTickets();

  } catch (error) {
    console.error(error);
  }
}

async function loadAdminDeposits() {
  const container = document.getElementById("deposits");
  if (!container) return;

  try {
    const data = await adminApi("/api/admin/deposits");

    if (!data.deposits.length) {
      container.innerHTML = "<p>No deposits found.</p>";
      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Transaction ID</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            ${data.deposits.map(d => `
              <tr>
                <td>${escapeAdmin(d.customer)}</td>
                <td>${escapeAdmin(d.method)}</td>
                <td>${Number(d.amount).toFixed(2)} BDT</td>
                <td>${escapeAdmin(d.transaction_id)}</td>
                <td>${escapeAdmin(d.status)}</td>

                <td>
                  ${
                    d.status === "pending"
                    ? `
                      <button
                        class="btn"
                        onclick="reviewDeposit('${d.id}','approved')"
                      >
                        Approve
                      </button>

                      <button
                        class="btn"
                        onclick="reviewDeposit('${d.id}','rejected')"
                      >
                        Reject
                      </button>
                    `
                    : "Reviewed"
                  }
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

  } catch (error) {
    container.innerHTML =
      `<div class="alert error">${escapeAdmin(error.message)}</div>`;
  }
}

async function reviewDeposit(id, status) {
  const action =
    status === "approved"
      ? "approve"
      : "reject";

  if (!confirm(`Are you sure you want to ${action} this deposit?`)) {
    return;
  }

  try {
    await adminApi("/api/admin/deposits/review", {
      method: "POST",
      body: JSON.stringify({
        id,
        status
      })
    });

    alert(`Deposit ${status}.`);
    loadAdminDashboard();

  } catch (error) {
    alert(error.message);
  }
}

async function loadAdminOrders() {
  const container = document.getElementById("adminOrders");
  if (!container) return;

  try {
    const data = await adminApi("/api/admin/orders");

    if (!data.orders.length) {
      container.innerHTML = "<p>No orders found.</p>";
      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table>

          <thead>
            <tr>
              <th>Customer</th>
              <th>Service</th>
              <th>Quantity</th>
              <th>Charge</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>

          <tbody>
            ${data.orders.map(o => `
              <tr>
                <td>${escapeAdmin(o.customer)}</td>
                <td>${escapeAdmin(o.service_name)}</td>
                <td>${o.quantity}</td>
                <td>${Number(o.charge).toFixed(2)} BDT</td>
                <td>${escapeAdmin(o.status)}</td>
                <td>${escapeAdmin(o.created_at)}</td>
              </tr>
            `).join("")}
          </tbody>

        </table>
      </div>
    `;

  } catch (error) {
    container.innerHTML =
      `<div class="alert error">${escapeAdmin(error.message)}</div>`;
  }
}

async function loadAdminTickets() {
  const container =
    document.getElementById("adminTickets");

  if (!container) return;

  try {
    const data =
      await adminApi("/api/admin/tickets");

    if (!data.tickets.length) {
      container.innerHTML =
        "<p>No support tickets found.</p>";
      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table>

          <thead>
            <tr>
              <th>Customer</th>
              <th>Email</th>
              <th>Subject</th>
              <th>Message</th>
              <th>Admin Reply</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>

            ${data.tickets.map(t => `
              <tr>

                <td>
                  ${escapeAdmin(t.customer)}
                </td>

                <td>
                  ${escapeAdmin(t.email)}
                </td>

                <td>
                  ${escapeAdmin(t.subject)}
                </td>

                <td>
                  ${escapeAdmin(t.message)}
                </td>

                <td>
                  ${
                    t.admin_reply
                      ? escapeAdmin(t.admin_reply)
                      : "No reply yet"
                  }
                </td>

                <td>
                  ${escapeAdmin(t.status)}
                </td>

                <td>

                  <button
                    class="btn"
                    onclick="replyToTicket('${t.id}')"
                  >
                    ${
                      t.admin_reply
                        ? "Reply Again"
                        : "Reply"
                    }
                  </button>

                </td>

              </tr>
            `).join("")}

          </tbody>

        </table>
      </div>
    `;

  } catch (error) {
    container.innerHTML =
      `<div class="alert error">${escapeAdmin(error.message)}</div>`;
  }
}

async function replyToTicket(id) {
  const reply = prompt(
    "Write your reply to this customer:"
  );

  if (reply === null) {
    return;
  }

  const cleanReply = reply.trim();

  if (!cleanReply) {
    alert("Reply cannot be empty.");
    return;
  }

  try {

    await adminApi(
      "/api/admin/tickets/reply",
      {
        method: "POST",

        body: JSON.stringify({
          id,
          reply: cleanReply
        })
      }
    );

    alert(
      "Reply sent successfully."
    );

    await loadAdminDashboard();

  } catch (error) {
    alert(error.message);
  }
}

function setText(id, value) {
  const element =
    document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
}

function escapeAdmin(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.addEventListener(
  "DOMContentLoaded",
  () => {

    if (adminId) {

      const loginPanel =
        document.getElementById(
          "adminLoginPanel"
        );

      const adminPanel =
        document.getElementById(
          "adminPanel"
        );

      if (loginPanel) {
        loginPanel.style.display =
          "none";
      }

      if (adminPanel) {
        adminPanel.style.display =
          "block";
      }

      loadAdminDashboard();
    }

  }
);
