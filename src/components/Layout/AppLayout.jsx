import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileHeader from './MobileHeader';
import MobileBottomNav from './MobileBottomNav';

export default function AppLayout() {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-100/70 antialiased font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Desktop Header */}
        <div className="hidden md:block">
          <Header />
        </div>
        {/* Mobile Native App Bar */}
        <MobileHeader />

        <main className="flex-1 overflow-y-auto p-3 sm:p-6 pb-24 md:pb-6">
          <div className="max-w-7xl mx-auto w-full">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}
