import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppState } from '../types';
import { Plus, Sparkles, LayoutTemplate } from 'lucide-react';
import { CreditWatermark } from '../components/dashboard/CreditWatermark';
import { ContentFunnel } from '../components/dashboard/ContentFunnel';
import { RecentGenerations } from '../components/dashboard/RecentGenerations';
import { PlatformHealth } from '../components/dashboard/PlatformHealth';
import { WeekStrip } from '../components/dashboard/WeekStrip';
import { useAuth } from '../context/AuthContext';

interface DashboardProps {
  state: AppState;
}

export const Dashboard: React.FC<DashboardProps> = ({ state }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Metrics Logic
  const libraryCount = state.posts.filter(p => p.status === 'Library').length;
  const scheduledCount = state.posts.filter(p => p.status === 'Scheduled').length;
  const postedCount = state.posts.filter(p => p.status === 'Posted').length;
  const generatedCount = state.posts.length;

  const funnelCounts = {
    drafts: libraryCount + 5, // Simulating ideas
    generated: generatedCount,
    scheduled: scheduledCount,
    published: postedCount
  };

  const handleGenerateForDate = (date: Date) => {
    // In a real app, pass date to generator
    navigate('/generate');
  };

  const handleQuickSchedule = (id: string) => {
    // Quick schedule logic
    console.log('Scheduling', id);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Welcome back, {user?.user_metadata?.full_name?.split(' ')[0] || 'Founder'} 👋
          </h1>
          <p className="text-gray-500 text-sm mt-1">Here's what's happening with your brand today.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/library" className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-2 transition-all shadow-sm">
            <LayoutTemplate className="w-4 h-4" />
            Library
          </Link>
          <Link to="/generate" className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-2 transition-all shadow-sm">
            <Sparkles className="w-4 h-4" />
            Create New
          </Link>
        </div>
      </div>

      {/* Row 1: High Level Health & Sync */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Usage & Funnel */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ContentFunnel counts={funnelCounts} />
            <CreditWatermark used={12} total={50} />
          </div>

          {/* Row 3: Planning */}
          <WeekStrip posts={state.posts} onAddPost={handleGenerateForDate} />
        </div>

        {/* Right: Connect & Status */}
        <div className="lg:col-span-4 flex flex-col gap-6">

          {/* Promo Card: Only show if Shopify is disconnected */}
          {!state.integrations?.shopify?.isConnected && (
            <div className="glass-panel p-6 bg-gradient-to-br from-emerald-900 to-emerald-800 text-white relative overflow-hidden">
              <div className="relative z-10">
                <h3 className="font-bold text-lg mb-2">Connect your Store</h3>
                <p className="text-emerald-100 text-sm mb-4">Sync products to unlock auto-generation.</p>
                <button className="bg-white text-emerald-900 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-emerald-50 transition-colors w-full">
                  Connect Shopify
                </button>
              </div>
              <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-emerald-500/20 rounded-full blur-2xl"></div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide">Platform Status</h3>
            <PlatformHealth
              isConnected={state.integrations?.meta?.isConnected || false}
              platform="instagram"
              lastSynced={state.integrations?.meta?.connectedAt ? new Date(state.integrations.meta.connectedAt) : undefined}
            />
            <PlatformHealth
              isConnected={state.integrations?.shopify?.isConnected || false}
              platform="shopify"
              lastSynced={state.integrations?.shopify?.connectedAt ? new Date(state.integrations.shopify.connectedAt) : undefined}
            />
          </div>
        </div>
      </div>

      {/* Row 2: Recent Content */}
      <RecentGenerations posts={state.posts.slice(0, 8)} onSchedule={handleQuickSchedule} />

    </div>
  );
};
