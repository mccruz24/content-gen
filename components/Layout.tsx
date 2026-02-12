import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { 
  LayoutDashboard, 
  ShoppingBag, 
  Wand2, 
  CalendarDays, 
  Image as ImageIcon, 
  Settings, 
  CreditCard,
  Instagram,
  ChevronRight,
  LogOut
} from 'lucide-react';

const SidebarSection = ({ title, children }: { title: string, children: React.ReactNode }) => (
  <div className="mb-6">
    <h3 className="px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">{title}</h3>
    <div className="space-y-0.5">
      {children}
    </div>
  </div>
);

const SidebarItem = ({ to, icon: Icon, label }: { to: string, icon: any, label: string }) => (
  <NavLink 
    to={to} 
    className={({ isActive }) => 
      `flex items-center gap-3 px-4 py-2 rounded-lg transition-all duration-200 text-sm font-medium ${
        isActive 
          ? 'bg-emerald-50 text-emerald-700' 
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`
    }
  >
    <Icon className="w-4 h-4" />
    <span>{label}</span>
  </NavLink>
);

export const Layout: React.FC = () => {
  return (
    <div className="flex min-h-screen bg-[#F3F4F6]">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 glass-sidebar z-50 flex flex-col pt-6 pb-4 hidden md:flex">
        <div className="px-6 mb-8 flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
            <Wand2 className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight text-gray-900">AutoBrand</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 custom-scrollbar">
          <SidebarSection title="Overview">
            <SidebarItem to="/app" icon={LayoutDashboard} label="Dashboard" />
            <SidebarItem to="/calendar" icon={CalendarDays} label="Schedule" />
          </SidebarSection>
          
          <SidebarSection title="Create & Manage">
            <SidebarItem to="/products" icon={ShoppingBag} label="Products" />
            <SidebarItem to="/generate" icon={Wand2} label="Generator" />
            <SidebarItem to="/library" icon={ImageIcon} label="Library" />
          </SidebarSection>

          <SidebarSection title="Settings">
            <SidebarItem to="/brand" icon={Settings} label="Brand Identity" />
            <SidebarItem to="/integrations" icon={Instagram} label="Integrations" />
            <SidebarItem to="/billing" icon={CreditCard} label="Billing" />
          </SidebarSection>
        </nav>

        <div className="mt-auto px-6 pt-4 border-t border-gray-200">
           <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-100 cursor-pointer transition-colors">
              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600">
                AB
              </div>
              <div className="flex-1 min-w-0">
                 <p className="text-sm font-medium text-gray-900 truncate">Alex Brand</p>
                 <p className="text-xs text-gray-500 truncate">Pro Plan</p>
              </div>
              <LogOut className="w-4 h-4 text-gray-400" />
           </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 w-full h-16 bg-white border-b border-gray-200 z-50 flex items-center px-4 justify-between">
         <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-emerald-600 rounded-md flex items-center justify-center">
                <Wand2 className="w-3 h-3 text-white" />
            </div>
            <span className="font-bold text-gray-900">AutoBrand</span>
         </div>
         <button className="text-gray-500 p-2">Menu</button>
      </div>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-4 md:p-8 overflow-y-auto mt-16 md:mt-0">
        <div className="max-w-7xl mx-auto">
            {/* Context Breadcrumb (Visual only) */}
            <div className="hidden md:flex items-center gap-2 text-xs text-gray-400 mb-6">
                <span>Workspace</span>
                <ChevronRight className="w-3 h-3" />
                <span className="text-gray-600 font-medium">Main</span>
            </div>
            <Outlet />
        </div>
      </main>
    </div>
  );
};