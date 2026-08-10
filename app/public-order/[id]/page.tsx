"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { FaCalendarAlt, FaMapMarkerAlt, FaUtensils, FaClock, FaCheckCircle, FaMoneyBillWave, FaListUl, FaPrint } from "react-icons/fa";
import { toast } from "sonner";

interface MenuItem {
  id: string;
  name: string;
  nameTelugu?: string;
  unit?: string;
}

interface OrderItem {
  id: string;
  menuItem: MenuItem;
  quantity: number;
  mealType?: string;
  customization?: string;
}

interface OrderData {
  id: string;
  serialNumber: number;
  eventName?: string;
  eventDate?: string;
  orderType: string;
  status: string;
  totalAmount: number;
  advancePaid: number;
  remainingAmount: number;
  numberOfMembers?: number;
  mealTypeAmounts?: Record<string, any>;
  stalls?: any[];
  services?: any;
  transportCost: number;
  serviceCost: number;
  waterBottlesCost: number;
  discount: number;
  venue?: string;
  venueAddress?: string;
  customer: {
    name: string;
    phone: string;
    email: string;
  };
  items: OrderItem[];
}

export default function PublicOrderViewPage() {
  const params = useParams();
  const id = params.id as string;
  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      loadOrderDetails();
    }
  }, [id]);

  const loadOrderDetails = async () => {
    try {
      const res = await fetch(`/api/public/orders/${id}`);
      if (!res.ok) throw new Error("Order details could not be found.");
      const data = await res.json();
      setOrder(data);
    } catch (err: any) {
      toast.error(err.message || "Failed to load order details");
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(val);
  };

  const getStatusBadgeClass = (status: string) => {
    const base = "px-3 py-1 rounded-full text-xs font-bold uppercase shadow-sm ";
    switch (status?.toLowerCase()) {
      case "completed":
        return base + "bg-emerald-100 text-emerald-800 border border-emerald-200";
      case "in_progress":
        return base + "bg-blue-100 text-blue-800 border border-blue-200 animate-pulse";
      case "cancelled":
        return base + "bg-rose-100 text-rose-800 border border-rose-200";
      case "quotation":
        return base + "bg-amber-100 text-amber-800 border border-amber-200";
      default:
        return base + "bg-slate-100 text-slate-800 border border-slate-200";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <Image src="https://www.skccaterers.in/images/logo.jpg" alt="SKC Logo" width={100} height={100} className="rounded-full shadow-md mb-6" />
        <h1 className="text-xl font-bold text-slate-800">Order Not Found</h1>
        <p className="text-sm text-slate-500 mt-2">The link you followed may have expired or is incorrect.</p>
      </div>
    );
  }

  // Group items by mealType
  const groupedItems = order.items.reduce<Record<string, OrderItem[]>>((acc, item) => {
    const key = item.mealType || "Other Items";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Brand Banner */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 rounded-2xl shadow-lg p-6 sm:p-8 text-white flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl"></div>
          
          <div className="flex items-center gap-4 z-10 text-center sm:text-left flex-col sm:flex-row">
            <img
              src="https://www.skccaterers.in/images/logo.jpg"
              alt="SKC Logo"
              width={80}
              height={80}
              className="rounded-full border-2 border-white/90 shadow-md"
            />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-wide">SRIVATSASA & KOWNDINYA CATERERS</h1>
              <p className="text-xs text-amber-200 mt-1 uppercase tracking-wider font-semibold">Pure Vegetarian Catering Since 1989</p>
            </div>
          </div>
          
          <button
            onClick={() => window.print()}
            className="z-10 bg-white/10 hover:bg-white/20 text-white border border-white/20 px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            <FaPrint /> Print Order
          </button>
        </div>

        {/* Customer & Event Details */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Catering Event</h2>
            <div className="text-xl font-bold text-slate-800">{order.eventName || "Event Catering"}</div>
            
            <div className="space-y-2 text-slate-600 text-sm">
              <div className="flex items-center gap-2">
                <FaCalendarAlt className="text-amber-600" />
                <span>Event Date: <strong>{order.eventDate ? new Date(order.eventDate).toLocaleDateString("en-IN", { dateStyle: "long" }) : "N/A"}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <FaMapMarkerAlt className="text-amber-600" />
                <span>Venue: <strong>{order.venue || "N/A"}</strong> {order.venueAddress && `(${order.venueAddress})`}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 sm:border-l sm:border-slate-100 sm:pl-6">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Customer Details</h2>
            <div className="text-lg font-bold text-slate-800">{order.customer?.name}</div>
            
            <div className="space-y-2 text-slate-600 text-sm">
              <div>Phone: <strong>{order.customer?.phone}</strong></div>
              <div>Email: <strong>{order.customer?.email}</strong></div>
              <div className="mt-2">
                <span className={getStatusBadgeClass(order.status)}>
                  {order.status}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Catering Sessions */}
        {order.mealTypeAmounts && Object.keys(order.mealTypeAmounts).length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
              <FaUtensils className="text-amber-600" /> Catering Sessions
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(order.mealTypeAmounts).map(([key, data]: [string, any]) => {
                const label = data.menuType || key;
                const members = data.numberOfPlates || data.numberOfMembers || 0;
                
                return (
                  <div key={key} className="p-4 bg-slate-50 rounded-xl border border-slate-200/60 space-y-2">
                    <div className="flex justify-between items-center border-b border-slate-200/40 pb-1">
                      <span className="font-bold text-slate-700 capitalize">{label}</span>
                      <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-semibold">{data.pricingMethod || "Standard"}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
                      <div>Date: <strong className="text-slate-700">{data.date || "N/A"}</strong></div>
                      <div>Time: <strong className="text-slate-700">{data.time || "N/A"}</strong></div>
                      <div className="col-span-2">Plates/Members: <strong className="text-slate-700">{members}</strong></div>
                      {data.venue && <div className="col-span-2">Venue: <strong className="text-slate-700">{data.venue}</strong></div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Menu Items (Accordion-style per session) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <FaListUl className="text-amber-600" /> Selected Menu List
          </h2>

          <div className="space-y-4">
            {Object.entries(groupedItems).map(([mealType, items]) => (
              <div key={mealType} className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-700 uppercase tracking-wider capitalize">
                  {mealType}
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <div key={item.id} className="px-4 py-3 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-semibold text-slate-800">{item.menuItem.name}</div>
                        {item.menuItem.nameTelugu && (
                          <div className="text-xs text-slate-500">{item.menuItem.nameTelugu}</div>
                        )}
                        {item.customization && (
                          <div className="text-xs text-amber-600 font-medium mt-0.5">Note: {item.customization}</div>
                        )}
                      </div>
                      <div className="text-slate-500 font-medium">
                        Qty: {item.quantity} {item.menuItem.unit || "items"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Payment & Invoicing Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
            <FaMoneyBillWave className="text-amber-600" /> Payment & Billing Summary
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Package Amount</div>
              <div className="text-xl font-bold text-slate-800 mt-1">{formatCurrency(order.totalAmount)}</div>
            </div>
            
            <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl text-center">
              <div className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Advance Paid</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{formatCurrency(order.advancePaid)}</div>
            </div>
            
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl text-center">
              <div className="text-xs font-semibold text-rose-600 uppercase tracking-wider">Balance Due</div>
              <div className="text-xl font-bold text-rose-700 mt-1">{formatCurrency(order.remainingAmount)}</div>
            </div>
          </div>

          <div className="text-center text-xs text-slate-400 mt-4">
            For modifications or queries regarding this quote, please get in touch with our booking office.
          </div>
        </div>

      </div>
    </div>
  );
}
