import { generateId } from "@/lib/utils";
import { requireAuth } from '@/lib/require-auth'
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isNonNegativeNumber, validateEnum } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request)
  if (auth.response) return auth.response

  try {
    const { id } = await params;
    const bill = await prisma.bill.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            customer: true,
            items: {
              include: {
                menuItem: true,
              },
            },
          },
        },
      },
    });
    if (!bill)
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    return NextResponse.json(bill);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request)
  if (auth.response) return auth.response

  const { id } = await params;
  try {
    const data = await request.json();

    const existingBill = await prisma.bill.findUnique({
      where: { id },
    });

    if (!existingBill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    const totalAmount = data.totalAmount !== undefined ? parseFloat(data.totalAmount) : Number(existingBill.totalAmount);
    const paidAmount = data.paidAmount !== undefined ? parseFloat(data.paidAmount) : Number(existingBill.paidAmount);
    
    // Auto-calculate remaining and status if totalAmount or paidAmount changed
    const remainingAmount = data.remainingAmount !== undefined ? parseFloat(data.remainingAmount) : Math.max(0, totalAmount - paidAmount);
    
    // Auto-determine status if not provided or total changed
    const status = data.status || (remainingAmount <= 0 ? "paid" : (paidAmount > 0 ? "partial" : "pending"));

    const paymentMethod = data.paymentMethod || "cash";
    const paymentNotes = data.paymentNotes || "";
    const billNote =
      typeof data.billNote === "string" ? data.billNote.trim() : undefined;
    const paymentDate = data.paymentDate;

    if (!validateEnum(status, ["pending", "partial", "paid"])) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    if (
      !isNonNegativeNumber(paidAmount) ||
      !isNonNegativeNumber(remainingAmount) ||
      !isNonNegativeNumber(totalAmount)
    ) {
      return NextResponse.json({ error: "Invalid amounts" }, { status: 400 });
    }

    if (
      !validateEnum(paymentMethod, [
        "cash",
        "upi",
        "card",
        "bank_transfer",
        "other",
      ])
    ) {
      return NextResponse.json(
        { error: "Invalid payment method" },
        { status: 400 },
      );
    }

    const paymentHistory = Array.isArray(existingBill.paymentHistory)
      ? existingBill.paymentHistory
      : [];
    const deltaPaid = paidAmount - Number(existingBill.paidAmount);
    const paymentHistoryWithPayment =
      deltaPaid > 0
        ? [
            ...paymentHistory,
            {
              id: generateId(),
              amount: deltaPaid,
              totalPaid: paidAmount,
              remainingAmount,
              status,
              date: paymentDate || new Date().toISOString(),
              source: "payment",
              method: paymentMethod,
              notes: paymentNotes,
            },
          ]
        : paymentHistory;

    let updatedPaymentHistory = paymentHistoryWithPayment;
    if (billNote !== undefined) {
      const historyWithoutBillNote = updatedPaymentHistory.filter(
        (entry: any) => entry?.source !== "bill_note",
      );
      updatedPaymentHistory = billNote
        ? [
            ...historyWithoutBillNote,
            {
              id: generateId(),
              amount: 0,
              totalPaid: paidAmount,
              remainingAmount,
              status,
              date: new Date().toISOString(),
              source: "bill_note",
              method: paymentMethod,
              notes: billNote,
            },
          ]
        : historyWithoutBillNote;
    }

    const bill = await prisma.bill.update({
      where: { id },
      data: {
        totalAmount: totalAmount,
        paidAmount: paidAmount,
        advancePaid:
          Number(existingBill.advancePaid) > 0
            ? existingBill.advancePaid
            : paidAmount,
        remainingAmount: remainingAmount,
        status: status as any,
        paymentHistory: updatedPaymentHistory,
      },
    });

    const updatedBill = await prisma.bill.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            customer: true,
            items: {
              include: {
                menuItem: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(updatedBill);
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to update bill", details: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(request)
  if (auth.response) return auth.response

  try {
    const { id } = await params;

    // Find the bill first to ensure it exists
    const bill = await prisma.bill.findUnique({
      where: { id },
    });

    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    // Delete the bill
    await prisma.bill.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Bill deleted successfully" });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to delete bill", details: error.message },
      { status: 500 },
    );
  }
}
