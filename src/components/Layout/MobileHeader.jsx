import React from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import {
  Smartphone, Plus, LogOut, ShieldCheck, User, Wrench, FileText
} from 'lucide-react';

export default function MobileHeader() {
  const { user, isAdmin, logout, currentCompany } = useAuth();
  const { settings } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const shopName = isAdmin
    ? 'Admin Licensing Hub'
    : (user?.company_name || currentCompany?.name || 'Sai Ram Mobile Care');

  const shopCity = user?.city || currentCompany?.city || 'Coimbatore';

  return (
    <header className="md:hidden bg-slate-900 text-white border-b border-slate-800 px-4 pt-3 pb-3 flex-shrink-0 z-40 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        {/* Left: Shop Avatar + Name */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/20 border border-blue-400/30">
            {isAdmin ? <ShieldCheck className="w-5 h-5 text-white" /> : <Smartphone className="w-5 h-5 text-white" />}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xs font-extrabold text-white tracking-tight truncate leading-tight">
              {shopName}
            </h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <p className="text-[10px] font-medium text-slate-300 truncate">
                {isAdmin ? 'Software Owner' : `${shopCity} • Active`}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Quick Action & Logout */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {!isAdmin && (
            <Link
              to="/invoices/new"
              className="px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 active:scale-95 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-sm transition-transform"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Bill</span>
            </Link>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="p-1.5 text-slate-400 hover:text-red-400 active:scale-90 bg-slate-800/80 rounded-lg border border-slate-700/60 transition-transform"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

