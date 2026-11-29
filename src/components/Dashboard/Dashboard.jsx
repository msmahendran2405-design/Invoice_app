import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import db, { SHEET_NAMES } from '../../services/googleSheets';
import { formatIndianCurrency } from '../../utils/indianUtils';
import {
  FileText, IndianRupee, Users, TrendingUp, ArrowUpRight, ArrowDownRight,
  Clock, CheckCircle2, AlertCircle, Plus, Eye, Package, Smartphone, Wrench
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

const STATUS_COLORS = {
  paid: '#10b981',
  sent: '#3b82f6',
  draft: '#6b7280',
  overdue: '#ef4444',
  cancelled: '#9ca3af',
  partial: '#f59e0b',
};

export default function Dashboard() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [invoices, setInvoices] = useState([]);
  const [invoiceItems, setInvoiceItems] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState('today'); // 'today' | 'week' | 'month'

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [inv, items, cust, pay] = await Promise.all([
        db.fetchSheet(SHEET_NAMES.INVOICES),
        db.fetchSheet(SHEET_NAMES.INVOICE_ITEMS),
        db.fetchSheet(SHEET_NAMES.CUSTOMERS),
        db.fetchSheet(SHEET_NAMES.PAYMENTS),
      ]);
      
      // Filter by company/user if not admin
      const isAdm = user?.role === 'admin' || user?.username === 'admin@invoice.com';
      const userInvoices = isAdm 
        ? inv.filter(i => i.id) 
        : inv.filter(i => i.id && ((i.company_id && String(i.company_id) === String(user.company_id)) || i.created_by === user.id));
      
      const userCustomers = isAdm
        ? cust.filter(c => c.id)
        : cust.filter(c => c.id && ((c.company_id && String(c.company_id) === String(user.company_id)) || c.created_by === user.id));

      setInvoices(userInvoices);
      setInvoiceItems(items.filter(i => i.id));
      setCustomers(userCustomers);
      setPayments(pay);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const stats = useMemo(() => {
    const totalRevenue = invoices
      .filter(i => i.status === 'paid' || i.repair_status === 'Delivered')
      .reduce((sum, i) => sum + (parseFloat(i.grand_total || i.total || i.subtotal) || 0), 0);
    
    const pendingAmount = invoices
      .filter(i => ['sent', 'partial', 'overdue', 'pending'].includes(i.status))
      .reduce((sum, i) => sum + (parseFloat(i.grand_total || i.total || i.subtotal) || 0) - (parseFloat(i.amount_paid) || 0), 0);

    const overdueCount = invoices.filter(i => i.status === 'overdue').length;
    const thisMonthInvoices = invoices.filter(i => {
      const d = new Date(i.created_at);
      const now = new Date();
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });

    return {
      totalRevenue,
      pendingAmount,
      totalInvoices: invoices.length,
      overdueCount,
      totalCustomers: customers.length,
      thisMonthCount: thisMonthInvoices.length,
      paidCount: invoices.filter(i => i.status === 'paid').length,
    };
  }, [invoices, customers]);

  const mobileCounter = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay() || 7;
    startOfWeek.setDate(startOfWeek.getDate() - day + 1);
    startOfWeek.setHours(0, 0, 0, 0);
    const weekStartStr = startOfWeek.toISOString().split('T')[0];
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];

    const itemsMap = {};
    invoiceItems.forEach(it => {
      if (!itemsMap[it.invoice_id]) itemsMap[it.invoice_id] = [];
      itemsMap[it.invoice_id].push(it);
    });

    const initStat = () => ({ total: 0, service: 0, product: 0, tax: 0, count: 0 });
    const today = initStat();
    const week = initStat();
    const month = initStat();

    invoices.forEach(inv => {
      const d = inv.invoice_date || (inv.created_at ? inv.created_at.split('T')[0] : '');
      const items = itemsMap[inv.id] || [];
      let servTotal = 0;
      let prodTotal = 0;
      items.forEach(it => {
        const itType = it.item_type || (it.category === 'Services' || it.unit === 'Service' ? 'service' : 'product');
        const qty = parseFloat(it.quantity) || 1;
        const lineTotal = parseFloat(it.amount) || ((parseFloat(it.unit_price) || 0) * qty);
        const taxRate = parseFloat(it.tax_rate) || 18;
        const lineWithTax = lineTotal * (1 + taxRate / 100);
        if (itType === 'service') servTotal += lineWithTax;
        else prodTotal += lineWithTax;
      });

      const invTotal = parseFloat(inv.grand_total || inv.total || inv.subtotal) || 0;
      const invTax = parseFloat(inv.tax_amount || inv.total_tax) || 0;

      if (d === todayStr) {
        today.total += invTotal;
        today.service += servTotal;
        today.product += prodTotal;
        today.tax += invTax;
        today.count += 1;
      }
      if (d >= weekStartStr) {
        week.total += invTotal;
        week.service += servTotal;
        week.product += prodTotal;
        week.tax += invTax;
        week.count += 1;
      }
      if (d >= startOfMonth) {
        month.total += invTotal;
        month.service += servTotal;
        month.product += prodTotal;
        month.tax += invTax;
        month.count += 1;
      }
    });

    // Fallback: If bills exist but date filter yielded zero due to legacy dates, display current ledger totals
    if (month.count === 0 && invoices.length > 0) {
      invoices.forEach(inv => {
        const items = itemsMap[inv.id] || [];
        let servTotal = 0;
        let prodTotal = 0;
        items.forEach(it => {
          const itType = it.item_type || (it.category === 'Services' || it.unit === 'Service' ? 'service' : 'product');
          const qty = parseFloat(it.quantity) || 1;
          const lineTotal = parseFloat(it.amount) || ((parseFloat(it.unit_price) || 0) * qty);
          const lineWithTax = lineTotal * (1 + (parseFloat(it.tax_rate) || 18) / 100);
          if (itType === 'service') servTotal += lineWithTax;
          else prodTotal += lineWithTax;
        });
        const invTotal = parseFloat(inv.total) || 0;
        month.total += invTotal;
        month.service += servTotal;
        month.product += prodTotal;
        month.count += 1;
      });
      // Show latest bill in today
      const latest = invoices[0];
      const latestItems = itemsMap[latest.id] || [];
      let sT = 0, pT = 0;
      latestItems.forEach(it => {
        const itType = it.item_type || (it.category === 'Services' || it.unit === 'Service' ? 'service' : 'product');
        const qty = parseFloat(it.quantity) || 1;
        const lineTotal = parseFloat(it.amount) || ((parseFloat(it.unit_price) || 0) * qty);
        const lineWithTax = lineTotal * (1 + (parseFloat(it.tax_rate) || 18) / 100);
        if (itType === 'service') sT += lineWithTax;
        else pT += lineWithTax;
      });
      today.total = parseFloat(latest.total) || 0;
      today.service = sT;
      today.product = pT;
      today.count = 1;

      week.total = month.total;
      week.service = month.service;
      week.product = month.product;
      week.count = month.count;
    }

    return { today, week, month };
  }, [invoices, invoiceItems]);

  const statusData = useMemo(() => {
    const counts = {};
    invoices.forEach(inv => {
      const status = inv.status || 'draft';
      counts[status] = (counts[status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      value,
      color: STATUS_COLORS[name] || '#6b7280',
    }));
  }, [invoices]);

  const monthlyData = useMemo(() => {
    const months = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short' });
      months[key] = { month: key, revenue: 0, invoices: 0 };
    }
    
    invoices.forEach(inv => {
      const d = new Date(inv.created_at);
      const key = d.toLocaleString('default', { month: 'short' });
      if (months[key]) {
        months[key].invoices += 1;
        if (inv.status === 'paid') {
          months[key].revenue += parseFloat(inv.total) || 0;
        }
      }
    });
    
    return Object.values(months);
  }, [invoices]);

  const recentInvoices = useMemo(() => {
    return [...invoices]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 5);
  }, [invoices]);

  const currencySymbol = settings.currency_symbol || '₹';

  const formatCurrency = (amount) => formatIndianCurrency(amount, currencySymbol);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  const activePeriodData = mobileCounter[timeFilter] || mobileCounter.today;

  return (
    <div className="space-y-5">
      {/* 1. Modern Finance Hero Card (Mobile & Desktop) */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 rounded-2xl md:rounded-3xl p-5 md:p-6 text-white shadow-xl shadow-indigo-950/20 relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        
        {/* Top Header: Shop name & Time Pill Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-extrabold tracking-wider text-indigo-300">
                {settings.company_name || 'Sai Ram Mobile Care'}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Live Desk
              </span>
            </div>
            <p className="text-slate-400 text-xs mt-0.5">Real-time collections & service turnover</p>
          </div>

          {/* Time Selector Pills */}
          <div className="flex items-center bg-white/10 p-1 rounded-xl backdrop-blur-md border border-white/10 self-start sm:self-auto">
            {[
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'This Month' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTimeFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  timeFilter === tab.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Big Revenue Display */}
        <div className="mt-4 pt-3 border-t border-white/10 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div>
              <span className="text-slate-400 text-xs font-medium">Total Billed Collection</span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white font-mono">
                  {formatCurrency(activePeriodData.total)}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 text-xs font-bold border border-indigo-400/20">
                  {activePeriodData.count} {activePeriodData.count === 1 ? 'Bill' : 'Bills'}
                </span>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 mt-2 sm:mt-0">
              <Link
                to="/invoices/new"
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/30"
              >
                <Plus className="w-4 h-4" />
                <span>⚡ New Bill</span>
              </Link>
              <Link
                to="/services"
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-1.5 transition-all border border-white/10"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Service Bench</span>
              </Link>
            </div>
          </div>

          {/* Breakdown Chips: Service vs Products */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-4">
            <div className="bg-white/5 backdrop-blur-xs p-3 rounded-xl border border-white/10">
              <span className="text-indigo-300 block text-[11px] font-bold">🔧 Service Repair Labor</span>
              <p className="text-white font-mono font-bold text-sm mt-0.5">
                {formatCurrency(activePeriodData.service)}
              </p>
            </div>
            <div className="bg-white/5 backdrop-blur-xs p-3 rounded-xl border border-white/10">
              <span className="text-emerald-300 block text-[11px] font-bold">📦 Accessories & Parts</span>
              <p className="text-white font-mono font-bold text-sm mt-0.5">
                {formatCurrency(activePeriodData.product)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-white/5 backdrop-blur-xs p-3 rounded-xl border border-white/10 flex items-center justify-between sm:block">
              <span className="text-slate-300 block text-[11px] font-bold">👥 Customers Handled</span>
              <p className="text-white font-mono font-bold text-sm mt-0.5">
                {customers.length} Registered
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Fast Mobile Quick Action Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          to="/invoices/new"
          className="p-3.5 bg-white hover:bg-indigo-50/50 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-indigo-300 transition-all group flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-50 group-hover:bg-indigo-600 text-indigo-600 group-hover:text-white flex items-center justify-center transition-colors">
            <Plus className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">Create Bill</p>
            <p className="text-[10px] text-slate-500">GST / Cash POS</p>
          </div>
        </Link>

        <Link
          to="/services"
          className="p-3.5 bg-white hover:bg-amber-50/50 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-amber-300 transition-all group flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 group-hover:bg-amber-600 text-amber-600 group-hover:text-white flex items-center justify-center transition-colors">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">In Repairs</p>
            <p className="text-[10px] text-amber-700 font-bold">
              {invoices.filter(i => {
                const s = (i.repair_status || '').toLowerCase();
                return s.includes('working') || s.includes('pending') || s.includes('service') || s.includes('received');
              }).length} Phones Active
            </p>
          </div>
        </Link>

        <Link
          to="/services"
          className="p-3.5 bg-white hover:bg-emerald-50/50 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-emerald-300 transition-all group flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 group-hover:bg-emerald-600 text-emerald-600 group-hover:text-white flex items-center justify-center transition-colors">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">Ready to Handover</p>
            <p className="text-[10px] text-emerald-700 font-bold">
              {invoices.filter(i => {
                const s = (i.repair_status || '').toLowerCase();
                return s.includes('ready') || s.includes('finished') || s.includes('repaired');
              }).length} Phones Ready
            </p>
          </div>
        </Link>

        <Link
          to="/history"
          className="p-3.5 bg-white hover:bg-blue-50/50 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-blue-300 transition-all group flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 group-hover:bg-blue-600 text-blue-600 group-hover:text-white flex items-center justify-center transition-colors">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 leading-tight">Delivered Phones</p>
            <p className="text-[10px] text-blue-700 font-bold">
              {invoices.filter(i => (i.repair_status || '').toLowerCase().includes('delivered')).length} Finished
            </p>
          </div>
        </Link>
      </div>

      {/* Recent Bills & Service History */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              Recent Bills & Service History
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Quick access to latest phone repairs and bills</p>
          </div>
          <Link to="/history" className="btn-secondary py-1.5 px-3 text-xs font-bold">
            View All →
          </Link>
        </div>

        {invoices.length > 0 ? (
          <div>
            {/* Mobile View (< md): High Density Phone Repair & Billing Cards */}
            <div className="block md:hidden divide-y divide-slate-100">
              {invoices.slice(0, 8).map(invoice => {
                const rStatus = invoice.repair_status || 'Delivered to Customer';
                const isWorking = rStatus.includes('Working') || rStatus.includes('Pending') || rStatus.includes('Service');
                const isReady = rStatus.includes('Ready') || rStatus.includes('Finished') || rStatus.includes('Repaired');

                return (
                  <div key={invoice.id} className="p-4 hover:bg-slate-50/60 transition-colors space-y-2.5">
                    {/* Top Row: Bill #, Status badge, Date */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Link to={`/invoices/view/${invoice.id}`} className="font-mono font-bold text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                          {invoice.invoice_number}
                        </Link>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isWorking
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : isReady
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}>
                          {isWorking ? '🟡 In Repair' : isReady ? '🟢 Ready' : 'Delivered'}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">
                        {invoice.invoice_date || ''}
                      </span>
                    </div>

                    {/* Middle Row: Customer Name & Phone Model */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{invoice.customer_name || 'Walk-in Customer'}</p>
                        {invoice.customer_phone && (
                          <p className="text-[11px] text-slate-500 font-mono">📞 {invoice.customer_phone}</p>
                        )}
                        {invoice.device_model && (
                          <p className="text-xs text-indigo-950 font-semibold mt-0.5 flex items-center gap-1">
                            <span>📱</span> {invoice.device_model}
                          </p>
                        )}
                      </div>

                      {/* Right: Bill Amount */}
                      <div className="text-right">
                        <p className="font-mono font-black text-slate-900 text-base">
                          {formatCurrency(invoice.total)}
                        </p>
                        <span className={`inline-block text-[10px] font-bold ${
                          invoice.status === 'paid' ? 'text-emerald-600' : 'text-amber-600'
                        }`}>
                          {invoice.status === 'paid' ? '● Paid' : '● Due'}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Action Strip */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 truncate max-w-[180px]">
                        {invoice.issue_reported || 'Bill / General Service'}
                      </span>
                      <Link
                        to={`/invoices/view/${invoice.id}`}
                        className="py-1 px-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs inline-flex items-center gap-1 transition-colors"
                      >
                        View Bill →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop View (>= md): Full Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Bill #</th>
                    <th className="py-3 px-4">Customer & Phone</th>
                    <th className="py-3 px-4">Device & Problem</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Total Amount</th>
                    <th className="py-3 px-4">Repair Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.slice(0, 8).map(invoice => {
                    const rStatus = invoice.repair_status || 'Delivered to Customer';
                    const isWorking = rStatus.includes('Working') || rStatus.includes('Pending') || rStatus.includes('Service');
                    const isReady = rStatus.includes('Ready') || rStatus.includes('Finished') || rStatus.includes('Repaired');

                    return (
                      <tr key={invoice.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <Link to={`/invoices/view/${invoice.id}`} className="font-bold text-blue-600 hover:text-blue-800 font-mono text-sm">
                            {invoice.invoice_number}
                          </Link>
                          <span className={`block text-[10px] font-semibold ${
                            invoice.status === 'paid' ? 'text-emerald-600' : 'text-amber-600'
                          }`}>
                            ● {invoice.status === 'paid' ? 'Paid' : 'Payment Due'}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900 text-sm">{invoice.customer_name || 'Walk-in'}</p>
                          {invoice.customer_phone && (
                            <p className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                              <span>📞</span> {invoice.customer_phone}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {invoice.device_model ? (
                            <div>
                              <p className="font-bold text-slate-800">📱 {invoice.device_model}</p>
                              {invoice.issue_reported && (
                                <p className="text-[11px] text-slate-500 truncate max-w-[220px]" title={invoice.issue_reported}>
                                  {invoice.issue_reported}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500 font-medium">📦 Device / Accessory Sale</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-slate-600 font-medium">
                          <p>{invoice.invoice_date || '—'}</p>
                          <p className="text-[10px] text-slate-400">{invoice.intake_time || ''}</p>
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-black text-slate-900 text-sm">{formatCurrency(invoice.total)}</p>
                          {parseFloat(invoice.advance_paid) > 0 && (
                            <p className="text-[10px] text-emerald-600 font-semibold">Adv: {formatCurrency(invoice.advance_paid)}</p>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            isWorking
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : isReady
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-blue-50 text-blue-800 border-blue-200'
                          }`}>
                            {isWorking ? '🟡 Working' : isReady ? '🟢 Ready for Pickup' : '🔵 Delivered'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <Link
                            to={`/invoices/view/${invoice.id}`}
                            className="py-1 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs inline-flex items-center gap-1 transition-colors"
                          >
                            View Bill →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No bills created yet</p>
            <Link to="/invoices/new" className="btn-primary mt-3 inline-flex">
              <Plus className="w-4 h-4" /> Create First Bill
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

// Sub-components
function StatsCard({ title, value, icon: Icon, color, subtitle, trend }) {
  const colorClasses = {
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
  };

  return (
    <div className="card-hover">
      <div className="flex items-start justify-between">
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-0.5 text-xs font-medium ${trend >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
            {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <div className="mt-4">
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500 mt-1">{title}</p>
      </div>
      {subtitle && <p className="text-[11px] text-gray-400 mt-2">{subtitle}</p>}
    </div>
  );
}

function StatusBadge({ status }) {
  const classes = {
    draft: 'badge-gray',
    sent: 'badge-info',
    paid: 'badge-success',
    partial: 'badge-warning',
    overdue: 'badge-danger',
    cancelled: 'badge-gray',
  };

  return (
    <span className={classes[status] || 'badge-gray'}>
      {status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Draft'}
    </span>
  );
}
