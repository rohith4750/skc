import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { transformDecimal } from "@/lib/decimal-utils";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: {
        customer: true,
        items: {
          include: { menuItem: true },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Public share link: only return what the customer-facing page needs
    const { bill, internalNote, ...publicOrder } = order as any;
    const customer = order.customer
      ? { name: order.customer.name, phone: order.customer.phone, email: order.customer.email }
      : null;

    return NextResponse.json(transformDecimal({ ...publicOrder, customer }));
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to fetch order" },
      { status: 500 },
    );
  }
}
