const API_BASE = "";

/* =========================
   USER AUTH
========================= */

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
  const response = await fetch(API_BASE + url, {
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
   HELPER
========================= */

function getElement(...ids) {
  for (const id of ids) {
    const el = document.getElementById(id);

    if (el) {
      return el;
    }
  }

  return null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* =========================
   CUSTOMER PROFILE / DASHBOARD
========================= */

async function loadMe() {
  try {
    const data = await api("/api/me");
    const user = data.user || {};

    /* Supports multiple versions of dashboard/profile HTML */

    const nameElements = [
      "userName",
      "name",
      "customerName",
      "profileName"
    ];

    const emailElements = [
      "userEmail",
      "email",
      "customerEmail",
      "profileEmail"
    ];

    const balanceElements = [
      "userBalance",
      "balance",
      "customerBalance",
      "profileBalance"
    ];

    nameElements.forEach(id => {
      const el = document.getElementById(id);

      if (el) {
        el.textContent = user.name || "";
      }
    });

    emailElements.forEach(id => {
      const el = document.getElementById(id);

      if (el) {
        el.textContent = user.email || "";
      }
    });

    balanceElements.forEach(id => {
      const el = document.getElementById(id);

      if (el) {
        el.textContent =
          Number(user.balance || 0).toFixed(2) + " BDT";
      }
    });

  } catch (error) {
    console.error("loadMe:", error);

    if (
      error.message &&
      error.message.toLowerCase().includes("unauthorized")
    ) {
      logout();
    }
  }
}

/* =========================
   SERVICES
========================= */

async function loadServices() {
  const select = getElement(
    "service",
    "serviceSelect"
  );

  const container = getElement(
    "servicesList",
    "servicesContainer"
  );

  try {
    const data = await api("/api/services");
    const services = data.services || [];

    /* SERVICE SELECT */

    if (select) {
      select.innerHTML =
        '<option value="">Select a service</option>';

      services.forEach(service => {
        const option = document.createElement("option");

        option.value = service.id;

        option.textContent =
          `${service.name} — ${Number(
            service.price_per_1000 || 0
          ).toFixed(2)} BDT / 1000`;

        option.dataset.price =
          service.price_per_1000 || 0;

        option.dataset.min =
          service.min_qty || 0;

        option.dataset.max =
          service.max_qty || 0;

        select.appendChild(option);
      });
    }

    /* SERVICE CARDS */

    if (container) {
      if (!services.length) {
        container.innerHTML =
          "<p>No services available.</p>";
        return;
      }

      container.innerHTML = services.map(service => `
        <div class="card">

          <h3>
            ${escapeHtml(service.name)}
          </h3>

          <p>
            ${escapeHtml(service.description || "")}
          </p>

          <p>
            <strong>
              ${Number(
                service.price_per_1000 || 0
              ).toFixed(2)} BDT / 1000
            </strong>
          </p>

          <p>
            Min: ${service.min_qty}
            ·
            Max: ${service.max_qty}
          </p>

        </div>
      `).join("");
    }

    calculateCharge();

  } catch (error) {
    console.error("loadServices:", error);

    if (container) {
      container.innerHTML =
        `<div class="error">
          ${escapeHtml(error.message)}
        </div>`;
    }

    if (select) {
      select.innerHTML =
        '<option value="">Unable to load services</option>';
    }
  }
}

/* =========================
   ORDER PRICE CALCULATION
========================= */

function calculateCharge() {
  const select = getElement(
    "service",
    "serviceSelect"
  );

  const quantityInput =
    document.getElementById("quantity");

  const chargeEl =
    document.getElementById("charge");

  if (!select || !quantityInput || !chargeEl) {
    return;
  }

  const option =
    select.options[select.selectedIndex];

  if (
    !option ||
    !option.value ||
    !option.dataset.price
  ) {
    chargeEl.textContent =
      "Charge: ৳0.00";

    return;
  }

  const price =
    Number(option.dataset.price || 0);

  const quantity =
    Number(quantityInput.value || 0);

  const charge =
    (price * quantity) / 1000;

  chargeEl.textContent =
    "Charge: ৳" + charge.toFixed(2);
}

/* =========================
   PLACE ORDER
========================= */

async function submitOrder(event) {
  event.preventDefault();

  const serviceSelect = getElement(
    "service",
    "serviceSelect"
  );

  const linkInput =
    document.getElementById("link");

  const quantityInput =
    document.getElementById("quantity");

  const messageEl = getElement(
    "msg",
    "orderMessage"
  );

  if (
    !serviceSelect ||
    !linkInput ||
    !quantityInput
  ) {
    return;
  }

  const serviceId =
    serviceSelect.value;

  const link =
    linkInput.value.trim();

  const quantity =
    Number(quantityInput.value);

  if (
    !serviceId ||
    !link ||
    !quantity
  ) {
    if (messageEl) {
      messageEl.className =
        "alert error";

      messageEl.textContent =
        "Please fill all required fields.";
    }

    return;
  }

  /* Check min/max from selected service */

  const option =
    serviceSelect.options[
      serviceSelect.selectedIndex
    ];

  const min =
    Number(option.dataset.min || 0);

  const max =
    Number(option.dataset.max || 0);

  if (min && quantity < min) {
    if (messageEl) {
      messageEl.className =
        "alert error";

      messageEl.textContent =
        `Minimum quantity is ${min}.`;
    }

    return;
  }

  if (max && quantity > max) {
    if (messageEl) {
      messageEl.className =
        "alert error";

      messageEl.textContent =
        `Maximum quantity is ${max}.`;
    }

    return;
  }

  try {
    const data = await api(
      "/api/orders",
      {
        method: "POST",

        body: JSON.stringify({
          service_id: serviceId,
          link: link,
          quantity: quantity
        })
      }
    );

    const order =
      data.order || {};

    if (messageEl) {
      messageEl.className =
        "alert success";

      messageEl.textContent =
        `Order placed successfully. Order ID: ${
          order.id ||
          data.order_id ||
          ""
        }`;
    }

    event.target.reset();

    calculateCharge();

    await loadMe();

    await loadOrders();

  } catch (error) {
    console.error("submitOrder:", error);

    if (messageEl) {
      messageEl.className =
        "alert error";

      messageEl.textContent =
        error.message;
    }
  }
}

/* =========================
   ORDERS
========================= */

async function loadOrders() {
  const container =
    document.getElementById("ordersList");

  const tableBody =
    document.getElementById(
      "ordersTableBody"
    );

  if (!container && !tableBody) {
    return;
  }

  try {
    const data =
      await api("/api/orders");

    const orders =
      data.orders || [];

    if (!orders.length) {
      if (container) {
        container.innerHTML =
          "<p>No orders found.</p>";
      }

      if (tableBody) {
        tableBody.innerHTML =
          '<tr><td colspan="7">No orders found.</td></tr>';
      }

      return;
    }

    /* CARD VIEW */

    if (container) {
      container.innerHTML =
        orders.map(order => `
          <div class="card">

            <h3>
              Order #${escapeHtml(order.id)}
            </h3>

            <p>
              <strong>Service:</strong>
              ${escapeHtml(
                order.service_name ||
                order.service_id ||
                ""
              )}
            </p>

            <p>
              <strong>Order Link:</strong><br>
              ${
                order.link
                  ? `
                    <a
                      href="${escapeHtml(order.link)}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ${escapeHtml(order.link)}
                    </a>
                  `
                  : "No link"
              }
            </p>

            <p>
              <strong>Quantity:</strong>
              ${Number(order.quantity || 0)}
            </p>

            <p>
              <strong>Amount:</strong>
              ${Number(
                order.charge || 0
              ).toFixed(2)} BDT
            </p>

            <p>
              <strong>Status:</strong>
              ${escapeHtml(
                order.status || "pending"
              )}
            </p>

            <p>
              ${escapeHtml(
                order.created_at || ""
              )}
            </p>

          </div>
        `).join("");
    }

    /* TABLE VIEW */

    if (tableBody) {
      tableBody.innerHTML =
        orders.map(order => `
          <tr>

            <td>
              ${escapeHtml(order.id)}
            </td>

            <td>
              ${escapeHtml(
                order.service_name ||
                order.service_id ||
                ""
              )}
            </td>

            <td>
              ${
                order.link
                  ? `
                    <a
                      href="${escapeHtml(order.link)}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open Link
                    </a>
                  `
                  : "-"
              }
            </td>

            <td>
              ${Number(
                order.quantity || 0
              )}
            </td>

            <td>
              ${Number(
                order.charge || 0
              ).toFixed(2)} BDT
            </td>

            <td>
              ${escapeHtml(
                order.status || "pending"
              )}
            </td>

            <td>
              ${escapeHtml(
                order.created_at || ""
              )}
            </td>

          </tr>
        `).join("");
    }

  } catch (error) {
    console.error("loadOrders:", error);

    if (container) {
      container.innerHTML =
        `<div class="error">
          ${escapeHtml(error.message)}
        </div>`;
    }

    if (tableBody) {
      tableBody.innerHTML =
        `<tr>
          <td colspan="7">
            ${escapeHtml(error.message)}
          </td>
        </tr>`;
    }
  }
}

/* =========================
   PAYMENT SETTINGS
========================= */

async function loadPaymentSettings() {
  try {
    const data =
      await api("/api/payment-settings");

    const settings =
      data.settings || {};

    /* bKash */

    const bkash = getElement(
      "bkashNumber",
      "bkash",
      "bkash_number"
    );

    if (bkash) {
      bkash.textContent =
        settings.bkash_number || "";
    }

    /* Nagad */

    const nagad = getElement(
      "nagadNumber",
      "nagad",
      "nagad_number"
    );

    if (nagad) {
      nagad.textContent =
        settings.nagad_number || "";
    }

    /* QR */

    const qr = getElement(
      "banglaQr",
      "banglaQR",
      "qrImage"
    );

    if (qr) {
      const qrValue =
        settings.bangla_qr || "";

      if (qrValue) {
        if (qr.tagName === "IMG") {
          qr.src = qrValue;
        } else {
          qr.innerHTML = `
            <img
              src="${escapeHtml(qrValue)}"
              alt="Payment QR"
              style="max-width:220px;width:100%;"
            >
          `;
        }
      }
    }

    /* BANK */

    const bankName =
      getElement("bankName");

    if (bankName) {
      bankName.textContent =
        settings.bank_name || "";
    }

    const bankAccountName =
      getElement("bankAccountName");

    if (bankAccountName) {
      bankAccountName.textContent =
        settings.bank_account_name || "";
    }

    const bankAccountNumber =
      getElement("bankAccountNumber");

    if (bankAccountNumber) {
      bankAccountNumber.textContent =
        settings.bank_account_number || "";
    }

    const bankBranch =
      getElement("bankBranch");

    if (bankBranch) {
      bankBranch.textContent =
        settings.bank_branch || "";
    }

    const bankRouting =
      getElement("bankRoutingNumber");

    if (bankRouting) {
      bankRouting.textContent =
        settings.bank_routing_number || "";
    }

  } catch (error) {
    console.error(
      "Payment settings:",
      error
    );
  }
}

/* =========================
   ADD FUNDS
========================= */

async function submitFund(event) {
  event.preventDefault();

  const methodEl = getElement(
    "method",
    "fundMethod"
  );

  const amountEl = getElement(
    "amount",
    "fundAmount"
  );

  const transactionEl = getElement(
    "txid",
    "transactionId"
  );

  const messageEl = getElement(
    "msg",
    "fundMessage"
  );

  if (
    !methodEl ||
    !amountEl ||
    !transactionEl
  ) {
    return;
  }

  const method =
    methodEl.value.trim();

  const amount =
    Number(amountEl.value);

  const transaction_id =
    transactionEl.value.trim();

  if (
    !method ||
    !amount ||
    !transaction_id
  ) {
    if (messageEl) {
      messageEl.className =
        "alert error";

      messageEl.textContent =
        "Please fill all required fields.";
    }

    return;
  }

  try {
    await api(
      "/api/deposits",
      {
        method: "POST",

        body: JSON.stringify({
          method: method,
          amount: amount,
          transaction_id:
            transaction_id
        })
      }
    );

    if (messageEl) {
      messageEl.className =
        "alert success";

      messageEl.textContent =
        "Deposit submitted successfully. Please wait for admin approval.";
    }

    event.target.reset();

  } catch (error) {
    console.error(
      "submitFund:",
      error
    );

    if (messageEl) {
      messageEl.className =
        "alert error";

      messageEl.textContent =
        error.message;
    }
  }
}

/* =========================
   SUPPORT
========================= */

async function submitTicket(event) {
  event.preventDefault();

  const subjectEl =
    document.getElementById("subject");

  const messageElInput =
    document.getElementById("message");

  const resultEl =
    document.getElementById(
      "ticketMessage"
    );

  if (
    !subjectEl ||
    !messageElInput
  ) {
    return;
  }

  const subject =
    subjectEl.value.trim();

  const message =
    messageElInput.value.trim();

  if (!subject || !message) {
    if (resultEl) {
      resultEl.className =
        "alert error";

      resultEl.textContent =
        "Please enter subject and message.";
    }

    return;
  }

  try {
    await api(
      "/api/tickets",
      {
        method: "POST",

        body: JSON.stringify({
          subject,
          message
        })
      }
    );

    if (resultEl) {
      resultEl.className =
        "alert success";

      resultEl.textContent =
        "Support ticket submitted successfully.";
    }

    event.target.reset();

    await loadTickets();

  } catch (error) {
    console.error(
      "submitTicket:",
      error
    );

    if (resultEl) {
      resultEl.className =
        "alert error";

      resultEl.textContent =
        error.message;
    }
  }
}

/* =========================
   CUSTOMER TICKET HISTORY
========================= */

async function loadTickets() {
  const container =
    document.getElementById(
      "ticketsList"
    );

  const tableBody =
    document.getElementById(
      "ticketsTableBody"
    );

  if (!container && !tableBody) {
    return;
  }

  try {
    const data =
      await api("/api/tickets");

    const tickets =
      data.tickets || [];

    if (!tickets.length) {
      if (container) {
        container.innerHTML =
          "<p>No support tickets yet.</p>";
      }

      if (tableBody) {
        tableBody.innerHTML =
          '<tr><td colspan="6">No support tickets yet.</td></tr>';
      }

      return;
    }

    if (container) {
      container.innerHTML =
        tickets.map(ticket => `
          <div class="card">

            <h3>
              ${escapeHtml(
                ticket.subject
              )}
            </h3>

            <p>
              <strong>Your message:</strong><br>
              ${escapeHtml(
                ticket.message
              )}
            </p>

            ${
              ticket.admin_reply
                ? `
                  <div class="alert success">
                    <strong>
                      Admin Reply:
                    </strong><br>
                    ${escapeHtml(
                      ticket.admin_reply
                    )}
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
              ${escapeHtml(
                ticket.status
              )}
            </p>

            <small>
              ${escapeHtml(
                ticket.created_at || ""
              )}
            </small>

          </div>
        `).join("");
    }

    if (tableBody) {
      tableBody.innerHTML =
        tickets.map(ticket => `
          <tr>

            <td>
              ${escapeHtml(ticket.id)}
            </td>

            <td>
              ${escapeHtml(
                ticket.subject
              )}
            </td>

            <td>
              ${escapeHtml(
                ticket.message
              )}
            </td>

            <td>
              ${
                ticket.admin_reply
                  ? escapeHtml(
                      ticket.admin_reply
                    )
                  : "Waiting for admin reply"
              }
            </td>

            <td>
              ${escapeHtml(
                ticket.status
              )}
            </td>

            <td>
              ${escapeHtml(
                ticket.created_at || ""
              )}
            </td>

          </tr>
        `).join("");
    }

  } catch (error) {
    console.error(
      "loadTickets:",
      error
    );

    const message =
      `<div class="error">
        ${escapeHtml(
          error.message
        )}
      </div>`;

    if (container) {
      container.innerHTML =
        message;
    }

    if (tableBody) {
      tableBody.innerHTML =
        `<tr>
          <td colspan="6">
            ${escapeHtml(
              error.message
            )}
          </td>
        </tr>`;
    }
  }
}

/* =========================
   LOGOUT
========================= */

function logout() {
  localStorage.removeItem(
    "rhs_user_id"
  );

  window.location.href =
    "/login.html";
}

/* =========================
   PAGE INITIALIZATION
========================= */

document.addEventListener(
  "DOMContentLoaded",
  () => {

    const protectedPages = [
      "dashboard.html",
      "services.html",
      "orders.html",
      "funds.html",
      "profile.html",
      "support.html"
    ];

    const currentPage =
      window.location.pathname
        .split("/")
        .pop() || "index.html";

    if (
      protectedPages.includes(
        currentPage
      )
    ) {
      if (!requireLogin()) {
        return;
      }
    }

    /* Load common customer data */

    loadMe();

    /* Services page */

    loadServices();

    /* Orders page */

    loadOrders();

    /* Support page */

    loadTickets();

    /* Payment information */

    loadPaymentSettings();

    /* New order form */

    const orderForm =
      document.getElementById(
        "orderForm"
      );

    if (orderForm) {
      orderForm.addEventListener(
        "submit",
        submitOrder
      );
    }

    /* Add funds form */

    const fundForm =
      document.getElementById(
        "fundForm"
      );

    if (fundForm) {
      fundForm.addEventListener(
        "submit",
        submitFund
      );
    }

    /* Support form */

    const ticketForm =
      document.getElementById(
        "ticketForm"
      );

    if (ticketForm) {
      ticketForm.addEventListener(
        "submit",
        submitTicket
      );
    }

    /* Order calculation */

    const serviceSelect =
      getElement(
        "service",
        "serviceSelect"
      );

    const quantityInput =
      document.getElementById(
        "quantity"
      );

    if (serviceSelect) {
      serviceSelect.addEventListener(
        "change",
        calculateCharge
      );
    }

    if (quantityInput) {
      quantityInput.addEventListener(
        "input",
        calculateCharge
      );
    }

    /* Logout */

    const logoutButtons =
      document.querySelectorAll(
        '[data-action="logout"], #logoutBtn'
      );

    logoutButtons.forEach(
      button => {
        button.addEventListener(
          "click",
          logout
        );
      }
    );

    calculateCharge();
  }
);
