/*
 * =========================================
 * RHS SMM — ADMIN PANEL JAVASCRIPT
 * =========================================
 */

function adminHeaders() {
  const adminId = localStorage.getItem("rhs_admin_id") || "";

  return {
    "Content-Type": "application/json",
    "x-admin-id": adminId
  };
}

/*
 * =========================================
 * API HELPER
 * =========================================
 */

async function adminApi(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...adminHeaders(),
      ...(options.headers || {})
    }
  });

  let data = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data.error ||
      data.message ||
      `Request failed (${response.status})`
    );
  }

  return data;
}

/*
 * =========================================
 * HTML ESCAPE
 * =========================================
 */

function escapeAdmin(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/*
 * =========================================
 * ADMIN LOGIN
 * =========================================
 */

async function adminLogin(event) {
  if (event) {
    event.preventDefault();
  }

  const emailInput = document.getElementById("adminEmail");
  const passwordInput = document.getElementById("adminPassword");
  const message = document.getElementById("adminLoginMessage");

  const email = emailInput
    ? emailInput.value.trim()
    : "";

  const password = passwordInput
    ? passwordInput.value
    : "";

  if (!email || !password) {
    if (message) {
      message.textContent = "Please enter email and password.";
    }
    return;
  }

  if (message) {
    message.textContent = "Logging in...";
  }

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      })
    });

    let data = {};

    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      throw new Error(
        data.error ||
        data.message ||
        "Admin login failed."
      );
    }

    /*
     * Some Worker versions may return:
     *
     * admin_id
     * id
     * admin.id
     * user.id
     *
     * Accept all of them.
     */

    const returnedAdminId =
      data.admin_id ||
      data.id ||
      (data.admin && data.admin.id) ||
      (data.user && data.user.id);

    if (!returnedAdminId) {
      throw new Error(
        "Admin login succeeded but no admin ID was returned."
      );
    }

    localStorage.setItem(
      "rhs_admin_id",
      String(returnedAdminId)
    );

    if (message) {
      message.textContent = "Login successful. Loading...";
    }

    window.location.href = "/admin.html";

  } catch (error) {
    console.error("Admin login error:", error);

    if (message) {
      message.textContent =
        error.message ||
        "Admin login failed.";
    }
  }
}

/*
 * =========================================
 * ADMIN LOGOUT
 * =========================================
 */

function adminLogout() {
  localStorage.removeItem("rhs_admin_id");
  window.location.href = "/admin.html";
}

/*
 * =========================================
 * CHECK ADMIN LOGIN
 * =========================================
 */

async function checkAdmin() {
  const adminId =
    localStorage.getItem("rhs_admin_id");

  if (!adminId) {
    showAdminLogin();
    return false;
  }

  try {
    await adminApi("/api/admin/stats");

    showAdminPanel();

    return true;

  } catch (error) {
    console.error("Admin check failed:", error);

    localStorage.removeItem("rhs_admin_id");

    showAdminLogin();

    return false;
  }
}

/*
 * =========================================
 * SHOW LOGIN
 * =========================================
 */

function showAdminLogin() {
  const loginPanel =
    document.getElementById("adminLoginPanel");

  const adminPanel =
    document.getElementById("adminPanel");

  if (loginPanel) {
    loginPanel.style.display = "";
  }

  if (adminPanel) {
    adminPanel.style.display = "none";
  }
}

/*
 * =========================================
 * SHOW ADMIN PANEL
 * =========================================
 */

function showAdminPanel() {
  const loginPanel =
    document.getElementById("adminLoginPanel");

  const adminPanel =
    document.getElementById("adminPanel");

  if (loginPanel) {
    loginPanel.style.display = "none";
  }

  if (adminPanel) {
    adminPanel.style.display = "";
  }
}

/*
 * =========================================
 * LOAD ADMIN STATS
 * =========================================
 */

async function loadStats() {
  try {
    const data =
      await adminApi("/api/admin/stats");

    const users =
      document.getElementById("users");

    const orders =
      document.getElementById("orders");

    const pendingOrders =
      document.getElementById("pendingOrders");

    const pendingDeposits =
      document.getElementById("pendingDeposits");

    const openTickets =
      document.getElementById("openTickets");

    if (users) {
      users.textContent =
        data.users ??
        data.totalUsers ??
        0;
    }

    if (orders) {
      orders.textContent =
        data.orders ??
        data.totalOrders ??
        0;
    }

    if (pendingOrders) {
      pendingOrders.textContent =
        data.pendingOrders ??
        0;
    }

    if (pendingDeposits) {
      pendingDeposits.textContent =
        data.pendingDeposits ??
        0;
    }

    if (openTickets) {
      openTickets.textContent =
        data.openTickets ??
        0;
    }

  } catch (error) {
    console.error(
      "Could not load admin stats:",
      error
    );
  }
}

/*
 * =========================================
 * LOAD ORDERS
 * =========================================
 */

async function loadAdminOrders() {
  const container =
    document.getElementById("adminOrders");

  if (!container) {
    return;
  }

  container.innerHTML =
    "<p>Loading orders...</p>";

  try {
    const data =
      await adminApi("/api/admin/orders");

    const orders =
      Array.isArray(data)
        ? data
        : (
            data.orders ||
            data.data ||
            []
          );

    if (!orders.length) {
      container.innerHTML =
        "<p>No orders found.</p>";
      return;
    }

    container.innerHTML =
      orders.map(order => {

        const id =
          order.id || "";

        const customer =
          order.customer ||
          order.name ||
          "Unknown";

        const email =
          order.email || "";

        const service =
          order.service_name ||
          order.service ||
          "Service";

        const link =
          order.link || "";

        const quantity =
          order.quantity ?? 0;

        const charge =
          Number(order.charge || 0);

        const status =
          order.status ||
          "pending";

        const created =
          order.created_at ||
          "";

        return `
          <div class="card" style="margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
              <div>
                <strong>${escapeAdmin(service)}</strong>
                <div style="font-size:13px;opacity:.7;margin-top:4px;">
                  Order ID: ${escapeAdmin(id)}
                </div>
              </div>

              <span>
                ${escapeAdmin(status)}
              </span>
            </div>

            <hr>

            <p>
              <strong>Customer:</strong>
              ${escapeAdmin(customer)}
            </p>

            <p>
              <strong>Email:</strong>
              ${escapeAdmin(email)}
            </p>

            <p>
              <strong>Link:</strong>
              ${escapeAdmin(link)}
            </p>

            <p>
              <strong>Quantity:</strong>
              ${escapeAdmin(quantity)}
            </p>

            <p>
              <strong>Charge:</strong>
              ৳${charge.toFixed(2)}
            </p>

            <p>
              <strong>Date:</strong>
              ${escapeAdmin(created)}
            </p>

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">

              <select
                id="orderStatus-${escapeAdmin(id)}"
              >
                <option value="pending" ${status === "pending" ? "selected" : ""}>
                  Pending
                </option>

                <option value="processing" ${status === "processing" ? "selected" : ""}>
                  Processing
                </option>

                <option value="completed" ${status === "completed" ? "selected" : ""}>
                  Completed
                </option>

                <option value="cancelled" ${status === "cancelled" ? "selected" : ""}>
                  Cancelled
                </option>
              </select>

              <button
                class="btn"
                type="button"
                onclick="updateOrderStatus('${escapeAdmin(id)}')"
              >
                Update Status
              </button>

            </div>
          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Could not load admin orders:",
      error
    );

    container.innerHTML =
      `<p>${escapeAdmin(error.message)}</p>`;
  }
}

/*
 * =========================================
 * UPDATE ORDER STATUS
 * =========================================
 */

async function updateOrderStatus(orderId) {
  const select =
    document.getElementById(
      `orderStatus-${orderId}`
    );

  if (!select) {
    return;
  }

  const status =
    select.value;

  try {
    await adminApi(
      "/api/admin/orders/update",
      {
        method: "POST",
        body: JSON.stringify({
          id: orderId,
          status
        })
      }
    );

    alert("Order status updated.");

    await loadAdminOrders();
    await loadStats();

  } catch (error) {
    alert(
      error.message ||
      "Could not update order."
    );
  }
}

/*
 * =========================================
 * LOAD DEPOSITS
 * =========================================
 */

async function loadDeposits() {
  const container =
    document.getElementById("deposits");

  if (!container) {
    return;
  }

  container.innerHTML =
    "<p>Loading deposits...</p>";

  try {
    const data =
      await adminApi("/api/admin/deposits");

    const deposits =
      Array.isArray(data)
        ? data
        : (
            data.deposits ||
            data.data ||
            []
          );

    if (!deposits.length) {
      container.innerHTML =
        "<p>No deposits found.</p>";
      return;
    }

    container.innerHTML =
      deposits.map(deposit => {

        const id =
          deposit.id || "";

        const customer =
          deposit.customer ||
          deposit.name ||
          "Unknown";

        const email =
          deposit.email || "";

        const method =
          deposit.method || "";

        const amount =
          Number(deposit.amount || 0);

        const txid =
          deposit.transaction_id ||
          deposit.txid ||
          "";

        const status =
          deposit.status ||
          "pending";

        const created =
          deposit.created_at ||
          "";

        return `
          <div class="card" style="margin-bottom:14px;">

            <strong>
              ${escapeAdmin(method)}
            </strong>

            <p>
              <strong>Customer:</strong>
              ${escapeAdmin(customer)}
            </p>

            <p>
              <strong>Email:</strong>
              ${escapeAdmin(email)}
            </p>

            <p>
              <strong>Amount:</strong>
              ৳${amount.toFixed(2)}
            </p>

            <p>
              <strong>Transaction ID:</strong>
              ${escapeAdmin(txid)}
            </p>

            <p>
              <strong>Status:</strong>
              ${escapeAdmin(status)}
            </p>

            <p>
              <strong>Date:</strong>
              ${escapeAdmin(created)}
            </p>

            ${
              status === "pending"
                ? `
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button
                      class="btn"
                      type="button"
                      onclick="reviewDeposit('${escapeAdmin(id)}','approved')"
                    >
                      Approve
                    </button>

                    <button
                      class="btn"
                      type="button"
                      onclick="reviewDeposit('${escapeAdmin(id)}','rejected')"
                    >
                      Reject
                    </button>
                  </div>
                `
                : ""
            }

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Could not load deposits:",
      error
    );

    container.innerHTML =
      `<p>${escapeAdmin(error.message)}</p>`;
  }
}

/*
 * =========================================
 * REVIEW DEPOSIT
 * =========================================
 */

async function reviewDeposit(
  depositId,
  status
) {
  try {
    await adminApi(
      "/api/admin/deposits/review",
      {
        method: "POST",
        body: JSON.stringify({
          id: depositId,
          status
        })
      }
    );

    alert(
      status === "approved"
        ? "Deposit approved."
        : "Deposit rejected."
    );

    await loadDeposits();
    await loadStats();

  } catch (error) {
    alert(
      error.message ||
      "Could not review deposit."
    );
  }
}

/*
 * =========================================
 * LOAD SUPPORT TICKETS
 * =========================================
 */

async function loadTickets() {
  const container =
    document.getElementById("adminTickets");

  if (!container) {
    return;
  }

  container.innerHTML =
    "<p>Loading tickets...</p>";

  try {
    const data =
      await adminApi("/api/admin/tickets");

    const tickets =
      Array.isArray(data)
        ? data
        : (
            data.tickets ||
            data.data ||
            []
          );

    if (!tickets.length) {
      container.innerHTML =
        "<p>No support tickets found.</p>";
      return;
    }

    container.innerHTML =
      tickets.map(ticket => {

        const id =
          ticket.id || "";

        const customer =
          ticket.customer ||
          ticket.name ||
          "Unknown";

        const email =
          ticket.email || "";

        const subject =
          ticket.subject || "";

        const message =
          ticket.message || "";

        const reply =
          ticket.admin_reply || "";

        const status =
          ticket.status || "open";

        return `
          <div class="card" style="margin-bottom:14px;">

            <strong>
              ${escapeAdmin(subject)}
            </strong>

            <p>
              <strong>Customer:</strong>
              ${escapeAdmin(customer)}
            </p>

            <p>
              <strong>Email:</strong>
              ${escapeAdmin(email)}
            </p>

            <p>
              <strong>Message:</strong><br>
              ${escapeAdmin(message)}
            </p>

            ${
              reply
                ? `
                  <p>
                    <strong>Admin Reply:</strong><br>
                    ${escapeAdmin(reply)}
                  </p>
                `
                : ""
            }

            <p>
              <strong>Status:</strong>
              ${escapeAdmin(status)}
            </p>

            <textarea
              id="reply-${escapeAdmin(id)}"
              placeholder="Write admin reply..."
              rows="4"
              style="width:100%;margin-top:10px;"
            ></textarea>

            <button
              class="btn"
              type="button"
              onclick="replyToTicket('${escapeAdmin(id)}')"
              style="margin-top:8px;"
            >
              Send Reply
            </button>

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Could not load tickets:",
      error
    );

    container.innerHTML =
      `<p>${escapeAdmin(error.message)}</p>`;
  }
}

/*
 * =========================================
 * REPLY TO TICKET
 * =========================================
 */

async function replyToTicket(ticketId) {
  const textarea =
    document.getElementById(
      `reply-${ticketId}`
    );

  if (!textarea) {
    return;
  }

  const reply =
    textarea.value.trim();

  if (!reply) {
    alert("Please write a reply.");
    return;
  }

  try {
    await adminApi(
      "/api/admin/tickets/reply",
      {
        method: "POST",
        body: JSON.stringify({
          id: ticketId,
          reply
        })
      }
    );

    alert("Reply sent.");

    await loadTickets();
    await loadStats();

  } catch (error) {
    alert(
      error.message ||
      "Could not send reply."
    );
  }
}

/*
 * =========================================
 * LOAD PAYMENT SETTINGS
 * =========================================
 */

async function loadPaymentSettings() {
  try {
    const data =
      await adminApi(
        "/api/admin/payment-settings"
      );

    const settings =
      data.settings || data;

    const map = {
      bkash_number: "bkashNumber",
      nagad_number: "nagadNumber",
      bangla_qr: "banglaQr",
      bank_name: "bankName",
      bank_account_name: "bankAccountName",
      bank_account_number: "bankAccountNumber",
      bank_branch: "bankBranch",
      bank_routing_number: "bankRoutingNumber"
    };

    Object.keys(map).forEach(key => {

      const element =
        document.getElementById(
          map[key]
        );

      if (element) {
        element.value =
          settings[key] || "";
      }

    });

  } catch (error) {
    console.error(
      "Could not load payment settings:",
      error
    );
  }
}

/*
 * =========================================
 * SAVE PAYMENT SETTINGS
 * =========================================
 */

async function savePaymentSettings(event) {
  if (event) {
    event.preventDefault();
  }

  const getValue = id => {
    const element =
      document.getElementById(id);

    return element
      ? element.value.trim()
      : "";
  };

  const payload = {
    bkash_number:
      getValue("bkashNumber"),

    nagad_number:
      getValue("nagadNumber"),

    bangla_qr:
      getValue("banglaQr"),

    bank_name:
      getValue("bankName"),

    bank_account_name:
      getValue("bankAccountName"),

    bank_account_number:
      getValue("bankAccountNumber"),

    bank_branch:
      getValue("bankBranch"),

    bank_routing_number:
      getValue("bankRoutingNumber")
  };

  const message =
    document.getElementById(
      "paymentSettingsMessage"
    );

  if (message) {
    message.textContent =
      "Saving...";
  }

  try {
    await adminApi(
      "/api/admin/payment-settings",
      {
        method: "POST",
        body: JSON.stringify(payload)
      }
    );

    if (message) {
      message.textContent =
        "Payment settings saved successfully.";
    }

  } catch (error) {
    if (message) {
      message.textContent =
        error.message ||
        "Could not save settings.";
    }
  }
}

/*
 * =========================================
 * SERVICE MANAGER
 * =========================================
 *
 * UI is kept ready.
 * Backend CRUD will be connected separately.
 */

function initializeServiceManager() {
  const form =
    document.getElementById("serviceForm");

  if (!form) {
    return;
  }

  form.addEventListener(
    "submit",
    function(event) {
      event.preventDefault();

      alert(
        "Service management backend will be connected next."
      );
    }
  );
}

/*
 * =========================================
 * PAGE INITIALIZATION
 * =========================================
 */

document.addEventListener(
  "DOMContentLoaded",
  async function() {

    /*
     * Login form support
     * Works even if admin.html uses
     * a normal button with onclick.
     */

    const loginForm =
      document.getElementById(
        "adminLoginForm"
      );

    if (loginForm) {
      loginForm.addEventListener(
        "submit",
        adminLogin
      );
    }

    /*
     * Payment form
     */

    const paymentForm =
      document.getElementById(
        "paymentSettingsForm"
      );

    if (paymentForm) {
      paymentForm.addEventListener(
        "submit",
        savePaymentSettings
      );
    }

    /*
     * Service manager
     */

    initializeServiceManager();

    /*
     * Check admin authentication
     */

    const loggedIn =
      await checkAdmin();

    if (!loggedIn) {
      return;
    }

    /*
     * Load admin dashboard data
     */

    await loadStats();
    await loadAdminOrders();
    await loadDeposits();
    await loadTickets();
    await loadPaymentSettings();

  }
);
