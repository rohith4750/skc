import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isNonEmptyString, isNonNegativeNumber } from "@/lib/validation";
import { publishNotification } from "@/lib/notifications";
import { transformDecimal } from "@/lib/decimal-utils";
import { sendPaymentReceivedAlert } from "@/lib/email-alerts";
import { formatCurrency, generateId, sanitizeMealLabel } from "@/lib/utils";
import { requireAuth } from "@/lib/require-auth";
import { isSupervisor, redactFinancials } from "@/lib/supervisor-access";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  try {
    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: {
        customer: true,
        supervisor: true,
        items: {
          include: { menuItem: true },
        },
        bill: true,
        expenses: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const result = transformDecimal(order);
    return NextResponse.json(isSupervisor(auth.payload.role) ? redactFinancials(result) : result);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch order" },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  try {
    const data = await request.json();

    // -------- STATUS UPDATE (MOST IMPORTANT PART) --------
    if (data.status && Object.keys(data).length === 1) {
      const status = data.status;

      const result = await prisma.$transaction(async (tx) => {
        const order = await tx.order.update({
          where: { id: params.id },
          data: { status: status },
        });

        let bill = await tx.bill.findUnique({
          where: { orderId: params.id },
        });

        // Create bill ONLY when order starts or completes
        if (!bill && ["pending", "in_progress", "completed"].includes(status)) {
          const initialPaymentHistory =
            Number(order.advancePaid) > 0
              ? [
                  {
                    id: generateId(),
                    amount: order.advancePaid,
                    totalPaid: order.advancePaid,
                    remainingAmount: order.remainingAmount,
                    status:
                      Number(order.remainingAmount) > 0
                        ? Number(order.advancePaid) > 0
                          ? "partial"
                          : "pending"
                        : "paid",
                    date: order.createdAt.toISOString(),
                    source: "booking",
                    method: "cash", // Default for initial advance if not specified
                    notes: "Initial advance taken at order creation",
                  },
                ]
              : [];

          const billCreateData: any = {
            orderId: params.id,
            totalAmount: order.totalAmount,
            advancePaid: order.advancePaid,
            remainingAmount: order.remainingAmount,
            paidAmount: order.advancePaid,
            paymentHistory: initialPaymentHistory,
            status:
              Number(order.remainingAmount) > 0
                ? Number(order.advancePaid) > 0
                  ? "partial"
                  : "pending"
                : "paid",
          };

          bill = await tx.bill.create({
            data: billCreateData,
          });
        }

        // If order reverted to quotation or cancelled -> delete the bill
        if (bill && ["quotation", "cancelled"].includes(status)) {
          await tx.bill.delete({
            where: { id: bill.id },
          });
          bill = null;
        }

        // If order completed → mark bill paid
        if (bill && status === "completed") {
          bill = await tx.bill.update({
            where: { id: bill.id },
            data: {
              advancePaid: order.advancePaid, // Preserve original advance
              paidAmount: bill.totalAmount,
              remainingAmount: 0,
              status: "paid",
            },
          });

          await tx.order.update({
            where: { id: params.id },
            data: {
              advancePaid: bill.totalAmount,
              remainingAmount: 0,
            },
          });
        }

        return { order, bill };
      });

      publishNotification({
        type: "orders",
        title: "Order status updated",
        message: `Order ${params.id.slice(0, 8).toUpperCase()} · ${status}`,
        entityId: params.id,
        severity: status === "completed" ? "success" : "info",
      });

      // Fetch the updated order with all relations to return complete data
      const updatedOrderWithRelations = await prisma.order.findUnique({
        where: { id: params.id },
        include: {
          customer: true,
          supervisor: true,
          items: {
            include: {
              menuItem: true,
            },
          },
        },
      });

      return NextResponse.json({
        order: transformDecimal(updatedOrderWithRelations),
        bill: transformDecimal(result.bill),
        _billCreated: result.bill ? true : false,
        _billId: result.bill?.id,
        _billStatus: result.bill ? "created" : "none",
      });
    }

    if (!isNonEmptyString(data.customerId)) {
      return NextResponse.json(
        { error: "Customer is required" },
        { status: 400 },
      );
    }

    const totalAmount = parseFloat(data.totalAmount) || 0;
    const advancePaid = parseFloat(data.advancePaid) || 0;
    const remainingAmount = Math.max(
      0,
      parseFloat(data.remainingAmount) || totalAmount - advancePaid,
    );

    if (
      !isNonNegativeNumber(totalAmount) ||
      !isNonNegativeNumber(advancePaid) ||
      !isNonNegativeNumber(remainingAmount)
    ) {
      return NextResponse.json({ error: "Invalid amounts" }, { status: 400 });
    }
    const discount = parseFloat(data.discount) || 0;
    const transportCost = parseFloat(data.transportCost) || 0;
    const serviceCost = parseFloat(data.serviceCost) || 0;
    const waterBottlesCost = parseFloat(data.waterBottlesCost) || 0;
    const additionalPayment = parseFloat(data.additionalPayment) || 0;
    const paymentDate =
      typeof data.paymentDate === "string" && data.paymentDate.trim()
        ? data.paymentDate.trim()
        : null;
    const paymentMethod = data.paymentMethod || "cash";
    const paymentNotes = data.paymentNotes || "";

    const now = new Date();
    let paymentHistoryDateIso = now.toISOString();
    if (paymentDate) {
      if (paymentDate.includes("T")) {
        const parsed = new Date(paymentDate);
        if (!isNaN(parsed.getTime())) {
          paymentHistoryDateIso = parsed.toISOString();
        }
      } else {
        const parts = paymentDate.split("-").map(Number);
        if (parts.length === 3) {
          const dateObj = new Date(
            parts[0],
            parts[1] - 1,
            parts[2],
            now.getHours(),
            now.getMinutes(),
            now.getSeconds()
          );
          paymentHistoryDateIso = dateObj.toISOString();
        }
      }
    }

    const existingOrder = await prisma.order.findUnique({
      where: { id: params.id },
      include: { bill: true, items: true },
    });

    if (!existingOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // --- TRACK MEAL TYPE MEMBER CHANGES ---
    const oldMealTypeAmounts =
      (existingOrder.mealTypeAmounts as Record<string, any>) || {};
    const newMealTypeAmounts =
      (data.mealTypeAmounts as Record<string, any>) || {};
    const mealTypeChanges: string[] = [];
    let totalMemberPriceDifference = 0;
    let totalMembersChanged = 0;

    // Update new meal types with original values if they don't have them
    const allMealTypeKeys = Array.from(new Set([
      ...Object.keys(oldMealTypeAmounts),
      ...Object.keys(newMealTypeAmounts)
    ]));

    allMealTypeKeys.forEach((type) => {
      const oldType = oldMealTypeAmounts[type];
      const newType = newMealTypeAmounts[type];

      console.log(`[DEBUG MEAL TYPE] Key: ${type}`, {
        oldType,
        newType,
        oldTypeType: typeof oldType,
        newTypeType: typeof newType
      });

      const oldMemberCount = typeof oldType === "object"
        ? (Number(oldType?.numberOfPlates) || Number(oldType?.numberOfMembers) || 0)
        : 0;
      const newMemberCount = typeof newType === "object"
        ? (Number(newType?.numberOfPlates) || Number(newType?.numberOfMembers) || 0)
        : 0;
      const memberDiff = newMemberCount - oldMemberCount;

      const oldAmount = oldType?.amount || 0;
      const newAmount = newType?.amount || 0;
      const priceDiff = newAmount - oldAmount;

      if (newType) {
        // Keep track of the very first member count set for this meal type
        const originalMembers =
          oldType?.originalMembers || oldMemberCount || newMemberCount;
        newType.originalMembers = originalMembers;
      }

      if (memberDiff !== 0 || priceDiff !== 0) {
        const diffSign = memberDiff > 0 ? "+" : "";
        const priceSign = priceDiff > 0 ? "+" : "";

        // Resolve a human-readable label for the meal type
        const rawLabel = (newType || oldType)?.menuType || (newType || oldType)?.eventName || type;
        const label = sanitizeMealLabel(rawLabel);

        if (oldMemberCount === 0 && newMemberCount > 0) {
          mealTypeChanges.push(
            `Added meal type ${label}: ${newMemberCount} members (${formatCurrency(newAmount)})`
          );
        } else if (newMemberCount === 0 && oldMemberCount > 0) {
          mealTypeChanges.push(
            `Removed meal type ${label} (previously ${oldMemberCount} members, ${formatCurrency(oldAmount)})`
          );
        } else {
          mealTypeChanges.push(
            `${label}: ${oldMemberCount} → ${newMemberCount} (${diffSign}${memberDiff} members, ${priceSign}${priceDiff.toFixed(2)} price)`,
          );
        }
        totalMemberPriceDifference += priceDiff;
        totalMembersChanged += memberDiff;
      }
    });

    const mealTypeNotes =
      mealTypeChanges.length > 0
        ? `Changes: ${mealTypeChanges.join(" | ")}`
        : undefined;

    // --- RECALCULATE TOTAL AMOUNT AS SAFETY CHECK ---
    let recalculatedMealTypesTotal = 0;
    Object.values(newMealTypeAmounts).forEach((mt: any) => {
      recalculatedMealTypesTotal += mt.amount || 0;
    });
    const recalculatedTotal = Math.max(
      0,
      recalculatedMealTypesTotal +
        transportCost +
        serviceCost +
        waterBottlesCost +
        (data.stalls || []).reduce(
          (sum: number, s: any) => {
            let sCost = 0;
            if (s.pricingMethod === "plate-based") {
              sCost = (parseFloat(s.numberOfPlates) || 0) * (parseFloat(s.platePrice) || 0);
            } else {
              sCost = parseFloat(s.manualAmount) || parseFloat(s.cost) || 0;
            }
            return sum + sCost;
          },
          0,
        ) -
        discount,
    );

    // Use recalculated total if the provided total is 0 but we have amounts elsewhere.
    // As a final safety net, preserve existing total if both are 0 (prevents "Bill 0" bug).
    const finalTotalAmount =
      totalAmount === 0 
        ? (recalculatedTotal > 0 ? recalculatedTotal : Number(existingOrder.totalAmount || 0))
        : totalAmount;

    const finalAdvancePaid = data.status === "completed" ? finalTotalAmount : advancePaid;

    const finalRemainingAmount =
      data.status === "completed"
        ? 0
        : (totalAmount === 0 
            ? Math.max(0, finalTotalAmount - finalAdvancePaid)
            : remainingAmount);

    const orderUpdateData: any = {
      customerId: data.customerId,
      totalAmount: finalTotalAmount,
      advancePaid: finalAdvancePaid,
      remainingAmount: finalRemainingAmount,
      status: data.status || existingOrder.status,
      orderType: data.orderType || "EVENT",
      createdAt: data.createdAt ? new Date(data.createdAt) : undefined,
      eventName: data.eventName || null,
      eventDate: data.eventDate
        ? new Date(data.eventDate)
        : (() => {
            if (newMealTypeAmounts) {
              const dates = Object.values(newMealTypeAmounts)
                .map((mt: any) => mt.date)
                .filter((d) => !!d)
                .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
              if (dates.length > 0) return new Date(dates[0]);
            }
            return null;
          })(),
      services:
        data.services &&
        Array.isArray(data.services) &&
        data.services.length > 0
          ? data.services
          : null,
      numberOfMembers: data.numberOfMembers || null,
      mealTypeAmounts: newMealTypeAmounts,
      stalls:
        data.stalls && Array.isArray(data.stalls) && data.stalls.length > 0
          ? data.stalls
          : null,
      transportCost,
      serviceCost,
      waterBottlesCost: parseFloat(data.waterBottlesCost) || 0,
      discount,
      internalNote: data.internalNote || null,
    };

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: params.id },
        data: orderUpdateData,
      });

      if (Array.isArray(data.items)) {
        await tx.orderItem.deleteMany({ where: { orderId: params.id } });
        if (data.items.length > 0) {
          await tx.orderItem.createMany({
            data: data.items.map((item: any) => ({
              orderId: params.id,
              menuItemId: item.menuItemId,
              quantity: item.quantity || 1,
              mealType: item.mealType || null,
              customization: item.customization || null,
            })),
          });
        }
      }

      let bill = await tx.bill.findUnique({
        where: { orderId: params.id },
      });

      const newStatus = data.status || existingOrder.status;

      // Handle bill deletion on revert to quotation or cancelled
      if (bill && ["quotation", "cancelled"].includes(newStatus)) {
        await tx.bill.delete({
          where: { id: bill.id },
        });
        bill = null;
      }

      if (["pending", "in_progress", "completed"].includes(newStatus)) {
        if (!bill) {
          // Create new bill
          const initialPaymentHistory =
            Number(finalAdvancePaid) > 0
              ? [
                  {
                    id: generateId(),
                    amount: finalAdvancePaid,
                    totalPaid: finalAdvancePaid,
                    remainingAmount: finalRemainingAmount,
                    status:
                      Number(finalRemainingAmount) > 0
                        ? Number(finalAdvancePaid) > 0
                          ? "partial"
                          : "pending"
                        : "paid",
                    date: paymentHistoryDateIso,
                    source: "booking",
                    method: paymentMethod,
                    notes: paymentNotes || mealTypeNotes || "Initial advance taken at order creation",
                  },
                ]
              : [];

          const billCreateData: any = {
            orderId: params.id,
            totalAmount: finalTotalAmount,
            advancePaid: finalAdvancePaid,
            remainingAmount: finalRemainingAmount,
            paidAmount: finalAdvancePaid,
            paymentHistory: initialPaymentHistory,
            status:
              Number(finalRemainingAmount) > 0
                ? Number(finalAdvancePaid) > 0
                  ? "partial"
                  : "pending"
                : "paid",
          };

          bill = await tx.bill.create({
            data: billCreateData,
          });
        } else {
          // Update existing bill
          const paymentHistory = Array.isArray((bill as any).paymentHistory)
            ? (bill as any).paymentHistory
            : [];
          const historyEntries: any[] = [];
          const totalAdvanceDelta = Math.max(
            0,
            finalAdvancePaid - Number(existingOrder.advancePaid || 0),
          );
          const baseAdvanceDelta = Math.max(
            0,
            totalAdvanceDelta - additionalPayment,
          );
          const statusLabel =
            finalRemainingAmount <= 0
              ? "paid"
              : finalAdvancePaid > 0
                ? "partial"
                : "pending";

          if (baseAdvanceDelta > 0) {
            historyEntries.push({
              id: generateId(),
              amount: baseAdvanceDelta,
              totalPaid: finalAdvancePaid,
              remainingAmount: finalRemainingAmount,
              status: statusLabel,
              date: paymentHistoryDateIso,
              source:
                Number(existingOrder.advancePaid || 0) === 0
                  ? "booking"
                  : "revision",
              method: paymentMethod,
              notes: paymentNotes || mealTypeNotes || "Advance updated",
            });
          }

          if (additionalPayment > 0) {
            historyEntries.push({
              id: generateId(),
              amount: additionalPayment,
              totalPaid: finalAdvancePaid,
              remainingAmount: finalRemainingAmount,
              status: statusLabel,
              date: paymentHistoryDateIso,
              source:
                Number(existingOrder.advancePaid || 0) === 0 &&
                baseAdvanceDelta === 0
                  ? "booking"
                  : "payment",
              method: paymentMethod,
              notes: paymentNotes || mealTypeNotes || "Payment recorded",
            });
          }

          if (mealTypeChanges.length > 0) {
            if (historyEntries.length > 0) {
              const lastEntry = historyEntries[historyEntries.length - 1];
              lastEntry.membersChanged =
                totalMembersChanged !== 0 ? totalMembersChanged : undefined;
              lastEntry.totalPriceChange =
                totalMemberPriceDifference !== 0
                  ? totalMemberPriceDifference
                  : undefined;
            } else {
              historyEntries.push({
                id: generateId(),
                amount: 0,
                totalPaid: finalAdvancePaid,
                remainingAmount: finalRemainingAmount,
                status: statusLabel,
                date: new Date().toISOString(),
                source: "revision",
                method: undefined,
                notes: mealTypeNotes,
                membersChanged:
                  totalMembersChanged !== 0 ? totalMembersChanged : undefined,
                totalPriceChange:
                  totalMemberPriceDifference !== 0
                    ? totalMemberPriceDifference
                    : undefined,
              });
            }
          }

          const updatedPaymentHistory =
            historyEntries.length > 0
              ? [...paymentHistory, ...historyEntries]
              : paymentHistory;

          const billUpdateData: any = {
            totalAmount: finalTotalAmount,
            advancePaid: finalAdvancePaid,
            paidAmount: finalAdvancePaid,
            remainingAmount: finalRemainingAmount,
            status:
              finalRemainingAmount <= 0
                ? "paid"
                : finalAdvancePaid > 0
                  ? "partial"
                  : "pending",
            paymentHistory: updatedPaymentHistory,
          };

          bill = await tx.bill.update({
            where: { id: bill.id },
            data: billUpdateData,
          });
        }
      }

      return { order, bill };
    });

    const updatedOrder = await prisma.order.findUnique({
      where: { id: params.id },
      include: {
        customer: true,
        supervisor: true,
        items: {
          include: { menuItem: true },
        },
        bill: true,
      },
    });

    const customerName = updatedOrder?.customer?.name || "Customer";
    publishNotification({
      type: "orders",
      title: "Order updated",
      message: `${customerName} · Total ${totalAmount.toFixed(2)}`,
      entityId: updatedOrder?.id,
      severity: "info",
    });

    // --- CHECK FOR SIGNIFICANT CHANGES AND SEND EMAIL ALERTS ---
    const emailChanges: string[] = [];

    // 1. Check for Total Amount Change
    const oldTotalAmount = Number(existingOrder.totalAmount || 0);
    if (Math.abs(finalTotalAmount - oldTotalAmount) > 0.01) {
      const diff = finalTotalAmount - oldTotalAmount;
      const direction = diff > 0 ? "increased" : "decreased";
      emailChanges.push(
        `Total amount ${direction} from ${formatCurrency(oldTotalAmount)} to ${formatCurrency(finalTotalAmount)}`,
      );
    }

    // 2. Check for Event Name Change
    const oldEventName = existingOrder.eventName || "";
    const newEventName = data.eventName || "";
    if (oldEventName !== newEventName) {
      emailChanges.push(
        `Event name updated from "${oldEventName || "N/A"}" to "${newEventName || "N/A"}"`,
      );
    }

    // 3. Check for Event Date Change
    const oldEventDate = existingOrder.eventDate ? new Date(existingOrder.eventDate).toLocaleDateString() : "N/A";
    const newEventDate = data.eventDate ? new Date(data.eventDate).toLocaleDateString() : "N/A";
    if (oldEventDate !== newEventDate) {
      emailChanges.push(
        `Event date changed from ${oldEventDate} to ${newEventDate}`,
      );
    }

    // 4. Check for Meal Type Changes (collected in mealTypeChanges)
    if (mealTypeChanges.length > 0) {
      mealTypeChanges.forEach((change) => {
        emailChanges.push(change);
      });
    }

    // 5. Check for Items Changed (Added/Removed/Updated)
    const oldItemCount = existingOrder.items.length;
    const newItemCount =
      data.items && Array.isArray(data.items)
        ? data.items.length
        : oldItemCount;

    if (newItemCount !== oldItemCount) {
      const diff = newItemCount - oldItemCount;
      const action = diff > 0 ? "added" : "removed";
      emailChanges.push(`${Math.abs(diff)} item(s) ${action}`);
    } else if (data.items && Array.isArray(data.items)) {
      const oldItemIds = existingOrder.items.map(i => i.menuItemId).sort().join(',');
      const newItemIds = data.items.map((i: any) => i.menuItemId).sort().join(',');
      if (oldItemIds !== newItemIds) {
        emailChanges.push("Menu items updated");
      }
    }

    // If there are significant changes, send emails
    if (emailChanges.length > 0 && updatedOrder?.id) {
      const { sendOrderUpdatedAlert, sendOrderUpdateToCustomer } =
        await import("@/lib/email-alerts");

      // Send to Internal Users
      sendOrderUpdatedAlert(updatedOrder.id, emailChanges).catch((error) => {
        console.error(
          "Failed to send order updated alert to internal users:",
          error,
        );
      });

      // Send to Customer
      sendOrderUpdateToCustomer(updatedOrder.id, emailChanges).catch(
        (error) => {
          console.error(
            "Failed to send order update email to customer:",
            error,
          );
        },
      );
    }

    const totalAdvanceDelta = Math.max(
      0,
      advancePaid - Number(existingOrder.advancePaid || 0),
    );
    if (totalAdvanceDelta > 0) {
      publishNotification({
        type: "payments",
        title: "Payment received",
        message: `${customerName} · ${totalAdvanceDelta.toFixed(2)}`,
        entityId: updatedOrder?.id,
        severity: "success",
      });

      // Send payment received email alert to all users
      if (updatedOrder?.id) {
        sendPaymentReceivedAlert(updatedOrder.id, totalAdvanceDelta).catch(
          (error) => {
            console.error(
              "Failed to send payment received email alert:",
              error,
            );
          },
        );
      }
    }

    return NextResponse.json({
      order: transformDecimal(updatedOrder),
      bill: transformDecimal(result.bill),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to update order", details: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  try {
    const orderId = params.id;

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.bill.deleteMany({ where: { orderId } });
      await tx.order.delete({ where: { id: orderId } });
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to delete order", details: error.message },
      { status: 500 },
    );
  }
}
