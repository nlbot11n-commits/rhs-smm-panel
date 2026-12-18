const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8"
    }
  });

const uid = (prefix = "id") =>
  `${prefix}_${crypto.randomUUID().replaceAll("-", "")}`;

async function hashPassword(password) {
  const data = new TextEncoder().encode(password);

  const digest = await crypto.subtle.digest(
    "SHA-256",
    data
  );

  return [...new Uint8Array(digest)]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

async function getUser(request, env) {
  const id = request.headers.get("x-user-id");

  if (!id) return null;

  return await env.DB.prepare(
    "SELECT id,name,email,balance,status FROM users WHERE id=? AND status='active'"
  )
    .bind(id)
    .first();
}

async function getAdmin(request, env) {
  const id = request.headers.get("x-admin-id");

  if (!id) return null;

  return await env.DB.prepare(
    "SELECT id,email FROM admin_users WHERE id=?"
  )
    .bind(id)
    .first();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    /*
     * =========================================
     * HEALTH
     * =========================================
     */

    if (path === "/api/health") {
      return json({
        ok: true,
        name: "RHS SMM Panel"
      });
    }

    /*
     * =========================================
     * CUSTOMER REGISTRATION
     * =========================================
     */

    if (
      path === "/api/auth/register" &&
      method === "POST"
    ) {
      const b = await readBody(request);

      if (
        !b.name ||
        !b.email ||
        !b.password ||
        b.password.length < 6
      ) {
        return json(
          {
            error:
              "Name, email and password (6+ characters) are required."
          },
          400
        );
      }

      const email = b.email
        .trim()
        .toLowerCase();

      const exists =
        await env.DB.prepare(
          "SELECT id FROM users WHERE email=?"
        )
          .bind(email)
          .first();

      if (exists) {
        return json(
          {
            error:
              "Email already registered."
          },
          409
        );
      }

      const id = uid("usr");

      const hash =
        await hashPassword(
          b.password
        );

      await env.DB.prepare(
        "INSERT INTO users(id,name,email,password_hash) VALUES(?,?,?,?)"
      )
        .bind(
          id,
          b.name.trim(),
          email,
          hash
        )
        .run();

      return json(
        {
          ok: true,
          user: {
            id,
            name: b.name.trim(),
            email,
            balance: 0
          }
        },
        201
      );
    }

    /*
     * =========================================
     * CUSTOMER LOGIN
     * =========================================
     */

    if (
      path === "/api/auth/login" &&
      method === "POST"
    ) {
      const b =
        await readBody(request);

      const email =
        String(
          b.email || ""
        )
          .trim()
          .toLowerCase();

      const hash =
        await hashPassword(
          String(
            b.password || ""
          )
        );

      const user =
        await env.DB.prepare(
          "SELECT id,name,email,balance,status FROM users WHERE email=? AND password_hash=? AND status='active'"
        )
          .bind(
            email,
            hash
          )
          .first();

      if (!user) {
        return json(
          {
            error:
              "Invalid email or password."
          },
          401
        );
      }

      return json({
        ok: true,
        user
      });
    }

    /*
     * =========================================
     * CUSTOMER SERVICES
     * =========================================
     */

    if (
      path === "/api/services" &&
      method === "GET"
    ) {
      const rows =
        await env.DB.prepare(
          "SELECT id,category,name,description,price_per_1000,min_qty,max_qty FROM services WHERE active=1 ORDER BY category,name"
        ).all();

      return json({
        services:
          rows.results || []
      });
    }

    /*
     * =========================================
     * CUSTOMER AUTH
     * =========================================
     */

    const user =
      await getUser(
        request,
        env
      );

    /*
     * =========================================
     * CUSTOMER PROFILE
     * =========================================
     */

    if (
      path === "/api/me" &&
      method === "GET"
    ) {
      if (!user) {
        return json(
          {
            error:
              "Login required."
          },
          401
        );
      }

      return json({
        user
      });
    }

    /*
     * =========================================
     * CUSTOMER PAYMENT SETTINGS
     * =========================================
     */

    if (
      path === "/api/payment-settings" &&
      method === "GET"
    ) {
      const rows =
        await env.DB.prepare(
          "SELECT key,value FROM settings WHERE key IN (?,?,?,?,?,?,?,?)"
        )
          .bind(
            "bkash_number",
            "nagad_number",
            "bangla_qr",
            "bank_name",
            "bank_account_name",
            "bank_account_number",
            "bank_branch",
            "bank_routing_number"
          )
          .all();

      const settings = {
        bkash_number: "",
        nagad_number: "",
        bangla_qr: "",
        bank_name: "",
        bank_account_name: "",
        bank_account_number: "",
        bank_branch: "",
        bank_routing_number: ""
      };

      for (const row of rows.results || []) {
        if (
          Object.prototype.hasOwnProperty.call(
            settings,
            row.key
          )
        ) {
          settings[row.key] =
            row.value || "";
        }
      }

      return json({
        settings
      });
    }

    /*
     * =========================================
     * CUSTOMER ORDERS - GET
     * =========================================
     */

    if (
      path === "/api/orders" &&
      method === "GET"
    ) {
      if (!user) {
        return json(
          {
            error:
              "Login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(`
          SELECT
            o.id,
            o.link,
            o.quantity,
            o.charge,
            o.status,
            o.created_at,
            s.name AS service_name
          FROM orders o
          JOIN services s
            ON s.id=o.service_id
          WHERE o.user_id=?
          ORDER BY o.created_at DESC
        `)
          .bind(user.id)
          .all();

      return json({
        orders:
          rows.results || []
      });
    }

    /*
     * =========================================
     * CUSTOMER CREATE ORDER
     * =========================================
     */

    if (
      path === "/api/orders" &&
      method === "POST"
    ) {
      if (!user) {
        return json(
          {
            error:
              "Login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const service =
        await env.DB.prepare(
          "SELECT * FROM services WHERE id=? AND active=1"
        )
          .bind(
            b.service_id
          )
          .first();

      const quantity =
        Number(
          b.quantity
        );

      if (!service) {
        return json(
          {
            error:
              "Service not found."
          },
          404
        );
      }

      if (
        !b.link ||
        !Number.isInteger(
          quantity
        ) ||
        quantity <
          service.min_qty ||
        quantity >
          service.max_qty
      ) {
        return json(
          {
            error:
              `Quantity must be between ${service.min_qty} and ${service.max_qty}.`
          },
          400
        );
      }

      const charge =
        Number(
          (
            quantity *
            service.price_per_1000 /
            1000
          ).toFixed(2)
        );

      if (
        Number(user.balance) <
        charge
      ) {
        return json(
          {
            error:
              "Insufficient balance."
          },
          400
        );
      }

      const orderId =
        uid("ord");

      await env.DB.batch([
        env.DB.prepare(
          "UPDATE users SET balance=balance-? WHERE id=?"
        )
          .bind(
            charge,
            user.id
          ),

        env.DB.prepare(
          "INSERT INTO orders(id,user_id,service_id,link,quantity,charge) VALUES(?,?,?,?,?,?)"
        )
          .bind(
            orderId,
            user.id,
            service.id,
            String(
              b.link
            ).trim(),
            quantity,
            charge
          )
      ]);

      return json(
        {
          ok: true,
          order_id:
            orderId,
          charge
        },
        201
      );
    }

    /*
     * =========================================
     * CUSTOMER DEPOSIT
     * =========================================
     */

    if (
      path === "/api/deposits" &&
      method === "POST"
    ) {
      if (!user) {
        return json(
          {
            error:
              "Login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const amount =
        Number(
          b.amount
        );

      if (
        ![
          "bKash",
          "Nagad"
        ].includes(
          b.method
        ) ||
        !Number.isFinite(
          amount
        ) ||
        amount <= 0 ||
        !b.transaction_id
      ) {
        return json(
          {
            error:
              "Valid method, amount and transaction ID are required."
          },
          400
        );
      }

      const id =
        uid("dep");

      await env.DB.prepare(
        "INSERT INTO deposits(id,user_id,method,amount,transaction_id) VALUES(?,?,?,?,?)"
      )
        .bind(
          id,
          user.id,
          b.method,
          amount,
          String(
            b.transaction_id
          ).trim()
        )
        .run();

      return json(
        {
          ok: true,
          deposit_id:
            id
        },
        201
      );
    }

    /*
     * =========================================
     * CUSTOMER CREATE SUPPORT TICKET
     * =========================================
     */

    if (
      path === "/api/tickets" &&
      method === "POST"
    ) {
      if (!user) {
        return json(
          {
            error:
              "Login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      if (
        !b.subject ||
        !b.message
      ) {
        return json(
          {
            error:
              "Subject and message are required."
          },
          400
        );
      }

      const id =
        uid("tic");

      await env.DB.prepare(
        "INSERT INTO tickets(id,user_id,subject,message,status,admin_reply) VALUES(?,?,?,?,?,?)"
      )
        .bind(
          id,
          user.id,
          String(
            b.subject
          ).trim(),
          String(
            b.message
          ).trim(),
          "open",
          ""
        )
        .run();

      return json(
        {
          ok: true,
          ticket_id:
            id
        },
        201
      );
    }

    /*
     * =========================================
     * CUSTOMER VIEW TICKETS
     * =========================================
     */

    if (
      path === "/api/tickets" &&
      method === "GET"
    ) {
      if (!user) {
        return json(
          {
            error:
              "Login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(`
          SELECT
            id,
            subject,
            message,
            status,
            admin_reply,
            created_at
          FROM tickets
          WHERE user_id=?
          ORDER BY created_at DESC
        `)
          .bind(
            user.id
          )
          .all();

      return json({
        tickets:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN AUTH
     * =========================================
     */

    const admin =
      await getAdmin(
        request,
        env
      );

    /*
     * =========================================
     * ADMIN LOGIN
     * =========================================
     */

    if (
      path === "/api/admin/login" &&
      method === "POST"
    ) {
      const b =
        await readBody(request);

      const email =
        String(
          b.email || ""
        )
          .trim()
          .toLowerCase();

      const hash =
        await hashPassword(
          String(
            b.password || ""
          )
        );

      const a =
        await env.DB.prepare(
          "SELECT id,email FROM admin_users WHERE email=? AND password_hash=?"
        )
          .bind(
            email,
            hash
          )
          .first();

      if (!a) {
        return json(
          {
            error:
              "Invalid admin credentials."
          },
          401
        );
      }

      return json({
        ok: true,
        admin: a,
        admin_id: a.id
      });
    }

    /*
     * =========================================
     * ADMIN STATS
     * =========================================
     */

    if (
      path === "/api/admin/stats" &&
      method === "GET"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const [
        users,
        orders,
        pending,
        deposits,
        tickets
      ] =
        await Promise.all([
          env.DB.prepare(
            "SELECT COUNT(*) c FROM users"
          ).first(),

          env.DB.prepare(
            "SELECT COUNT(*) c FROM orders"
          ).first(),

          env.DB.prepare(
            "SELECT COUNT(*) c FROM orders WHERE status='pending'"
          ).first(),

          env.DB.prepare(
            "SELECT COUNT(*) c FROM deposits WHERE status='pending'"
          ).first(),

          env.DB.prepare(
            "SELECT COUNT(*) c FROM tickets WHERE status='open'"
          ).first()
        ]);

      return json({
        users:
          users?.c || 0,

        orders:
          orders?.c || 0,

        pendingOrders:
          pending?.c || 0,

        pendingDeposits:
          deposits?.c || 0,

        openTickets:
          tickets?.c || 0
      });
    }

    /*
     * =========================================
     * ADMIN CUSTOMER MANAGEMENT - LIST
     * =========================================
     */

    if (
      path === "/api/admin/customers" &&
      method === "GET"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(`
          SELECT
            id,
            name,
            email,
            balance,
            status,
            created_at
          FROM users
          ORDER BY created_at DESC
        `)
          .all();

      return json({
        customers:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN CUSTOMER BLOCK / UNBLOCK
     * =========================================
     */

    if (
      path === "/api/admin/customers/status" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const customerId =
        String(
          b.id || ""
        ).trim();

      const status =
        String(
          b.status || ""
        ).trim().toLowerCase();

      if (!customerId) {
        return json(
          {
            error:
              "Customer ID is required."
          },
          400
        );
      }

      if (
        ![
          "active",
          "blocked"
        ].includes(
          status
        )
      ) {
        return json(
          {
            error:
              "Invalid customer status."
          },
          400
        );
      }

      const customer =
        await env.DB.prepare(
          "SELECT id,status FROM users WHERE id=?"
        )
          .bind(
            customerId
          )
          .first();

      if (!customer) {
        return json(
          {
            error:
              "Customer not found."
          },
          404
        );
      }

      await env.DB.prepare(
        "UPDATE users SET status=? WHERE id=?"
      )
        .bind(
          status,
          customerId
        )
        .run();

      return json({
        ok: true,
        customer_id:
          customerId,
        status
      });
    }

    /*
     * =========================================
     * ADMIN CUSTOMER ADD / REDUCE FUNDS
     * =========================================
     */

    if (
      path === "/api/admin/customers/funds" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const customerId =
        String(
          b.id || ""
        ).trim();

      const action =
        String(
          b.action || ""
        ).trim().toLowerCase();

      const amount =
        Number(
          b.amount
        );

      if (!customerId) {
        return json(
          {
            error:
              "Customer ID is required."
          },
          400
        );
      }

      if (
        ![
          "add",
          "reduce"
        ].includes(
          action
        )
      ) {
        return json(
          {
            error:
              "Action must be add or reduce."
          },
          400
        );
      }

      if (
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        return json(
          {
            error:
              "Amount must be greater than 0."
          },
          400
        );
      }

      const customer =
        await env.DB.prepare(
          "SELECT id,name,balance,status FROM users WHERE id=?"
        )
          .bind(
            customerId
          )
          .first();

      if (!customer) {
        return json(
          {
            error:
              "Customer not found."
          },
          404
        );
      }

      const currentBalance =
        Number(
          customer.balance || 0
        );

      if (
        action === "reduce" &&
        currentBalance < amount
      ) {
        return json(
          {
            error:
              `Customer balance is only ৳${currentBalance.toFixed(2)}.`
          },
          400
        );
      }

      let result;

      if (action === "add") {
        result =
          await env.DB.prepare(
            "UPDATE users SET balance=balance+? WHERE id=?"
          )
            .bind(
              amount,
              customerId
            )
            .run();
      } else {
        result =
          await env.DB.prepare(
            "UPDATE users SET balance=balance-? WHERE id=? AND balance>=?"
          )
            .bind(
              amount,
              customerId,
              amount
            )
            .run();
      }

      if (
        !result ||
        !result.meta ||
        Number(result.meta.changes || 0) !== 1
      ) {
        return json(
          {
            error:
              "Could not update customer balance."
          },
          409
        );
      }

      const updated =
        await env.DB.prepare(
          "SELECT id,name,email,balance,status FROM users WHERE id=?"
        )
          .bind(
            customerId
          )
          .first();

      return json({
        ok: true,
        action,
        amount,
        customer:
          updated
      });
    }

    /*
     * =========================================
     * ADMIN CUSTOMER PASSWORD RESET
     * =========================================
     */

    if (
      path === "/api/admin/customers/password" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const customerId =
        String(
          b.id || ""
        ).trim();

      const newPassword =
        String(
          b.password || ""
        );

      if (!customerId) {
        return json(
          {
            error:
              "Customer ID is required."
          },
          400
        );
      }

      if (
        newPassword.length < 6
      ) {
        return json(
          {
            error:
              "New password must be at least 6 characters."
          },
          400
        );
      }

      const customer =
        await env.DB.prepare(
          "SELECT id FROM users WHERE id=?"
        )
          .bind(
            customerId
          )
          .first();

      if (!customer) {
        return json(
          {
            error:
              "Customer not found."
          },
          404
        );
      }

      const newHash =
        await hashPassword(
          newPassword
        );

      await env.DB.prepare(
        "UPDATE users SET password_hash=? WHERE id=?"
      )
        .bind(
          newHash,
          customerId
        )
        .run();

      return json({
        ok: true,
        customer_id:
          customerId,
        message:
          "Customer password updated successfully."
      });
    }

    /*
     * =========================================
     * ADMIN SERVICE MANAGEMENT - LIST
     * =========================================
     */

    if (
      path === "/api/admin/services" &&
      method === "GET"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(`
          SELECT
            id,
            category,
            name,
            description,
            price_per_1000,
            min_qty,
            max_qty,
            active,
            created_at
          FROM services
          ORDER BY category,name
        `)
          .all();

      return json({
        services:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN SERVICE MANAGEMENT - CREATE
     * =========================================
     */

    if (
      path === "/api/admin/services/create" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const category =
        String(
          b.category || ""
        ).trim();

      const name =
        String(
          b.name || ""
        ).trim();

      const description =
        String(
          b.description || ""
        ).trim();

      const price =
        Number(
          b.price_per_1000
        );

      const minQty =
        Number(
          b.min_qty
        );

      const maxQty =
        Number(
          b.max_qty
        );

      const active =
        b.active === false ||
        b.active === 0 ||
        b.active === "0"
          ? 0
          : 1;

      if (
        !category ||
        !name
      ) {
        return json(
          {
            error:
              "Category and service name are required."
          },
          400
        );
      }

      if (
        !Number.isFinite(price) ||
        price < 0
      ) {
        return json(
          {
            error:
              "Valid price is required."
          },
          400
        );
      }

      if (
        !Number.isInteger(minQty) ||
        !Number.isInteger(maxQty) ||
        minQty <= 0 ||
        maxQty < minQty
      ) {
        return json(
          {
            error:
              "Minimum and maximum quantity are invalid."
          },
          400
        );
      }

      const id =
        uid("svc");

      await env.DB.prepare(`
        INSERT INTO services
        (
          id,
          category,
          name,
          description,
          price_per_1000,
          min_qty,
          max_qty,
          active
        )
        VALUES (?,?,?,?,?,?,?,?)
      `)
        .bind(
          id,
          category,
          name,
          description,
          price,
          minQty,
          maxQty,
          active
        )
        .run();

      return json(
        {
          ok: true,
          service: {
            id,
            category,
            name,
            description,
            price_per_1000: price,
            min_qty: minQty,
            max_qty: maxQty,
            active
          }
        },
        201
      );
    }

    /*
     * =========================================
     * ADMIN SERVICE MANAGEMENT - UPDATE
     * =========================================
     */

    if (
      path === "/api/admin/services/update" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const id =
        String(
          b.id || ""
        ).trim();

      const category =
        String(
          b.category || ""
        ).trim();

      const name =
        String(
          b.name || ""
        ).trim();

      const description =
        String(
          b.description || ""
        ).trim();

      const price =
        Number(
          b.price_per_1000
        );

      const minQty =
        Number(
          b.min_qty
        );

      const maxQty =
        Number(
          b.max_qty
        );

      const active =
        b.active === false ||
        b.active === 0 ||
        b.active === "0"
          ? 0
          : 1;

      if (!id) {
        return json(
          {
            error:
              "Service ID is required."
          },
          400
        );
      }

      if (
        !category ||
        !name
      ) {
        return json(
          {
            error:
              "Category and service name are required."
          },
          400
        );
      }

      if (
        !Number.isFinite(price) ||
        price < 0
      ) {
        return json(
          {
            error:
              "Valid price is required."
          },
          400
        );
      }

      if (
        !Number.isInteger(minQty) ||
        !Number.isInteger(maxQty) ||
        minQty <= 0 ||
        maxQty < minQty
      ) {
        return json(
          {
            error:
              "Minimum and maximum quantity are invalid."
          },
          400
        );
      }

      const existing =
        await env.DB.prepare(
          "SELECT id FROM services WHERE id=?"
        )
          .bind(
            id
          )
          .first();

      if (!existing) {
        return json(
          {
            error:
              "Service not found."
          },
          404
        );
      }

      await env.DB.prepare(`
        UPDATE services
        SET
          category=?,
          name=?,
          description=?,
          price_per_1000=?,
          min_qty=?,
          max_qty=?,
          active=?
        WHERE id=?
      `)
        .bind(
          category,
          name,
          description,
          price,
          minQty,
          maxQty,
          active,
          id
        )
        .run();

      return json({
        ok: true,
        service_id:
          id
      });
    }

    /*
     * =========================================
     * ADMIN SERVICE MANAGEMENT - DEACTIVATE
     * =========================================
     */

    if (
      path === "/api/admin/services/delete" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const id =
        String(
          b.id || ""
        ).trim();

      if (!id) {
        return json(
          {
            error:
              "Service ID is required."
          },
          400
        );
      }

      const existing =
        await env.DB.prepare(
          "SELECT id FROM services WHERE id=?"
        )
          .bind(
            id
          )
          .first();

      if (!existing) {
        return json(
          {
            error:
              "Service not found."
          },
          404
        );
      }

      await env.DB.prepare(
        "UPDATE services SET active=0 WHERE id=?"
      )
        .bind(
          id
        )
        .run();

      return json({
        ok: true,
        service_id:
          id,
        active: 0
      });
    }

    /*
     * =========================================
     * ADMIN ORDERS
     * =========================================
     */

    if (
      path === "/api/admin/orders" &&
      method === "GET"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(`
          SELECT
            o.*,
            u.name AS customer,
            u.email,
            s.name AS service_name
          FROM orders o
          JOIN users u
            ON u.id=o.user_id
          JOIN services s
            ON s.id=o.service_id
          ORDER BY o.created_at DESC
        `)
          .all();

      return json({
        orders:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN UPDATE ORDER STATUS
     * =========================================
     */

    if (
      path === "/api/admin/orders/update" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const orderId =
        String(
          b.id || ""
        ).trim();

      const status =
        String(
          b.status || ""
        ).trim().toLowerCase();

      if (!orderId) {
        return json(
          {
            error:
              "Order ID is required."
          },
          400
        );
      }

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
        return json(
          {
            error:
              "Invalid order status."
          },
          400
        );
      }

      const order =
        await env.DB.prepare(
          "SELECT id FROM orders WHERE id=?"
        )
          .bind(
            orderId
          )
          .first();

      if (!order) {
        return json(
          {
            error:
              "Order not found."
          },
          404
        );
      }

      await env.DB.prepare(
        "UPDATE orders SET status=? WHERE id=?"
      )
        .bind(
          status,
          orderId
        )
        .run();

      return json({
        ok: true,
        order_id:
          orderId,
        status:
          status
      });
    }

    /*
     * =========================================
     * ADMIN DEPOSITS
     * =========================================
     */

    if (
      path === "/api/admin/deposits" &&
      method === "GET"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(`
          SELECT
            d.*,
            u.name AS customer,
            u.email
          FROM deposits d
          JOIN users u
            ON u.id=d.user_id
          ORDER BY d.created_at DESC
        `)
          .all();

      return json({
        deposits:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN SUPPORT TICKETS
     * =========================================
     */

    if (
      path === "/api/admin/tickets" &&
      method === "GET"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(`
          SELECT
            t.id,
            t.subject,
            t.message,
            t.admin_reply,
            t.status,
            t.created_at,
            u.name AS customer,
            u.email
          FROM tickets t
          JOIN users u
            ON u.id=t.user_id
          ORDER BY t.created_at DESC
        `)
          .all();

      return json({
        tickets:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN REPLY TO TICKET
     * =========================================
     */

    if (
      path ===
        "/api/admin/tickets/reply" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      if (
        !b.id ||
        !b.reply
      ) {
        return json(
          {
            error:
              "Ticket ID and reply are required."
          },
          400
        );
      }

      const ticket =
        await env.DB.prepare(
          "SELECT id FROM tickets WHERE id=?"
        )
          .bind(
            b.id
          )
          .first();

      if (!ticket) {
        return json(
          {
            error:
              "Ticket not found."
          },
          404
        );
      }

      await env.DB.prepare(
        "UPDATE tickets SET admin_reply=?,status='answered' WHERE id=?"
      )
        .bind(
          String(
            b.reply
          ).trim(),
          b.id
        )
        .run();

      return json({
        ok: true
      });
    }

    /*
     * =========================================
     * ADMIN PAYMENT SETTINGS - GET
     * =========================================
     */

    if (
      path === "/api/admin/payment-settings" &&
      method === "GET"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const rows =
        await env.DB.prepare(
          "SELECT key,value FROM settings WHERE key IN (?,?,?,?,?,?,?,?)"
        )
          .bind(
            "bkash_number",
            "nagad_number",
            "bangla_qr",
            "bank_name",
            "bank_account_name",
            "bank_account_number",
            "bank_branch",
            "bank_routing_number"
          )
          .all();

      const settings = {
        bkash_number: "",
        nagad_number: "",
        bangla_qr: "",
        bank_name: "",
        bank_account_name: "",
        bank_account_number: "",
        bank_branch: "",
        bank_routing_number: ""
      };

      for (const row of rows.results || []) {
        if (
          Object.prototype.hasOwnProperty.call(
            settings,
            row.key
          )
        ) {
          settings[row.key] =
            row.value || "";
        }
      }

      return json({
        settings
      });
    }

    /*
     * =========================================
     * ADMIN PAYMENT SETTINGS - SAVE
     * =========================================
     */

    if (
      path === "/api/admin/payment-settings" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const settings = {
        bkash_number: String(
          b.bkash_number || ""
        ).trim(),

        nagad_number: String(
          b.nagad_number || ""
        ).trim(),

        bangla_qr: String(
          b.bangla_qr || ""
        ).trim(),

        bank_name: String(
          b.bank_name || ""
        ).trim(),

        bank_account_name: String(
          b.bank_account_name || ""
        ).trim(),

        bank_account_number: String(
          b.bank_account_number || ""
        ).trim(),

        bank_branch: String(
          b.bank_branch || ""
        ).trim(),

        bank_routing_number: String(
          b.bank_routing_number || ""
        ).trim()
      };

      const statements =
        Object.entries(
          settings
        ).map(
          ([key, value]) =>
            env.DB.prepare(
              "INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)"
            ).bind(
              key,
              value
            )
        );

      await env.DB.batch(
        statements
      );

      return json({
        ok: true,
        settings
      });
    }

    /*
     * =========================================
     * ADMIN REVIEW DEPOSIT
     * =========================================
     */

    if (
      path ===
        "/api/admin/deposits/review" &&
      method === "POST"
    ) {
      if (!admin) {
        return json(
          {
            error:
              "Admin login required."
          },
          401
        );
      }

      const b =
        await readBody(request);

      const dep =
        await env.DB.prepare(
          "SELECT * FROM deposits WHERE id=? AND status='pending'"
        )
          .bind(
            b.id
          )
          .first();

      if (!dep) {
        return json(
          {
            error:
              "Pending deposit not found."
          },
          404
        );
      }

      if (
        ![
          "approved",
          "rejected"
        ].includes(
          b.status
        )
      ) {
        return json(
          {
            error:
              "Invalid status."
          },
          400
        );
      }

      if (
        b.status ===
        "approved"
      ) {
        await env.DB.batch([
          env.DB.prepare(
            "UPDATE deposits SET status='approved',reviewed_at=CURRENT_TIMESTAMP WHERE id=?"
          )
            .bind(
              dep.id
            ),

          env.DB.prepare(
            "UPDATE users SET balance=balance+? WHERE id=?"
          )
            .bind(
              dep.amount,
              dep.user_id
            )
        ]);
      } else {
        await env.DB.prepare(
          "UPDATE deposits SET status='rejected',reviewed_at=CURRENT_TIMESTAMP WHERE id=?"
        )
          .bind(
            dep.id
          )
          .run();
      }

      return json({
        ok: true
      });
    }

    /*
     * =========================================
     * STATIC FILES
     * =========================================
     */

    return env.ASSETS.fetch(
      request
    );
  }
};
