"use client";
import OrderForm from '@/components/orders/OrderForm'

export default function CreateRegularOrderPage() {
    return (
        <div className="p-4 sm:p-6 lg:p-8 w-full">
            <div className="mb-8">
                <h1 className="text-3xl font-black text-gray-800">New Regular Order</h1>
                <p className="text-gray-500 mt-1">Create a new daily order, lunch pack, or prasadam entry</p>
            </div>

            <OrderForm initialOrderType="LUNCH_PACK" />
        </div>
    )
}
