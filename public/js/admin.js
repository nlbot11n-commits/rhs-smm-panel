const adminId = localStorage.getItem("rhs_admin_id");

/*
 * =========================
 * ADMIN AUTH
 * =========================
 */

function adminHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-id": adminId || ""
  };
}

async function adminApi(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...adminHeaders(),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error ||
      data.message ||
      "Something went wrong."
    );
  }

  return data;
}


/*
 * =========================
 * HTML ESCAPE
 * =========================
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
 * =========================
 * ADMIN LOGIN
 * =========================
 */

async function adminLogin(event) {

  if (event) {
    event.preventDefault();
  }

  const email =
    document.getElementById("adminEmail")?.value.trim();

  const password =
    document.getElementById("adminPassword")?.value;

  const message =
    document.getElementById("adminLoginMessage");

  if (!email || !password) {
    if (message) {
      message.textContent =
        "Please enter your admin email and password.";
      message.className = "alert error";
    } else {
      alert(
        "Please enter your admin email and password."
      );
    }

    return;
  }

  try {

    const response = await fetch(
      "/api/admin/login",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: email,
          password: password
        })
      }
    );

    const data =
      await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error ||
        data.message ||
        "Admin login failed."
      );
    }

    if (!data.admin_id) {
      throw new Error(
        "Admin login succeeded but no admin ID was returned."
      );
    }

    localStorage.setItem(
      "rhs_admin_id",
      data.admin_id
    );

    window.location.href = "/admin.html";

  } catch (error) {

    console.error(
      "Admin login error:",
      error
    );

    if (message) {

      message.textContent =
        error.message;

      message.className =
        "alert error";

    } else {

      alert(
        error.message
      );

    }
  }
}


/*
 * =========================
 * LOGOUT
 * =========================
 */

function adminLogout() {

  localStorage.removeItem(
    "rhs_admin_id"
  );

  window.location.href =
    "/admin.html";
}


/*
 * =========================
 * CHECK ADMIN
 * =========================
 */

async function checkAdmin() {

  const currentAdminId =
    localStorage.getItem(
      "rhs_admin_id"
    );

  if (!currentAdminId) {

    showAdminLogin();

    return false;
  }

  try {

    const response =
      await fetch(
        "/api/admin/stats",
        {
          headers: {
            "Content-Type":
              "application/json",

            "x-admin-id":
              currentAdminId
          }
        }
      );

    const data =
      await response.json().catch(
        () => ({})
      );

    if (!response.ok) {

      throw new Error(
        data.error ||
        "Admin session invalid."
      );
    }

    showAdminPanel();

    return true;

  } catch (error) {

    console.error(
      "Admin check error:",
      error
    );

    localStorage.removeItem(
      "rhs_admin_id"
    );

    showAdminLogin();

    return false;
  }
}


/*
 * =========================
 * SHOW LOGIN
 * =========================
 */

function showAdminLogin() {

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
      "block";
  }

  if (adminPanel) {

    adminPanel.style.display =
      "none";
  }
}


/*
 * =========================
 * SHOW ADMIN PANEL
 * =========================
 */

function showAdminPanel() {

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
}


/*
 * =========================
 * DASHBOARD STATS
 * =========================
 */

async function loadStats() {

  try {

    const data =
      await adminApi(
        "/api/admin/stats"
      );

    setText(
      "users",
      data.users ?? 0
    );

    setText(
      "orders",
      data.orders ?? 0
    );

    setText(
      "pendingOrders",
      data.pendingOrders ?? 0
    );

    setText(
      "pendingDeposits",
      data.pendingDeposits ?? 0
    );

    setText(
      "openTickets",
      data.openTickets ?? 0
    );

  } catch (error) {

    console.error(
      "Stats error:",
      error
    );
  }
}


/*
 * =========================
 * HELPER
 * =========================
 */

function setText(id, value) {

  const element =
    document.getElementById(id);

  if (element) {

    element.textContent =
      String(value);
  }
}


/*
 * =========================
 * ADMIN ORDERS
 * =========================
 */

async function loadAdminOrders() {

  const container =
    document.getElementById(
      "adminOrders"
    );

  if (!container) {
    return;
  }

  try {

    const data =
      await adminApi(
        "/api/admin/orders"
      );

    if (
      !data.orders ||
      !data.orders.length
    ) {

      container.innerHTML =
        "<p>No orders found.</p>";

      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table>

          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Email</th>
              <th>Service</th>
              <th>Order Link</th>
              <th>Quantity</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Date</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>

            ${data.orders.map(order => {

              const orderId =
                escapeAdmin(order.id);

              const customer =
                escapeAdmin(
                  order.customer
                );

              const email =
                escapeAdmin(
                  order.email
                );

              const service =
                escapeAdmin(
                  order.service_name
                );

              const link =
                String(
                  order.link || ""
                ).trim();

              const safeLink =
                escapeAdmin(link);

              const quantity =
                Number(
                  order.quantity || 0
                );

              const charge =
                Number(
                  order.charge || 0
                );

              const status =
                String(
                  order.status ||
                  "pending"
                ).toLowerCase();

              const createdAt =
                escapeAdmin(
                  order.created_at
                );

              return `
                <tr>

                  <td>
                    <strong>
                      ${orderId}
                    </strong>
                  </td>

                  <td>
                    ${customer}
                  </td>

                  <td>
                    ${email}
                  </td>

                  <td>
                    ${service}
                  </td>

                  <td>

                    ${
                      link
                        ? `
                          <a
                            href="${safeLink}"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="btn"
                          >
                            Open Link
                          </a>

                          <div style="
                            margin-top:6px;
                            max-width:220px;
                            word-break:break-all;
                            font-size:12px;
                          ">
                            ${safeLink}
                          </div>
                        `
                        : `
                          <span>
                            No link
                          </span>
                        `
                    }

                  </td>

                  <td>
                    ${quantity}
                  </td>

                  <td>
                    <strong>
                      ${charge.toFixed(2)} BDT
                    </strong>
                  </td>

                  <td>

                    <select
                      id="status-${orderId}"
                      class="admin-order-status"
                    >

                      <option
                        value="pending"
                        ${
                          status === "pending"
                            ? "selected"
                            : ""
                        }
                      >
                        Pending
                      </option>

                      <option
                        value="processing"
                        ${
                          status === "processing"
                            ? "selected"
                            : ""
                        }
                      >
                        Processing
                      </option>

                      <option
                        value="completed"
                        ${
                          status === "completed"
                            ? "selected"
                            : ""
                        }
                      >
                        Completed
                      </option>

                      <option
                        value="cancelled"
                        ${
                          status === "cancelled"
                            ? "selected"
                            : ""
                        }
                      >
                        Cancelled
                      </option>

                    </select>

                  </td>

                  <td>
                    ${createdAt}
                  </td>

                  <td>

                    <button
                      type="button"
                      class="btn"
                      onclick="updateOrderStatus('${orderId}')"
                    >
                      Update
                    </button>

                  </td>

                </tr>
              `;

            }).join("")}

          </tbody>

        </table>
      </div>
    `;

  } catch (error) {

    container.innerHTML = `
      <div class="alert error">
        ${escapeAdmin(
          error.message
        )}
      </div>
    `;
  }
}


/*
 * =========================
 * UPDATE ORDER STATUS
 * =========================
 */

async function updateOrderStatus(orderId) {

  const select =
    document.getElementById(
      `status-${orderId}`
    );

  if (!select) {

    alert(
      "Status selector not found."
    );

    return;
  }

  const status =
    select.value;

  const allowedStatuses = [
    "pending",
    "processing",
    "completed",
    "cancelled"
  ];

  if (
    !allowedStatuses.includes(
      status
    )
  ) {

    alert(
      "Invalid order status."
    );

    return;
  }

  try {

    await adminApi(
      "/api/admin/orders/update",
      {
        method: "POST",
        body: JSON.stringify({
          id: orderId,
          status: status
        })
      }
    );

    alert(
      "Order status updated successfully."
    );

    await loadAdminOrders();
    await loadStats();

  } catch (error) {

    alert(
      error.message
    );
  }
}


/*
 * =========================
 * DEPOSITS
 * =========================
 */

async function loadDeposits() {

  const container =
    document.getElementById(
      "deposits"
    );

  if (!container) {
    return;
  }

  try {

    const data =
      await adminApi(
        "/api/admin/deposits"
      );

    if (
      !data.deposits ||
      !data.deposits.length
    ) {

      container.innerHTML =
        "<p>No deposits found.</p>";

      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table>

          <thead>

            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Transaction ID</th>
              <th>Status</th>
              <th>Date</th>
              <th>Action</th>
            </tr>

          </thead>

          <tbody>

            ${data.deposits.map(d => `

              <tr>

                <td>
                  ${escapeAdmin(d.name)}
                </td>

                <td>
                  ${escapeAdmin(d.email)}
                </td>

                <td>
                  ${escapeAdmin(d.method)}
                </td>

                <td>
                  <strong>
                    ${Number(
                      d.amount || 0
                    ).toFixed(2)} BDT
                  </strong>
                </td>

                <td>
                  ${escapeAdmin(
                    d.transaction_id
                  )}
                </td>

                <td>
                  ${escapeAdmin(d.status)}
                </td>

                <td>
                  ${escapeAdmin(
                    d.created_at
                  )}
                </td>

                <td>

                  ${
                    String(
                      d.status
                    ).toLowerCase() ===
                    "pending"

                      ? `

                        <button
                          type="button"
                          class="btn"
                          onclick="reviewDeposit(
                            '${escapeAdmin(d.id)}',
                            'approved'
                          )"
                        >
                          Approve
                        </button>

                        <button
                          type="button"
                          class="btn"
                          onclick="reviewDeposit(
                            '${escapeAdmin(d.id)}',
                            'rejected'
                          )"
                        >
                          Reject
                        </button>

                      `

                      : "-"
                  }

                </td>

              </tr>

            `).join("")}

          </tbody>

        </table>
      </div>
    `;

  } catch (error) {

    container.innerHTML = `
      <div class="alert error">
        ${escapeAdmin(
          error.message
        )}
      </div>
    `;
  }
}


/*
 * =========================
 * REVIEW DEPOSIT
 * =========================
 */

async function reviewDeposit(
  depositId,
  status
) {

  const actionText =
    status === "approved"
      ? "approve"
      : "reject";

  const confirmed =
    confirm(
      `Are you sure you want to ${actionText} this deposit?`
    );

  if (!confirmed) {
    return;
  }

  try {

    await adminApi(
      "/api/admin/deposits/review",
      {
        method: "POST",
        body: JSON.stringify({
          id: depositId,
          status: status
        })
      }
    );

    alert(
      `Deposit ${status} successfully.`
    );

    await loadDeposits();
    await loadStats();

  } catch (error) {

    alert(
      error.message
    );
  }
}


/*
 * =========================
 * SUPPORT TICKETS
 * =========================
 */

async function loadTickets() {

  const container =
    document.getElementById(
      "adminTickets"
    );

  if (!container) {
    return;
  }

  try {

    const data =
      await adminApi(
        "/api/admin/tickets"
      );

    if (
      !data.tickets ||
      !data.tickets.length
    ) {

      container.innerHTML =
        "<p>No support tickets found.</p>";

      return;
    }

    container.innerHTML =
      data.tickets.map(ticket => `

        <div
          class="card"
          style="margin-bottom:15px;"
        >

          <h3>
            ${escapeAdmin(
              ticket.subject
            )}
          </h3>

          <p>
            <strong>Customer:</strong>
            ${escapeAdmin(
              ticket.name
            )}
          </p>

          <p>
            <strong>Email:</strong>
            ${escapeAdmin(
              ticket.email
            )}
          </p>

          <p>
            <strong>Message:</strong>
          </p>

          <p>
            ${escapeAdmin(
              ticket.message
            )}
          </p>

          <p>
            <strong>Status:</strong>
            ${escapeAdmin(
              ticket.status
            )}
          </p>

          ${
            ticket.admin_reply
              ? `
                <div class="alert">

                  <strong>
                    Admin Reply:
                  </strong>

                  <p>
                    ${escapeAdmin(
                      ticket.admin_reply
                    )}
                  </p>

                </div>
              `
              : ""
          }

          <textarea
            id="reply-${escapeAdmin(
              ticket.id
            )}"
            rows="4"
            placeholder="Write admin reply..."
            style="width:100%;margin-top:10px;"
          ></textarea>

          <button
            type="button"
            class="btn"
            style="margin-top:10px;"
            onclick="replyToTicket(
              '${escapeAdmin(
                ticket.id
              )}'
            )"
          >
            ${
              ticket.admin_reply
                ? "Update Reply"
                : "Send Reply"
            }
          </button>

        </div>

      `).join("");

  } catch (error) {

    container.innerHTML = `
      <div class="alert error">
        ${escapeAdmin(
          error.message
        )}
      </div>
    `;
  }
}


/*
 * =========================
 * REPLY TO TICKET
 * =========================
 */

async function replyToTicket(
  ticketId
) {

  const textarea =
    document.getElementById(
      `reply-${ticketId}`
    );

  if (!textarea) {

    alert(
      "Reply box not found."
    );

    return;
  }

  const reply =
    textarea.value.trim();

  if (!reply) {

    alert(
      "Please write a reply."
    );

    return;
  }

  try {

    await adminApi(
      "/api/admin/tickets/reply",
      {
        method: "POST",
        body: JSON.stringify({
          id: ticketId,
          reply: reply
        })
      }
    );

    alert(
      "Reply sent successfully."
    );

    await loadTickets();
    await loadStats();

  } catch (error) {

    alert(
      error.message
    );
  }
}


/*
 * =========================
 * PAYMENT SETTINGS
 * =========================
 */

function setInput(
  id,
  value
) {

  const element =
    document.getElementById(id);

  if (element) {

    element.value =
      value || "";
  }
}


function getInput(id) {

  const element =
    document.getElementById(id);

  return element
    ? element.value.trim()
    : "";
}


async function loadPaymentSettings() {

  try {

    const data =
      await adminApi(
        "/api/admin/payment-settings"
      );

    const settings =
      data.settings || data;

    setInput(
      "bkashNumber",
      settings.bkash_number
    );

    setInput(
      "nagadNumber",
      settings.nagad_number
    );

    setInput(
      "banglaQr",
      settings.bangla_qr
    );

    setInput(
      "bankName",
      settings.bank_name
    );

    setInput(
      "bankAccountName",
      settings.bank_account_name
    );

    setInput(
      "bankAccountNumber",
      settings.bank_account_number
    );

    setInput(
      "bankBranch",
      settings.bank_branch
    );

    setInput(
      "bankRoutingNumber",
      settings.bank_routing_number
    );

  } catch (error) {

    console.error(
      "Payment settings error:",
      error
    );

    const message =
      document.getElementById(
        "paymentSettingsMessage"
      );

    if (message) {

      message.textContent =
        error.message;

      message.className =
        "alert error";
    }
  }
}


/*
 * =========================
 * SAVE PAYMENT SETTINGS
 * =========================
 */

async function savePaymentSettings(
  event
) {

  if (event) {
    event.preventDefault();
  }

  const message =
    document.getElementById(
      "paymentSettingsMessage"
    );

  try {

    await adminApi(
      "/api/admin/payment-settings",
      {
        method: "POST",

        body: JSON.stringify({

          bkash_number:
            getInput(
              "bkashNumber"
            ),

          nagad_number:
            getInput(
              "nagadNumber"
            ),

          bangla_qr:
            getInput(
              "banglaQr"
            ),

          bank_name:
            getInput(
              "bankName"
            ),

          bank_account_name:
            getInput(
              "bankAccountName"
            ),

          bank_account_number:
            getInput(
              "bankAccountNumber"
            ),

          bank_branch:
            getInput(
              "bankBranch"
            ),

          bank_routing_number:
            getInput(
              "bankRoutingNumber"
            )

        })
      }
    );

    if (message) {

      message.textContent =
        "Payment settings saved successfully.";

      message.className =
        "alert success";
    }

  } catch (error) {

    if (message) {

      message.textContent =
        error.message;

      message.className =
        "alert error";

    } else {

      alert(
        error.message
      );
    }
  }
}


/*
 * =========================
 * SERVICE MANAGEMENT
 *
 * UI ONLY FOR NOW
 * Backend will be added
 * separately after admin works.
 * =========================
 */

function initializeServiceManager() {

  const form =
    document.getElementById(
      "serviceForm"
    );

  if (!form) {
    return;
  }

  form.addEventListener(
    "submit",
    function(event) {

      event.preventDefault();

      alert(
        "Service Management backend is not connected yet. We will connect it safely in the next step."
      );

    }
  );

  const cancelButton =
    document.getElementById(
      "serviceCancelButton"
    );

  if (cancelButton) {

    cancelButton.addEventListener(
      "click",
      function() {

        form.reset();

        const id =
          document.getElementById(
            "serviceId"
          );

        if (id) {
          id.value = "";
        }

        const title =
          document.getElementById(
            "serviceFormTitle"
          );

        if (title) {
          title.textContent =
            "Add New Service";
        }

        const saveButton =
          document.getElementById(
            "serviceSaveButton"
          );

        if (saveButton) {
          saveButton.textContent =
            "Add Service";
        }

      }
    );
  }
}


/*
 * =========================
 * INITIALIZE ADMIN
 * =========================
 */

document.addEventListener(
  "DOMContentLoaded",
  async function() {

    try {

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


      initializeServiceManager();


      const loggedIn =
        await checkAdmin();

      if (!loggedIn) {
        return;
      }


      await loadStats();

      await loadAdminOrders();

      await loadDeposits();

      await loadTickets();

      await loadPaymentSettings();

    } catch (error) {

      console.error(
        "Admin initialization error:",
        error
      );

    }

  }
);
