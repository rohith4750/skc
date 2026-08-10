/**
 * Email Alerts System
 * Sends email notifications to all internal users for important events
 */

import { sendEmail } from "./email-server";
import { prisma } from "./prisma";
import { formatCurrency, formatDateTime, sanitizeMealLabel } from "./utils";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.skccaterers.in";

interface AlertEmailData {
  type:
    | "order_created"
    | "order_tomorrow"
    | "payment_received"
    | "low_stock"
    | "expense_created"
    | "order_updated";
  title: string;
  message: string;
  details?: Record<string, any>;
  link?: string;
  htmlContent?: string;
}

/**
 * Get all active internal users' email addresses
 */
async function getInternalUserEmails(): Promise<string[]> {
  try {
    const users = await prisma.user.findMany({
      where: {
        isActive: true,
      },
      select: {
        email: true,
      },
    });

    const emails = users
      .map((u) => u.email?.trim().toLowerCase())
      .filter(
        (email): email is string =>
          !!email && email.includes("@"),
      );

    return Array.from(new Set(emails));
  } catch (error) {
    console.error("Failed to fetch user emails:", error);
    return [];
  }
}

/**
 * Generate HTML email template for alerts
 */
function generateAlertEmailHTML(data: AlertEmailData): string {
  const typeConfig: Record<
    string,
    { emoji: string; color: string; label: string }
  > = {
    order_created: {
      emoji: "🎉",
      color: "#10b981",
      label: "New Order Created",
    },
    order_tomorrow: {
      emoji: "📅",
      color: "#3b82f6",
      label: "Tomorrow's Orders",
    },
    payment_received: {
      emoji: "💰",
      color: "#10b981",
      label: "Payment Received",
    },
    low_stock: { emoji: "⚠️", color: "#f59e0b", label: "Low Stock Alert" },
    expense_created: { emoji: "💸", color: "#ef4444", label: "New Expense" },
    order_updated: { emoji: "📝", color: "#3b82f6", label: "Order Updated" },
  };

  const config = typeConfig[data.type] || {
    emoji: "🔔",
    color: "#6b7280",
    label: "Notification",
  };

  const appUrl = APP_URL;
  const logoUrl = "https://www.skccaterers.in/images/logo.jpg";

  console.log("[Email Alert] Logo URL:", logoUrl);

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body {
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          line-height: 1.6;
          color: #1f2937;
          background: #f3f4f6;
          max-width: 600px;
          margin: 0 auto;
          padding: 24px 16px;
        }
        .container {
          background: #ffffff;
          border-radius: 16px;
          padding: 32px 24px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
          border: 1px solid #e5e7eb;
        }
        .header {
          text-align: center;
          border-bottom: 1px solid #e5e7eb;
          padding-bottom: 20px;
          margin-bottom: 24px;
        }
        .header h1 {
          margin: 0;
          font-size: 20px;
          font-weight: 700;
          color: #111827;
          letter-spacing: 0.5px;
        }
        .logo {
          width: 80px;
          height: 80px;
          margin: 0 auto 12px;
          display: block;
          border-radius: 50%;
          border: 3px solid #f3f4f6;
          object-fit: cover;
        }
        .badge-wrapper {
          text-align: center;
          margin-bottom: 16px;
        }
        .alert-badge {
          background-color: ${config.color}15;
          color: ${config.color};
          border: 1px solid ${config.color}40;
          padding: 8px 16px;
          border-radius: 9999px;
          font-size: 14px;
          font-weight: 600;
          display: inline-block;
        }
        .content {
          margin: 20px 0;
        }
        .content h2 {
          color: #111827;
          font-size: 18px;
          font-weight: 600;
          margin: 0 0 8px 0;
        }
        .content p {
          color: #4b5563;
          font-size: 14px;
          margin: 0;
        }
        .details {
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 20px;
          margin: 20px 0;
        }
        .details h3 {
          font-size: 14px;
          margin: 0 0 12px 0;
          color: #374151;
          font-weight: 600;
          border-bottom: 1px solid #e5e7eb;
          padding-bottom: 6px;
        }
        .detail-row {
          padding: 8px 0;
          border-bottom: 1px solid #f3f4f6;
          font-size: 13px;
        }
        .detail-row:last-child {
          border-bottom: none;
        }
        .detail-label {
          font-weight: 600;
          color: #4b5563;
          display: inline-block;
          width: 140px;
          vertical-align: top;
        }
        .detail-value {
          color: #111827;
          display: inline-block;
          width: calc(100% - 150px);
          word-break: break-word;
        }
        .footer {
          margin-top: 32px;
          padding-top: 20px;
          border-top: 1px solid #e5e7eb;
          font-size: 12px;
          color: #9ca3af;
          text-align: center;
        }
        .footer p {
          margin: 4px 0;
        }
        .button {
          display: inline-block;
          padding: 12px 24px;
          background: linear-gradient(135deg, #d97706 0%, #b45309 100%);
          color: #ffffff !important;
          text-decoration: none;
          border-radius: 8px;
          margin: 20px 0;
          font-weight: 600;
          font-size: 14px;
          box-shadow: 0 2px 4px rgba(217, 119, 6, 0.2);
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 10px;">
            <tr>
              <td align="center">
                <img src="${logoUrl}" alt="SKC Caterers Logo" width="80" height="80" style="display: block; border-radius: 50%; border: 3px solid #f3f4f6; max-width: 80px;" />
              </td>
            </tr>
          </table>
          <h1>SRIVATSASA & KOWNDINYA CATERERS</h1>
          <p style="margin: 5px 0 0 0; font-size: 12px; color: #6b7280;">Management System Alert</p>
        </div>

        <div class="badge-wrapper">
          <div class="alert-badge">
            ${config.emoji} ${config.label}
          </div>
        </div>

        <div class="content">
          <h2 style="font-size: 16px; margin: 0 0 10px 0;">${data.title}</h2>
          <p style="font-size: 14px;">${data.message}</p>
        </div>

        ${data.htmlContent || ""}

        ${
          data.details
            ? `
        <div class="details">
          <h3 style="font-size: 14px; margin: 0 0 10px 0;">Details:</h3>
          ${Object.entries(data.details)
            .map(
              ([key, value]) => `
            <div class="detail-row">
              <span class="detail-label">${key}</span>
              <span class="detail-value">${value}</span>
            </div>
          `,
            )
            .join("")}
        </div>
        `
            : ""
        }

        ${
          data.link
            ? `
        <div style="text-align: center; margin: 20px 0;">
          <a href="${data.link}" class="button">View Details</a>
        </div>
        `
            : ""
        }

        <div class="footer">
          <p>This is an automated notification from SKC Caterers Management System</p>
          <p style="margin: 5px 0;">📞 9866525102, 9963691393, 9390015302</p>
          <p style="margin: 5px 0;">📧 pujyasri1989cya@gmail.com</p>
        </div>
      </div>
    </body>
    </html>
  `;
}


/**
 * Send alert email to all internal users
 */
export async function sendAlertToUsers(data: AlertEmailData): Promise<void> {
  try {
    const userEmails = await getInternalUserEmails();

    if (userEmails.length === 0) {
      console.log(
        "No internal users with email addresses found. Skipping email alert.",
      );
      return;
    }

    const emailHTML = generateAlertEmailHTML(data);
    const subject = `[SKC Caterers] ${data.title}`;

    console.log(`Sending alert to ${userEmails.length} users: ${data.title}`);

    // Send email to each user
    const promises = userEmails.map((email) =>
      sendEmail({
        to: email,
        subject,
        html: emailHTML,
      }).catch((error) => {
        console.error(`Failed to send email to ${email}:`, error);
        return false;
      }),
    );

    await Promise.all(promises);
    console.log(`Alert sent to ${userEmails.length} users`);
  } catch (error) {
    console.error("Failed to send alert emails:", error);
  }
}

/**
 * Check for tomorrow's orders and send email alert
 */
export async function checkTomorrowOrders(): Promise<void> {
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    const dayAfterTomorrow = new Date(tomorrow);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1);

    // Find orders with meal dates for tomorrow
    const orders = await prisma.order.findMany({
      where: {
        status: {
          in: ["pending", "in_progress"],
        },
      },
      include: {
        customer: true,
      },
    });

    // Filter orders that have meal dates for tomorrow
    const tomorrowOrders = orders.filter((order) => {
      if (!order.mealTypeAmounts) return false;

      const mealTypeAmounts = order.mealTypeAmounts as Record<string, any>;

      return Object.values(mealTypeAmounts).some((mealData: any) => {
        if (!mealData || typeof mealData !== "object" || !mealData.date)
          return false;

        const mealDate = new Date(mealData.date);
        mealDate.setHours(0, 0, 0, 0);

        return mealDate.getTime() === tomorrow.getTime();
      });
    });

    if (tomorrowOrders.length === 0) {
      console.log("No orders for tomorrow");
      return;
    }

    // Generate order details for email
    const orderDetails: Record<string, string> = {};
    tomorrowOrders.forEach((order, index) => {
      const customerName = order.customer?.name || "Unknown";
      const mealTypeAmounts = (order.mealTypeAmounts || {}) as Record<
        string,
        any
      >;
      const mealTypeNames = Object.entries(mealTypeAmounts)
        .map(([key, data]) => {
          // If data is an object, try our new structure, fallback to key
          const label = (data as any)?.menuType || key;
          return sanitizeMealLabel(label);
        })
        .filter((v, i, a) => a.indexOf(v) === i); // Unique

      const mealTypesDisplay =
        mealTypeNames.length > 0 ? mealTypeNames.join(", ") : "N/A";

      orderDetails[`Order ${index + 1}`] =
        `${customerName} - ${mealTypesDisplay}`;
    });

    await sendAlertToUsers({
      type: "order_tomorrow",
      title: `${tomorrowOrders.length} Order(s) Scheduled for Tomorrow`,
      message: `You have ${tomorrowOrders.length} order(s) scheduled for tomorrow. Please review and prepare.`,
      details: orderDetails,
      link: `${APP_URL}/orders/history`,
    });
  } catch (error) {
    console.error("Failed to check tomorrow orders:", error);
  }
}

/**
 * Send order created notification
 */
export async function sendOrderCreatedAlert(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
      },
    });

    if (!order) return;

    const customerName = order.customer?.name || "Customer";
    const totalAmount = Number(order.totalAmount || 0);

    // Get meal types and dates
    const mealTypeAmounts = order.mealTypeAmounts as Record<string, any> | null;
    const mealTypes: string[] = [];
    const eventDates: string[] = [];

    if (mealTypeAmounts) {
      Object.entries(mealTypeAmounts).forEach(([type, data]) => {
        const rawLabel =
          (data as any)?.menuType || (data as any)?.eventName || type;
        const sanitized = sanitizeMealLabel(rawLabel);
        if (sanitized) mealTypes.push(sanitized);

        if (data && typeof data === "object" && (data as any).date) {
          eventDates.push(new Date((data as any).date).toLocaleDateString());
        }
      });
    }
    // Make unique
    const uniqueMealTypes = mealTypes.filter((v, i, a) => a.indexOf(v) === i);

    await sendAlertToUsers({
      type: "order_created",
      title: "New Order Created",
      message: `A new order has been created for ${customerName}`,
      details: {
        Customer: customerName,
        "Customer Phone": order.customer?.phone || "N/A",
        "Event Name": (order as any).eventName || "N/A",
        "Meal Types": uniqueMealTypes.join(", ") || "N/A",
        "Event Dates":
          eventDates.filter((v, i, a) => a.indexOf(v) === i).join(", ") ||
          "N/A",
        "Total Amount": formatCurrency(totalAmount),
        "Advance Paid": formatCurrency(Number(order.advancePaid || 0)),
        Balance: formatCurrency(totalAmount - Number(order.advancePaid || 0)),
      },
      link: `${APP_URL}/orders/history`,
    });
  } catch (error) {
    console.error("Failed to send order created alert:", error);
  }
}

/**
 * Send payment received notification
 */
export async function sendPaymentReceivedAlert(
  orderId: string,
  amount: number,
): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
      },
    });

    if (!order) return;

    const customerName = order.customer?.name || "Customer";

    await sendAlertToUsers({
      type: "payment_received",
      title: "Payment Received",
      message: `Payment of ${formatCurrency(amount)} received from ${customerName}`,
      details: {
        Customer: customerName,
        "Amount Received": formatCurrency(amount),
        "Total Advance": formatCurrency(Number(order.advancePaid || 0)),
        "Balance Remaining": formatCurrency(
          Number(order.totalAmount || 0) - Number(order.advancePaid || 0),
        ),
      },
      link: `${APP_URL}/bills`,
    });
  } catch (error) {
    console.error("Failed to send payment received alert:", error);
  }
}

/**
 * Send low stock notification
 */
export async function sendLowStockAlert(stockId: string): Promise<void> {
  try {
    const stock = await (prisma as any).stock.findUnique({
      where: { id: stockId },
    });

    if (!stock) return;

    await sendAlertToUsers({
      type: "low_stock",
      title: "Low Stock Alert",
      message: `${stock.name} is running low on stock`,
      details: {
        Item: stock.name,
        "Current Stock": `${stock.currentStock || 0} ${stock.unit || ""}`,
        "Minimum Required": `${stock.minimumStock || 0} ${stock.unit || ""}`,
      },
      link: `${APP_URL}/inventory`,
    });
  } catch (error) {
    console.error("Failed to send low stock alert:", error);
  }
}

/**
 * Send expense created notification
 */
export async function sendExpenseCreatedAlert(
  expenseId: string,
): Promise<void> {
  try {
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
    });

    if (!expense) return;

    await sendAlertToUsers({
      type: "expense_created",
      title: "New Expense Created",
      message: `New expense of ${formatCurrency(Number(expense.amount || 0))} for ${expense.category}`,
      details: {
        Category: expense.category || "N/A",
        Recipient: expense.recipient || "N/A",
        Amount: formatCurrency(Number(expense.amount || 0)),
        Description: expense.description || "N/A",
      },
      link: `${APP_URL}/expenses`,
    });
  } catch (error) {
    console.error("Failed to send expense created alert:", error);
  }
}

/**
 * Formats email changes into a clean, modern card-based HTML layout.
 */
function formatEmailChangesHTML(changes: string[]): string {
  if (!changes || changes.length === 0) return "";

  let amountChangeHTML = "";
  const sessionChangesHTML: string[] = [];
  const otherChanges: string[] = [];

  changes.forEach((change) => {
    // 1. Total Amount Change
    if (change.toLowerCase().includes("total amount")) {
      const match = change.match(/from\s+([^\s]+)\s+to\s+([^\s]+)/i);
      if (match && match.length >= 3) {
        const prev = match[1];
        const curr = match[2];
        const isIncrease = change.toLowerCase().includes("increased");
        const diffColor = isIncrease ? "#b45309" : "#059669";
        const diffSign = isIncrease ? "+" : "-";
        
        amountChangeHTML = `
          <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; overflow: hidden; margin-bottom: 20px; font-family: inherit;">
            <table width="100%" cellpadding="12" cellspacing="0" style="border-collapse: collapse; font-family: inherit;">
              <tr style="background-color: #fffbeb;">
                <td style="color: #6b7280; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #fef3c7; padding: 10px 12px;">Previous Total</td>
                <td style="color: #6b7280; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #fef3c7; padding: 10px 12px;">New Total</td>
                <td align="right" style="color: #6b7280; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #fef3c7; padding: 10px 12px;">Adjustment</td>
              </tr>
              <tr>
                <td style="color: #4b5563; font-size: 14px; font-weight: 600; padding: 12px;">${prev}</td>
                <td style="color: #111827; font-size: 16px; font-weight: 700; padding: 12px;">${curr}</td>
                <td align="right" style="color: ${diffColor}; font-size: 14px; font-weight: 700; padding: 12px;">${diffSign}${isIncrease ? "Increase" : "Decrease"}</td>
              </tr>
            </table>
          </div>
        `;
        return;
      }
    }

    // 2. Meal Type Update (e.g. "breakfast: 100 → 50 (-50 members, -45000.00 price)")
    const mealMatch = change.match(/^([^:]+):\s+(\d+)\s+→\s+(\d+)\s+\(([-+]\d+)\s+members,\s+([-+]\d+(?:\.\d+)?)\s+price\)/i);
    if (mealMatch) {
      const label = mealMatch[1].trim();
      const oldMembers = mealMatch[2];
      const newMembers = mealMatch[3];
      const memberDiff = mealMatch[4];
      const priceDiff = parseFloat(mealMatch[5]);
      
      const isPriceDecrease = priceDiff < 0;
      const priceColor = isPriceDecrease ? "#059669" : "#b45309";
      
      // format priceDiff currency
      const priceFormatted = (isPriceDecrease ? "-" : "+") + formatCurrency(Math.abs(priceDiff));

      sessionChangesHTML.push(`
        <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; margin-bottom: 16px; font-family: inherit;">
          <div style="background-color: #f3f4f6; padding: 8px 12px; border-bottom: 1px solid #e5e7eb; font-size: 11px; font-weight: 600; color: #4b5563; text-transform: uppercase; letter-spacing: 0.5px;">
            Catering Session Adjusted: ${label}
          </div>
          <table width="100%" cellpadding="10" cellspacing="0" style="border-collapse: collapse; font-family: inherit; font-size: 13px;">
            <tr style="border-bottom: 1px solid #f3f4f6;">
              <td style="color: #6b7280; font-weight: 500; padding: 10px 12px;">Plates / Members</td>
              <td align="right" style="color: #111827; font-weight: 600; padding: 10px 12px;">${oldMembers} → ${newMembers} (${memberDiff})</td>
            </tr>
            <tr>
              <td style="color: #6b7280; font-weight: 500; padding: 10px 12px;">Price Difference</td>
              <td align="right" style="color: ${priceColor}; font-weight: 700; padding: 10px 12px;">${priceFormatted}</td>
            </tr>
          </table>
        </div>
      `);
      return;
    }

    // 3. Added meal type (e.g. "Added meal type breakfast: 100 members (₹90,000.00)")
    const addedMatch = change.match(/^Added meal type ([^:]+):\s+(\d+)\s+members\s+\(([^)]+)\)/i);
    if (addedMatch) {
      const label = addedMatch[1].trim();
      const count = addedMatch[2];
      const amount = addedMatch[3];

      sessionChangesHTML.push(`
        <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; overflow: hidden; margin-bottom: 16px; font-family: inherit;">
          <div style="background-color: #dcfce7; padding: 8px 12px; border-bottom: 1px solid #bbf7d0; font-size: 11px; font-weight: 600; color: #166534; text-transform: uppercase; letter-spacing: 0.5px;">
            🆕 Session Added: ${label}
          </div>
          <table width="100%" cellpadding="10" cellspacing="0" style="border-collapse: collapse; font-family: inherit; font-size: 13px;">
            <tr style="border-bottom: 1px solid #e8f5e9;">
              <td style="color: #14532d; font-weight: 500; padding: 10px 12px;">Plates / Members</td>
              <td align="right" style="color: #14532d; font-weight: 700; padding: 10px 12px;">${count}</td>
            </tr>
            <tr>
              <td style="color: #14532d; font-weight: 500; padding: 10px 12px;">Amount Added</td>
              <td align="right" style="color: #166534; font-weight: 700; padding: 10px 12px;">+${amount}</td>
            </tr>
          </table>
        </div>
      `);
      return;
    }

    // 4. Removed meal type (e.g. "Removed meal type breakfast (previously 100 members, ₹90,000.00)")
    const removedMatch = change.match(/^Removed meal type ([^(]+)\s+\(previously\s+(\d+)\s+members,\s+([^)]+)\)/i);
    if (removedMatch) {
      const label = removedMatch[1].trim();
      const count = removedMatch[2];
      const amount = removedMatch[3];

      sessionChangesHTML.push(`
        <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; overflow: hidden; margin-bottom: 16px; font-family: inherit;">
          <div style="background-color: #fee2e2; padding: 8px 12px; border-bottom: 1px solid #fecaca; font-size: 11px; font-weight: 600; color: #991b1b; text-transform: uppercase; letter-spacing: 0.5px;">
            ❌ Session Removed: ${label}
          </div>
          <table width="100%" cellpadding="10" cellspacing="0" style="border-collapse: collapse; font-family: inherit; font-size: 13px;">
            <tr style="border-bottom: 1px solid #ffebee;">
              <td style="color: #7f1d1d; font-weight: 500; padding: 10px 12px;">Previous Plates</td>
              <td align="right" style="color: #7f1d1d; font-weight: 700; padding: 10px 12px;">${count}</td>
            </tr>
            <tr>
              <td style="color: #7f1d1d; font-weight: 500; padding: 10px 12px;">Amount Removed</td>
              <td align="right" style="color: #991b1b; font-weight: 700; padding: 10px 12px;">-${amount}</td>
            </tr>
          </table>
        </div>
      `);
      return;
    }

    // 5. Fallback other changes
    otherChanges.push(change);
  });

  const sessionsHTML = sessionChangesHTML.join("");

  let otherChangesHTML = "";
  if (otherChanges.length > 0) {
    const listItems = otherChanges
      .map(
        (change) => `
        <li style="margin-bottom: 8px; color: #4b5563; font-size: 13px; line-height: 1.5; font-family: inherit;">
          ${change}
        </li>
      `
      )
      .join("");

    otherChangesHTML = `
      <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin-bottom: 16px; font-family: inherit;">
        <h4 style="margin-top: 0; margin-bottom: 12px; color: #374151; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e5e7eb; padding-bottom: 6px;">Other Updates</h4>
        <ul style="padding-left: 20px; margin: 0;">
          ${listItems}
        </ul>
      </div>
    `;
  }

  return `${amountChangeHTML}${sessionsHTML}${otherChangesHTML}`;
}

/**
 * Send order updated alert to internal users
 */
export async function sendOrderUpdatedAlert(
  orderId: string,
  changes: string[],
): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true },
    });

    if (!order) return;

    const customerName = order.customer?.name || "Customer";
    const formattedChanges = formatEmailChangesHTML(changes);

    await sendAlertToUsers({
      type: "order_tomorrow", // Reuse blue calendar/update style
      title: "Order Updated",
      message: `Order for ${customerName} has been updated with significant changes.`,
      details: {
        Customer: customerName,
        "Event Name": (order as any).eventName || "N/A",
        "New Total": formatCurrency(Number(order.totalAmount || 0)),
      },
      link: `${APP_URL}/orders/history`,
      htmlContent: formattedChanges,
    });
  } catch (error) {
    console.error("Failed to send order updated alert:", error);
  }
}

/**
 * Send order update notification to customer
 */
export async function sendOrderUpdateToCustomer(
  orderId: string,
  changes: string[],
): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true },
    });

    if (!order || !order.customer?.email) return;

    const customerEmail = order.customer.email;
    const customerName = order.customer.name;

    const { generateCustomerEmailWrapper } = await import("./email-customer");

    const formattedChanges = formatEmailChangesHTML(changes);

    const content = `
      <p style="margin-bottom: 16px; font-size: 14px; color: #4b5563;">We would like to inform you that your order details have been updated as requested.</p>
      
      ${formattedChanges}
      
      <p style="margin-top: 16px; font-size: 14px; color: #4b5563;">You can view your complete updated order details, event schedule, and itemized menu online.</p>
    `;

    const html = generateCustomerEmailWrapper({
      title: "Order Update - SKC Caterers",
      greeting: `Dear ${customerName},`,
      content,
      footerNote: "Thank you for choosing SKC Caterers. We look forward to serving you!",
      ctaLabel: "View Updated Order",
      ctaLink: `${APP_URL}/public-order/${orderId}`,
    });

    await sendEmail({
      to: customerEmail,
      subject: `Order Update - SKC Caterers`,
      html: html,
    });

    console.log(`Order update email sent to customer: ${customerEmail}`);
  } catch (error) {
    console.error("Failed to send order update email to customer:", error);
  }
}

