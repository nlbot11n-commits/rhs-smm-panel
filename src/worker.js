const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8"
    }
  });

const uid = (prefix = "id") =>
  `${prefix}_${crypto.randomUUID().replaceAll("-", "")}`;

/*
 * =========================================
 * BASIC HELPERS
 * =========================================
 */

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

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function absoluteUrl(request, path) {
  const url = new URL(request.url);
  return `${url.origin}${path}`;
}

function randomToken() {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`
    .replaceAll("-", "");
}

function addMinutes(minutes) {
  return new Date(
    Date.now() + minutes * 60 * 1000
  ).toISOString();
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/*
 * =========================================
 * BREVO EMAIL
 * =========================================
 */

async function sendBrevoEmail(
  env,
  {
    toEmail,
    toName = "",
    subject,
    htmlContent,
    textContent = ""
  }
) {
  const apiKey = env.BREVO_API_KEY;

  if (!apiKey) {
    return {
      ok: false,
      skipped: true,
      error: "BREVO_API_KEY is not configured."
    };
  }

  const senderEmail =
    env.BREVO_SENDER_EMAIL ||
    "Nlbot11@gmail.com";

  try {
    const response = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",
        headers: {
          "accept": "application/json",
          "api-key": apiKey,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          sender: {
            name: "RHS SMM Panel",
            email: senderEmail
          },
          to: [
            {
              email: toEmail,
              name: toName || ""
            }
          ],
          subject,
          htmlContent,
          textContent
        })
      }
    );

    const data =
      await response.json().catch(
        () => ({})
      );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error:
          data?.message ||
          `Brevo error ${response.status}`,
        data
      };
    }

    return {
      ok: true,
      data
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error?.message ||
        "Could not connect to Brevo."
    };
  }
}

/*
 * =========================================
 * MODERN EMAIL DESIGN
 * =========================================
 */

function emailShell({
  title,
  preheader = "",
  bodyHtml,
  accent = "#111827"
}) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport"
      content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
</head>

<body style="
margin:0;
padding:0;
background:#f3f4f6;
font-family:Arial,Helvetica,sans-serif;
color:#111827;
">

<div style="
display:none;
max-height:0;
overflow:hidden;
opacity:0;
">
${escapeHtml(preheader)}
</div>

<table
role="presentation"
width="100%"
cellpadding="0"
cellspacing="0"
style="background:#f3f4f6;padding:30px 12px;"
>
<tr>
<td align="center">

<table
role="presentation"
width="100%"
cellpadding="0"
cellspacing="0"
style="
max-width:620px;
background:#ffffff;
border-radius:20px;
overflow:hidden;
box-shadow:0 12px 40px rgba(0,0,0,.08);
"
>

<tr>
<td style="
padding:30px;
background:${accent};
color:#ffffff;
">

<div style="
font-size:13px;
font-weight:600;
letter-spacing:2px;
opacity:.8;
">
RHS SMM PANEL
</div>

<div style="
font-size:28px;
line-height:1.25;
font-weight:700;
margin-top:10px;
">
${escapeHtml(title)}
</div>

</td>
</tr>

<tr>
<td style="
padding:30px;
">
${bodyHtml}
</td>
</tr>

<tr>
<td style="
padding:20px 30px;
background:#f9fafb;
color:#6b7280;
font-size:12px;
line-height:1.7;
text-align:center;
">
This is an automated email from RHS SMM Panel.<br>
Please do not reply to this email.<br>
© ${new Date().getFullYear()} RHS SMM Panel
</td>
</tr>

</table>

</td>
</tr>
</table>

</body>
</html>`;
}

/*
 * =========================================
 * AUTH HELPERS
 * =========================================
 */

async function getUser(request, env) {
  const id =
    request.headers.get("x-user-id");

  if (!id) return null;

  return await env.DB.prepare(
    `SELECT
      id,
      name,
      email,
      balance,
      status,
      email_verified
     FROM users
     WHERE id=?
       AND status='active'
       AND email_verified=1`
  )
    .bind(id)
    .first();
}

async function getAdmin(request, env) {
  const id =
    request.headers.get("x-admin-id");

  if (!id) return null;

  return await env.DB.prepare(
    "SELECT id,email FROM admin_users WHERE id=?"
  )
    .bind(id)
    .first();
}

/*
 * =========================================
 * MAIN
 * =========================================
 */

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

    if (
      path === "/api/health" &&
      method === "GET"
    ) {
      return json({
        ok: true,
        name: "RHS SMM Panel",
        email_system: "Brevo"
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
      const b =
        await readBody(request);

      if (
        !b.name ||
        !b.email ||
        !b.password ||
        String(b.password).length < 6
      ) {
        return json(
          {
            error:
              "Name, email and password (6+ characters) are required."
          },
          400
        );
      }

      const name =
        String(b.name).trim();

      const email =
        String(b.email)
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

      const id =
        uid("usr");

      const passwordHash =
        await hashPassword(
          String(b.password)
        );

      const verificationToken =
        randomToken();

      const verificationExpires =
        addMinutes(30);

      await env.DB.prepare(`
        INSERT INTO users
        (
          id,
          name,
          email,
          password_hash,
          balance,
          status,
          email_verified,
          email_verification_token,
          email_verification_expires_at
        )
        VALUES (?,?,?,?,?,?,?,?,?)
      `)
        .bind(
          id,
          name,
          email,
          passwordHash,
          0,
          "active",
          0,
          verificationToken,
          verificationExpires
        )
        .run();

      const verifyUrl =
        absoluteUrl(
          request,
          `/api/auth/verify-email?token=${encodeURIComponent(
            verificationToken
          )}`
        );

      const html =
        emailShell({
          title: "Verify your email",
          preheader:
            "Complete your RHS SMM Panel registration.",
          accent: "#111827",
          bodyHtml: `
            <p style="
              margin:0 0 18px;
              font-size:16px;
              line-height:1.7;
            ">
              Hello <strong>${escapeHtml(name)}</strong>,
            </p>

            <p style="
              margin:0 0 22px;
              font-size:15px;
              line-height:1.7;
              color:#4b5563;
            ">
              Welcome to RHS SMM Panel.
              Please verify your email address to activate
              your customer account.
            </p>

            <div style="
              text-align:center;
              margin:30px 0;
            ">
              <a
                href="${verifyUrl}"
                style="
                  display:inline-block;
                  background:#111827;
                  color:#ffffff;
                  text-decoration:none;
                  padding:14px 24px;
                  border-radius:12px;
                  font-weight:700;
                  font-size:15px;
                "
              >
                Verify My Email
              </a>
            </div>

            <div style="
              background:#f3f4f6;
              border-radius:12px;
              padding:16px;
              font-size:13px;
              line-height:1.6;
              color:#6b7280;
            ">
              This verification link will expire in
              <strong>30 minutes</strong>.
            </div>

            <p style="
              margin:22px 0 0;
              font-size:12px;
              line-height:1.6;
              color:#9ca3af;
              word-break:break-all;
            ">
              If the button does not work, open:<br>
              ${escapeHtml(verifyUrl)}
            </p>
          `
        });

      const emailResult =
        await sendBrevoEmail(
          env,
          {
            toEmail: email,
            toName: name,
            subject:
              "Verify your RHS SMM Panel account",
            htmlContent: html,
            textContent:
              `Hello ${name}, verify your RHS SMM Panel account: ${verifyUrl}`
          }
        );

      if (!emailResult.ok) {
        await env.DB.prepare(
          "DELETE FROM users WHERE id=?"
        )
          .bind(id)
          .run();

        return json(
          {
            error:
              "Registration email could not be sent. Please try again later."
          },
          500
        );
      }

      return json(
        {
          ok: true,
          verification_required: true,
          message:
            "Registration successful. Please check your email and verify your account before logging in."
        },
        201
      );
    }

    /*
     * =========================================
     * VERIFY EMAIL
     * =========================================
     */

    if (
      path === "/api/auth/verify-email" &&
      method === "GET"
    ) {
      const token =
        String(
          url.searchParams.get("token") ||
          ""
        ).trim();

      if (!token) {
        return new Response(
          verificationPage(
            false,
            "Invalid verification link."
          ),
          {
            status: 400,
            headers: {
              "content-type":
                "text/html; charset=utf-8"
            }
          }
        );
      }

      const user =
        await env.DB.prepare(`
          SELECT
            id,
            name,
            email,
            email_verified,
            email_verification_expires_at
          FROM users
          WHERE email_verification_token=?
        `)
          .bind(token)
          .first();

      if (!user) {
        return new Response(
          verificationPage(
            false,
            "This verification link is invalid or has already been used."
          ),
          {
            status: 400,
            headers: {
              "content-type":
                "text/html; charset=utf-8"
            }
          }
        );
      }

      if (
        user.email_verified === 1
      ) {
        return new Response(
          verificationPage(
            true,
            "Your email is already verified. You can log in now."
          ),
          {
            status: 200,
            headers: {
              "content-type":
                "text/html; charset=utf-8"
            }
          }
        );
      }

      const expires =
        new Date(
          user.email_verification_expires_at
        ).getTime();

      if (
        !Number.isFinite(expires) ||
        Date.now() > expires
      ) {
        return new Response(
          verificationPage(
            false,
            "This verification link has expired. Please register again or request a new verification email."
          ),
          {
            status: 400,
            headers: {
              "content-type":
                "text/html; charset=utf-8"
            }
          }
        );
      }

      await env.DB.prepare(`
        UPDATE users
        SET
          email_verified=1,
          email_verification_token=NULL,
          email_verification_expires_at=NULL
        WHERE id=?
      `)
        .bind(user.id)
        .run();

      return new Response(
        verificationPage(
          true,
          "Your email has been verified successfully. You can now log in to RHS SMM Panel."
        ),
        {
          status: 200,
          headers: {
            "content-type":
              "text/html; charset=utf-8"
          }
        }
      );
    }

    /*
     * =========================================
     * RESEND VERIFICATION
     * =========================================
     */

    if (
      path === "/api/auth/resend-verification" &&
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

      if (!email) {
        return json(
          {
            error:
              "Email is required."
          },
          400
        );
      }

      const user =
        await env.DB.prepare(`
          SELECT
            id,
            name,
            email,
            email_verified
          FROM users
          WHERE email=?
        `)
          .bind(email)
          .first();

      if (
        !user ||
        Number(user.email_verified) === 1
      ) {
        return json({
          ok: true,
          message:
            "If the account requires verification, a verification email has been sent."
        });
      }

      const token =
        randomToken();

      const expires =
        addMinutes(30);

      await env.DB.prepare(`
        UPDATE users
        SET
          email_verification_token=?,
          email_verification_expires_at=?
        WHERE id=?
      `)
        .bind(
          token,
          expires,
          user.id
        )
        .run();

      const verifyUrl =
        absoluteUrl(
          request,
          `/api/auth/verify-email?token=${encodeURIComponent(
            token
          )}`
        );

      const html =
        emailShell({
          title: "Verify your email",
          preheader:
            "Your new RHS SMM Panel verification link.",
          bodyHtml: `
            <p style="font-size:16px;line-height:1.7;">
              Hello <strong>${escapeHtml(user.name)}</strong>,
            </p>

            <p style="
              font-size:15px;
              line-height:1.7;
              color:#4b5563;
            ">
              Here is your new email verification link.
            </p>

            <div style="text-align:center;margin:30px 0;">
              <a
                href="${verifyUrl}"
                style="
                  display:inline-block;
                  background:#111827;
                  color:#fff;
                  text-decoration:none;
                  padding:14px 24px;
                  border-radius:12px;
                  font-weight:700;
                "
              >
                Verify Email
              </a>
            </div>

            <p style="
              font-size:12px;
              color:#9ca3af;
              word-break:break-all;
            ">
              ${escapeHtml(verifyUrl)}
            </p>
          `
        });

      await sendBrevoEmail(
        env,
        {
          toEmail: user.email,
          toName: user.name,
          subject:
            "Your RHS SMM Panel verification link",
          htmlContent: html,
          textContent:
            `Verify your RHS SMM Panel account: ${verifyUrl}`
        }
      );

      return json({
        ok: true,
        message:
          "If the account requires verification, a verification email has been sent."
      });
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
        await env.DB.prepare(`
          SELECT
            id,
            name,
            email,
            balance,
            status,
            email_verified
          FROM users
          WHERE email=?
            AND password_hash=?
        `)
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

      if (
        user.status !== "active"
      ) {
        return json(
          {
            error:
              "Your account is blocked. Please contact support."
          },
          403
        );
      }

      if (
        Number(user.email_verified) !== 1
      ) {
        return json(
          {
            error:
              "Please verify your email before logging in.",
            verification_required: true,
            email
          },
          403
        );
      }

      return json({
        ok: true,
        user
      });
    }

    /*
     * =========================================
     * FORGOT PASSWORD
     * =========================================
     */

    if (
      path === "/api/auth/forgot-password" &&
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

      if (!email) {
        return json(
          {
            error:
              "Email is required."
          },
          400
        );
      }

      const genericMessage =
        "If a verified account exists with this email, a password reset link has been sent.";

      const user =
        await env.DB.prepare(`
          SELECT
            id,
            name,
            email,
            email_verified,
            status
          FROM users
          WHERE email=?
        `)
          .bind(email)
          .first();

      if (
        !user ||
        Number(user.email_verified) !== 1 ||
        user.status !== "active"
      ) {
        return json({
          ok: true,
          message: genericMessage
        });
      }

      const resetToken =
        randomToken();

      const resetExpires =
        addMinutes(20);

      await env.DB.prepare(`
        UPDATE users
        SET
          password_reset_token=?,
          password_reset_expires_at=?
        WHERE id=?
      `)
        .bind(
          resetToken,
          resetExpires,
          user.id
        )
        .run();

      const resetUrl =
        absoluteUrl(
          request,
          `/reset-password.html?token=${encodeURIComponent(
            resetToken
          )}`
        );

      const html =
        emailShell({
          title: "Reset your password",
          preheader:
            "A password reset was requested for your RHS SMM Panel account.",
          accent: "#111827",
          bodyHtml: `
            <p style="
              font-size:16px;
              line-height:1.7;
            ">
              Hello <strong>${escapeHtml(user.name)}</strong>,
            </p>

            <p style="
              font-size:15px;
              line-height:1.7;
              color:#4b5563;
            ">
              We received a request to reset your RHS SMM Panel
              password.
            </p>

            <div style="
              text-align:center;
              margin:30px 0;
            ">
              <a
                href="${resetUrl}"
                style="
                  display:inline-block;
                  background:#111827;
                  color:#fff;
                  text-decoration:none;
                  padding:14px 24px;
                  border-radius:12px;
                  font-weight:700;
                "
              >
                Reset My Password
              </a>
            </div>

            <div style="
              background:#fff7ed;
              border:1px solid #fed7aa;
              border-radius:12px;
              padding:15px;
              color:#9a3412;
              font-size:13px;
              line-height:1.6;
            ">
              This link expires in
              <strong>20 minutes</strong>.
              If you did not request this reset,
              you can safely ignore this email.
            </div>

            <p style="
              margin-top:22px;
              font-size:12px;
              color:#9ca3af;
              word-break:break-all;
            ">
              ${escapeHtml(resetUrl)}
            </p>
          `
        });

      await sendBrevoEmail(
        env,
        {
          toEmail: user.email,
          toName: user.name,
          subject:
            "Reset your RHS SMM Panel password",
          htmlContent: html,
          textContent:
            `Reset your RHS SMM Panel password: ${resetUrl}`
        }
      );

      return json({
        ok: true,
        message: genericMessage
      });
    }

    /*
     * =========================================
     * RESET PASSWORD
     * =========================================
     */

    if (
      path === "/api/auth/reset-password" &&
      method === "POST"
    ) {
      const b =
        await readBody(request);

      const token =
        String(
          b.token || ""
        ).trim();

      const newPassword =
        String(
          b.password || ""
        );

      if (!token) {
        return json(
          {
            error:
              "Reset token is required."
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
              "Password must be at least 6 characters."
          },
          400
        );
      }

      const user =
        await env.DB.prepare(`
          SELECT
            id,
            email,
            password_reset_expires_at
          FROM users
          WHERE password_reset_token=?
        `)
          .bind(token)
          .first();

      if (!user) {
        return json(
          {
            error:
              "Invalid or expired reset link."
          },
          400
        );
      }

      const expires =
        new Date(
          user.password_reset_expires_at
        ).getTime();

      if (
        !Number.isFinite(expires) ||
        Date.now() > expires
      ) {
        return json(
          {
            error:
              "This reset link has expired."
          },
          400
        );
      }

      const newHash =
        await hashPassword(
          newPassword
        );

      await env.DB.prepare(`
        UPDATE users
        SET
          password_hash=?,
          password_reset_token=NULL,
          password_reset_expires_at=NULL
        WHERE id=?
      `)
        .bind(
          newHash,
          user.id
        )
        .run();

      return json({
        ok: true,
        message:
          "Password reset successfully. You can now log in."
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
        await env.DB.prepare(`
          SELECT
            id,
            category,
            name,
            description,
            price_per_1000,
            min_qty,
            max_qty
          FROM services
          WHERE active=1
          ORDER BY category,name
        `).all();

      return json({
        services:
          rows.results || []
      });
    }

    /*
     * =========================================
     * CUSTOMER MUSIC
     * =========================================
     */

    if (
      path === "/api/music" &&
      method === "GET"
    ) {
      const rows =
        await env.DB.prepare(`
          SELECT
            id,
            title,
            artist,
            audio_url,
            cover_url
          FROM songs
          WHERE active=1
          ORDER BY created_at DESC
        `).all();

      return json({
        songs:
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
        await env.DB.prepare(`
          SELECT key,value
          FROM settings
          WHERE key IN (?,?,?,?,?,?,?,?)
        `)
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

      for (
        const row of rows.results || []
      ) {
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
        Number(b.quantity);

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
        !Number.isInteger(quantity) ||
        quantity < service.min_qty ||
        quantity > service.max_qty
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
        Number(user.balance) < charge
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

        env.DB.prepare(`
          INSERT INTO orders
          (
            id,
            user_id,
            service_id,
            link,
            quantity,
            charge
          )
          VALUES(?,?,?,?,?,?)
        `)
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
          order_id: orderId,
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
        Number(b.amount);

      if (
        ![
          "bKash",
          "Nagad"
        ].includes(b.method) ||
        !Number.isFinite(amount) ||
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

      await env.DB.prepare(`
        INSERT INTO deposits
        (
          id,
          user_id,
          method,
          amount,
          transaction_id
        )
        VALUES(?,?,?,?,?)
      `)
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
          deposit_id: id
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

      await env.DB.prepare(`
        INSERT INTO tickets
        (
          id,
          user_id,
          subject,
          message,
          status,
          admin_reply
        )
        VALUES(?,?,?,?,?,?)
      `)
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
          ticket_id: id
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
          .bind(user.id)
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
     * ADMIN MUSIC - LIST
     * =========================================
     */

    if (
      path === "/api/admin/music" &&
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
            title,
            artist,
            audio_url,
            cover_url,
            active,
            created_at
          FROM songs
          ORDER BY created_at DESC
        `).all();

      return json({
        songs:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN MUSIC - CREATE
     * =========================================
     */

    if (
      path === "/api/admin/music/create" &&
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

      const title =
        String(
          b.title || ""
        ).trim();

      const artist =
        String(
          b.artist || ""
        ).trim();

      const audioUrl =
        String(
          b.audio_url || ""
        ).trim();

      const coverUrl =
        String(
          b.cover_url || ""
        ).trim();

      const active =
        b.active === false ||
        b.active === 0 ||
        b.active === "0"
          ? 0
          : 1;

      if (!title) {
        return json(
          {
            error:
              "Song title is required."
          },
          400
        );
      }

      if (!audioUrl) {
        return json(
          {
            error:
              "Audio URL is required."
          },
          400
        );
      }

      const id =
        uid("song");

      await env.DB.prepare(`
        INSERT INTO songs
        (
          id,
          title,
          artist,
          audio_url,
          cover_url,
          active
        )
        VALUES(?,?,?,?,?,?)
      `)
        .bind(
          id,
          title,
          artist,
          audioUrl,
          coverUrl,
          active
        )
        .run();

      return json(
        {
          ok: true,
          song: {
            id,
            title,
            artist,
            audio_url: audioUrl,
            cover_url: coverUrl,
            active
          }
        },
        201
      );
    }

    /*
     * =========================================
     * ADMIN MUSIC - UPDATE
     * =========================================
     */

    if (
      path === "/api/admin/music/update" &&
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

      const title =
        String(
          b.title || ""
        ).trim();

      const artist =
        String(
          b.artist || ""
        ).trim();

      const audioUrl =
        String(
          b.audio_url || ""
        ).trim();

      const coverUrl =
        String(
          b.cover_url || ""
        ).trim();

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
              "Song ID is required."
          },
          400
        );
      }

      if (!title) {
        return json(
          {
            error:
              "Song title is required."
          },
          400
        );
      }

      if (!audioUrl) {
        return json(
          {
            error:
              "Audio URL is required."
          },
          400
        );
      }

      const existing =
        await env.DB.prepare(
          "SELECT id FROM songs WHERE id=?"
        )
          .bind(id)
          .first();

      if (!existing) {
        return json(
          {
            error:
              "Song not found."
          },
          404
        );
      }

      await env.DB.prepare(`
        UPDATE songs
        SET
          title=?,
          artist=?,
          audio_url=?,
          cover_url=?,
          active=?
        WHERE id=?
      `)
        .bind(
          title,
          artist,
          audioUrl,
          coverUrl,
          active,
          id
        )
        .run();

      return json({
        ok: true,
        song_id: id
      });
    }

    /*
     * =========================================
     * ADMIN MUSIC - DELETE
     * =========================================
     */

    if (
      path === "/api/admin/music/delete" &&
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
              "Song ID is required."
          },
          400
        );
      }

      const existing =
        await env.DB.prepare(
          "SELECT id FROM songs WHERE id=?"
        )
          .bind(id)
          .first();

      if (!existing) {
        return json(
          {
            error:
              "Song not found."
          },
          404
        );
      }

      await env.DB.prepare(
        "DELETE FROM songs WHERE id=?"
      )
        .bind(id)
        .run();

      return json({
        ok: true,
        song_id: id
      });
    }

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
        await env.DB.prepare(`
          SELECT
            id,
            email
          FROM admin_users
          WHERE email=?
            AND password_hash=?
        `)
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
      ] = await Promise.all([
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
        users: users?.c || 0,
        orders: orders?.c || 0,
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
     * ADMIN CUSTOMERS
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
            email_verified,
            created_at
          FROM users
          ORDER BY created_at DESC
        `).all();

      return json({
        customers:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN CUSTOMER STATUS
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
        )
          .trim()
          .toLowerCase();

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
        ].includes(status)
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
          .bind(customerId)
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
     * ADMIN CUSTOMER FUNDS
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
        )
          .trim()
          .toLowerCase();

      const amount =
        Number(b.amount);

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
        ].includes(action)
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
        await env.DB.prepare(`
          SELECT
            id,
            name,
            balance,
            status
          FROM users
          WHERE id=?
        `)
          .bind(customerId)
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
          await env.DB.prepare(`
            UPDATE users
            SET balance=balance-?
            WHERE id=?
              AND balance>=?
          `)
            .bind(
              amount,
              customerId,
              amount
            )
            .run();
      }

      if (
        !result?.meta ||
        Number(
          result.meta.changes || 0
        ) !== 1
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
        await env.DB.prepare(`
          SELECT
            id,
            name,
            email,
            balance,
            status
          FROM users
          WHERE id=?
        `)
          .bind(customerId)
          .first();

      return json({
        ok: true,
        action,
        amount,
        customer: updated
      });
    }

    /*
     * =========================================
     * ADMIN CUSTOMER PASSWORD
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
          .bind(customerId)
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
     * ADMIN SERVICES - LIST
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
        `).all();

      return json({
        services:
          rows.results || []
      });
    }

    /*
     * =========================================
     * ADMIN SERVICES - CREATE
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
        Number(b.min_qty);

      const maxQty =
        Number(b.max_qty);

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
        VALUES(?,?,?,?,?,?,?,?)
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
     * ADMIN SERVICES - UPDATE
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
        Number(b.min_qty);

      const maxQty =
        Number(b.max_qty);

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
          .bind(id)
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
        service_id: id
      });
    }

    /*
     * =========================================
     * ADMIN SERVICES - DEACTIVATE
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
          .bind(id)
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
        .bind(id)
        .run();

      return json({
        ok: true,
        service_id: id,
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
        `).all();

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
        )
          .trim()
          .toLowerCase();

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
        !allowedStatuses.includes(status)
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
          WHERE o.id=?
        `)
          .bind(orderId)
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

      const oldStatus =
        order.status;

      await env.DB.prepare(
        "UPDATE orders SET status=? WHERE id=?"
      )
        .bind(
          status,
          orderId
        )
        .run();

      if (
        status === "completed" &&
        oldStatus !== "completed" &&
        order.email
      ) {
        const html =
          emailShell({
            title: "Order completed",
            preheader:
              "Your RHS SMM Panel order has been completed.",
            accent: "#065f46",
            bodyHtml: `
              <p style="
                font-size:16px;
                line-height:1.7;
              ">
                Hello <strong>${escapeHtml(
                  order.customer
                )}</strong>,
              </p>

              <p style="
                font-size:15px;
                color:#4b5563;
                line-height:1.7;
              ">
                Your order has been successfully completed.
              </p>

              <div style="
                margin:24px 0;
                border:1px solid #e5e7eb;
                border-radius:14px;
                overflow:hidden;
              ">

                <div style="
                  padding:14px 18px;
                  background:#f9fafb;
                  font-weight:700;
                ">
                  Order Receipt
                </div>

                <div style="padding:18px;">

                  <p style="margin:8px 0;">
                    <strong>Order ID:</strong>
                    ${escapeHtml(order.id)}
                  </p>

                  <p style="margin:8px 0;">
                    <strong>Service:</strong>
                    ${escapeHtml(order.service_name)}
                  </p>

                  <p style="margin:8px 0;">
                    <strong>Quantity:</strong>
                    ${escapeHtml(order.quantity)}
                  </p>

                  <p style="
                    margin:8px 0;
                    word-break:break-all;
                  ">
                    <strong>Link:</strong>
                    ${escapeHtml(order.link)}
                  </p>

                  <p style="margin:8px 0;">
                    <strong>Charge:</strong>
                    ৳${Number(
                      order.charge || 0
                    ).toFixed(2)}
                  </p>

                  <div style="
                    margin-top:18px;
                    display:inline-block;
                    padding:8px 14px;
                    border-radius:999px;
                    background:#d1fae5;
                    color:#065f46;
                    font-weight:700;
                    font-size:13px;
                  ">
                    COMPLETED
                  </div>

                </div>
              </div>

              <p style="
                color:#6b7280;
                font-size:13px;
                line-height:1.6;
              ">
                Thank you for using RHS SMM Panel.
              </p>
            `
          });

        await sendBrevoEmail(
          env,
          {
            toEmail: order.email,
            toName: order.customer,
            subject:
              `Order ${order.id} completed — RHS SMM Panel`,
            htmlContent: html,
            textContent:
              `Your order ${order.id} has been completed.`
          }
        );
      }

      return json({
        ok: true,
        order_id: orderId,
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
        `).all();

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
        `).all();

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
      path === "/api/admin/tickets/reply" &&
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
          .bind(b.id)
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

      await env.DB.prepare(`
        UPDATE tickets
        SET
          admin_reply=?,
          status='answered'
        WHERE id=?
      `)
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
        await env.DB.prepare(`
          SELECT key,value
          FROM settings
          WHERE key IN (?,?,?,?,?,?,?,?)
        `)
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

      for (
        const row of rows.results || []
      ) {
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
        bkash_number:
          String(
            b.bkash_number || ""
          ).trim(),

        nagad_number:
          String(
            b.nagad_number || ""
          ).trim(),

        bangla_qr:
          String(
            b.bangla_qr || ""
          ).trim(),

        bank_name:
          String(
            b.bank_name || ""
          ).trim(),

        bank_account_name:
          String(
            b.bank_account_name || ""
          ).trim(),

        bank_account_number:
          String(
            b.bank_account_number || ""
          ).trim(),

        bank_branch:
          String(
            b.bank_branch || ""
          ).trim(),

        bank_routing_number:
          String(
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
            )
              .bind(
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
      path === "/api/admin/deposits/review" &&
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
        await env.DB.prepare(`
          SELECT
            d.*,
            u.name AS customer,
            u.email,
            u.balance
          FROM deposits d
          JOIN users u
            ON u.id=d.user_id
          WHERE d.id=?
            AND d.status='pending'
        `)
          .bind(b.id)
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
        ].includes(b.status)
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
        b.status === "approved"
      ) {
        await env.DB.batch([
          env.DB.prepare(`
            UPDATE deposits
            SET
              status='approved',
              reviewed_at=CURRENT_TIMESTAMP
            WHERE id=?
          `)
            .bind(dep.id),

          env.DB.prepare(
            "UPDATE users SET balance=balance+? WHERE id=?"
          )
            .bind(
              dep.amount,
              dep.user_id
            )
        ]);

        const updatedUser =
          await env.DB.prepare(`
            SELECT
              name,
              email,
              balance
            FROM users
            WHERE id=?
          `)
            .bind(dep.user_id)
            .first();

        if (
          updatedUser?.email
        ) {
          const html =
            emailShell({
              title: "Payment approved",
              preheader:
                "Your RHS SMM Panel deposit has been approved.",
              accent: "#065f46",
              bodyHtml: `
                <p style="
                  font-size:16px;
                  line-height:1.7;
                ">
                  Hello <strong>${escapeHtml(
                    updatedUser.name
                  )}</strong>,
                </p>

                <p style="
                  font-size:15px;
                  color:#4b5563;
                  line-height:1.7;
                ">
                  Your payment has been successfully
                  reviewed and approved.
                </p>

                <div style="
                  margin:24px 0;
                  border:1px solid #e5e7eb;
                  border-radius:14px;
                  overflow:hidden;
                ">

                  <div style="
                    padding:14px 18px;
                    background:#f9fafb;
                    font-weight:700;
                  ">
                    Payment Receipt
                  </div>

                  <div style="padding:18px;">

                    <p style="margin:8px 0;">
                      <strong>Deposit ID:</strong>
                      ${escapeHtml(dep.id)}
                    </p>

                    <p style="margin:8px 0;">
                      <strong>Method:</strong>
                      ${escapeHtml(dep.method)}
                    </p>

                    <p style="margin:8px 0;">
                      <strong>Amount:</strong>
                      ৳${Number(
                        dep.amount || 0
                      ).toFixed(2)}
                    </p>

                    <p style="
                      margin:8px 0;
                      word-break:break-all;
                    ">
                      <strong>Transaction ID:</strong>
                      ${escapeHtml(
                        dep.transaction_id
                      )}
                    </p>

                    <p style="margin:8px 0;">
                      <strong>New Balance:</strong>
                      ৳${Number(
                        updatedUser.balance || 0
                      ).toFixed(2)}
                    </p>

                    <div style="
                      margin-top:18px;
                      display:inline-block;
                      padding:8px 14px;
                      border-radius:999px;
                      background:#d1fae5;
                      color:#065f46;
                      font-weight:700;
                      font-size:13px;
                    ">
                      APPROVED
                    </div>

                  </div>
                </div>

                <p style="
                  color:#6b7280;
                  font-size:13px;
                  line-height:1.6;
                ">
                  Your balance has been updated.
                  Thank you for using RHS SMM Panel.
                </p>
              `
            });

          await sendBrevoEmail(
            env,
            {
              toEmail: updatedUser.email,
              toName: updatedUser.name,
              subject:
                `Payment approved — ৳${Number(
                  dep.amount || 0
                ).toFixed(2)} — RHS SMM Panel`,
              htmlContent: html,
              textContent:
                `Your deposit ${dep.id} of ৳${Number(
                  dep.amount || 0
                ).toFixed(2)} has been approved.`
            }
          );
        }
      } else {
        await env.DB.prepare(`
          UPDATE deposits
          SET
            status='rejected',
            reviewed_at=CURRENT_TIMESTAMP
          WHERE id=?
        `)
          .bind(dep.id)
          .run();
      }

      return json({
        ok: true,
        status: b.status
      });
    }

    /*
     * =========================================
     * STATIC FILES
     * =========================================
     */

    try {
      return await env.ASSETS.fetch(request);
    } catch (error) {
      console.error(
        "Static asset error:",
        error
      );

      return new Response(
        "Static asset could not be loaded.",
        {
          status: 500,
          headers: {
            "content-type":
              "text/plain; charset=utf-8"
          }
        }
      );
    }
  }
};

/*
 * =========================================
 * EMAIL VERIFICATION RESULT PAGE
 * =========================================
 */

function verificationPage(
  success,
  message
) {
  const title =
    success
      ? "Email Verified"
      : "Verification Problem";

  const icon =
    success
      ? "✓"
      : "!";

  const iconBg =
    success
      ? "#d1fae5"
      : "#fee2e2";

  const iconColor =
    success
      ? "#065f46"
      : "#991b1b";

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport"
content="width=device-width,initial-scale=1">
<title>${title} — RHS SMM Panel</title>

<style>
*{
  box-sizing:border-box;
}

body{
  margin:0;
  min-height:100vh;
  display:flex;
  align-items:center;
  justify-content:center;
  padding:20px;
  background:
    radial-gradient(
      circle at top,
      #1f2937 0,
      #111827 38%,
      #030712 100%
    );
  font-family:
    Arial,
    Helvetica,
    sans-serif;
}

.card{
  width:100%;
  max-width:460px;
  background:#fff;
  border-radius:24px;
  padding:36px 28px;
  text-align:center;
  box-shadow:
    0 25px 70px rgba(0,0,0,.35);
}

.logo{
  font-size:13px;
  font-weight:800;
  letter-spacing:3px;
  color:#6b7280;
  margin-bottom:25px;
}

.icon{
  width:70px;
  height:70px;
  margin:0 auto 22px;
  border-radius:50%;
  display:flex;
  align-items:center;
  justify-content:center;
  background:${iconBg};
  color:${iconColor};
  font-size:34px;
  font-weight:800;
}

h1{
  margin:0 0 14px;
  color:#111827;
  font-size:28px;
}

p{
  margin:0;
  color:#6b7280;
  line-height:1.7;
  font-size:15px;
}

a{
  display:inline-block;
  margin-top:26px;
  padding:13px 22px;
  border-radius:12px;
  background:#111827;
  color:#fff;
  text-decoration:none;
  font-weight:700;
}
</style>
</head>

<body>

<div class="card">

<div class="logo">
RHS SMM PANEL
</div>

<div class="icon">
${icon}
</div>

<h1>
${title}
</h1>

<p>
${escapeHtml(message)}
</p>

<a href="/">
Go to RHS SMM Panel
</a>

</div>

</body>
</html>`;
}
