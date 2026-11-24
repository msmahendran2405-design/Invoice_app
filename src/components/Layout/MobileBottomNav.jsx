import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  LayoutDashboard, Wrench, FileText, History, Settings,
  UserCog, Database, Plus
} from 'lucide-react';

export default function MobileBottomNav() {
  const { isAdmin } = useAuth();

  if (isAdmin) {
    return (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-slate-900/95 backdrop-blur-xl border-t border-slate-800 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl">
        <div className="flex items-center justify-around px-4 py-2 max-w-md mx-auto">
          <NavLink
            to="/users"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 px-4 rounded-xl transition-all active:scale-95 ${
                isActive ? 'text-blue-400 font-bold' : 'text-slate-400 font-medium'
              }`
            }
          >
            <UserCog className="w-5 h-5 mb-0.5" />
            <span className="text-[11px] leading-tight">Client Accounts</span>
          </NavLink>

          <NavLink
            to="/admin/database"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 px-4 rounded-xl transition-all active:scale-95 ${
                isActive ? 'text-blue-400 font-bold' : 'text-slate-400 font-medium'
              }`
            }
          >
            <Database className="w-5 h-5 mb-0.5" />
            <span className="text-[11px] leading-tight">Google Sheet DB</span>
          </NavLink>
        </div>
      </nav>
    );
  }

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-xl border-t border-slate-200/90 pb-[max(0.6rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
      <div className="flex items-center justify-around px-2 py-1 max-w-md mx-auto relative">
        {/* 1. Home */}
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all active:scale-90 ${
              isActive ? 'text-indigo-600 font-bold' : 'text-slate-500 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-lg ${isActive ? 'bg-indigo-50 text-indigo-600' : ''}`}>
                <LayoutDashboard className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-0.5 leading-none">Home</span>
            </>
          )}
        </NavLink>

        {/* 2. Customer Service */}
        <NavLink
          to="/services"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all active:scale-90 ${
              isActive ? 'text-indigo-600 font-bold' : 'text-slate-500 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-lg ${isActive ? 'bg-indigo-50 text-indigo-600' : ''}`}>
                <Wrench className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-0.5 leading-none">Service</span>
            </>
          )}
        </NavLink>

        {/* 3. Center Elevated FAB: + New Bill */}
        <div className="flex flex-col items-center -mt-6">
          <Link
            to="/invoices/new"
            className="w-13 h-13 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-indigo-700 text-white flex items-center justify-center shadow-lg shadow-indigo-600/35 border-4 border-white active:scale-90 transition-transform"
            title="Generate New Bill"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </Link>
          <span className="text-[10px] font-bold text-indigo-700 mt-1 leading-none">
            + Bill
          </span>
        </div>

        {/* 4. Bills / Invoices */}
        <NavLink
          to="/invoices"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all active:scale-90 ${
              isActive ? 'text-indigo-600 font-bold' : 'text-slate-500 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-lg ${isActive ? 'bg-indigo-50 text-indigo-600' : ''}`}>
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-0.5 leading-none">Bills</span>
            </>
          )}
        </NavLink>

        {/* 5. History */}
        <NavLink
          to="/history"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all active:scale-90 ${
              isActive ? 'text-indigo-600 font-bold' : 'text-slate-500 font-medium'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className={`p-1 rounded-lg ${isActive ? 'bg-indigo-50 text-indigo-600' : ''}`}>
                <History className="w-5 h-5" />
              </div>
              <span className="text-[10px] mt-0.5 leading-none">Records</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
