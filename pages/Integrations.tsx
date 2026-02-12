import React, { useState, useEffect } from 'react';
import { AppState } from '../types';
import { Check, X, Loader2, ShoppingBag, Facebook, Instagram, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { startShopifyAuth, startMetaAuth, disconnectIntegration, fetchIntegrationStatus } from '../services/integrations';
import { useOAuthCallback } from '../hooks/useOAuthCallback';

interface IntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  platform: 'shopify' | 'meta';
}

const IntegrationModal: React.FC<IntegrationModalProps> = ({ isOpen, onClose, platform }) => {
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleConnect = async () => {
    setIsLoading(true);
    setError(null);

    try {
      let authUrl: string;
      if (platform === 'shopify') {
        if (!inputValue.trim()) return;
        authUrl = await startShopifyAuth(inputValue.trim());
      } else {
        authUrl = await startMetaAuth();
      }
      // Redirect to the OAuth provider
      window.location.href = authUrl;
    } catch (err: any) {
      setError(err.message || 'Failed to start authentication');
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm transition-opacity" onClick={onClose} />

      <div className="relative bg-white w-full max-w-md rounded-xl shadow-xl overflow-hidden animate-fade-in-up border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
           <h3 className="font-semibold text-gray-900">Connect {platform === 'shopify' ? 'Shopify' : 'Meta'}</h3>
           <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-6">
          <div className="space-y-4">
            {platform === 'shopify' ? (
              <>
                <div className="flex justify-center mb-4">
                   <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
                      <ShoppingBag className="w-8 h-8 text-emerald-600" />
                   </div>
                </div>
                <p className="text-sm text-gray-600 text-center mb-4">
                  Enter your Shopify store URL to install the AutoBrand app. You will be redirected to Shopify to approve permissions.
                </p>
                <div>
                   <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">Store URL</label>
                   <div className="flex rounded-lg shadow-sm">
                     <input
                       type="text"
                       placeholder="my-store"
                       className="flex-1 min-w-0 block w-full px-3 py-2 rounded-l-lg border border-gray-300 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                       value={inputValue}
                       onChange={(e) => setInputValue(e.target.value)}
                       onKeyDown={(e) => e.key === 'Enter' && inputValue.trim() && handleConnect()}
                     />
                     <span className="inline-flex items-center px-3 rounded-r-lg border border-l-0 border-gray-300 bg-gray-50 text-gray-500 sm:text-sm">
                       .myshopify.com
                     </span>
                   </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-center mb-4">
                   <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                      <Facebook className="w-8 h-8 text-blue-600" />
                   </div>
                </div>
                <p className="text-sm text-gray-600 text-center mb-4">
                  Connect your Facebook account to sync your Instagram Business profiles and publish content automatically.
                </p>
                <div className="bg-blue-50 border border-blue-100 p-3 rounded-lg flex gap-3 items-start">
                   <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                   <p className="text-xs text-blue-800">We only request permission to publish posts and read basic profile info. We will never post without your approval.</p>
                </div>
                <div className="bg-amber-50 border border-amber-100 p-3 rounded-lg flex gap-3 items-start">
                   <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                   <p className="text-xs text-amber-800">Your Instagram account must be a Business or Creator account linked to a Facebook Page.</p>
                </div>
              </>
            )}

            {error && (
              <div className="bg-red-50 border border-red-100 p-3 rounded-lg flex gap-3 items-start">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-red-800">{error}</p>
              </div>
            )}

            <button
               onClick={handleConnect}
               disabled={isLoading || (platform === 'shopify' && !inputValue.trim())}
               className={`w-full py-2.5 rounded-lg font-medium text-sm text-white flex items-center justify-center gap-2 transition-all shadow-sm
                 ${platform === 'shopify'
                   ? 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300'
                   : 'bg-[#1877F2] hover:bg-[#166fe5] disabled:bg-blue-300'
                 }`}
            >
               {isLoading ? (
                 <>
                   <Loader2 className="w-4 h-4 animate-spin" />
                   Redirecting...
                 </>
               ) : (
                 platform === 'shopify' ? 'Install App' : 'Continue with Facebook'
               )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const Integrations: React.FC<{ state: AppState }> = ({ state }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [activePlatform, setActivePlatform] = useState<'shopify' | 'meta' | null>(null);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const oauthResult = useOAuthCallback();

  // Handle OAuth callback result
  useEffect(() => {
    if (oauthResult.status === 'success' && oauthResult.platform) {
      setToast({ type: 'success', message: `${oauthResult.platform === 'shopify' ? 'Shopify' : 'Meta'} connected successfully!` });
      // Refresh integration status from DB
      fetchIntegrationStatus().then((status) => {
        state.updateIntegration('shopify', status.shopify);
        state.updateIntegration('meta', status.meta);
      });
    } else if (oauthResult.status === 'error' && oauthResult.platform) {
      setToast({ type: 'error', message: oauthResult.message || 'Connection failed. Please try again.' });
    }
  }, [oauthResult.status]);

  // Load integration status from DB on mount
  useEffect(() => {
    fetchIntegrationStatus().then((status) => {
      state.updateIntegration('shopify', status.shopify);
      state.updateIntegration('meta', status.meta);
    }).catch(() => {
      // Silent fail — state stays as-is
    });
  }, []);

  // Auto-dismiss toast
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const openModal = (platform: 'shopify' | 'meta') => {
    setActivePlatform(platform);
    setModalOpen(true);
  };

  const handleDisconnect = async (platform: 'shopify' | 'meta') => {
    if (!confirm('Are you sure you want to disconnect? This will stop auto-syncing and revoke access.')) return;

    setDisconnecting(platform);
    try {
      await disconnectIntegration(platform);
      state.updateIntegration(platform, { isConnected: false, accountName: undefined, connectedAt: undefined });
      setToast({ type: 'success', message: `${platform === 'shopify' ? 'Shopify' : 'Meta'} disconnected.` });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message || 'Failed to disconnect.' });
    } finally {
      setDisconnecting(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      {/* Toast notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[200] flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border animate-fade-in ${
          toast.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success'
            ? <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            : <AlertCircle className="w-5 h-5 text-red-600" />
          }
          <p className="text-sm font-medium">{toast.message}</p>
          <button onClick={() => setToast(null)} className="ml-2 p-1 hover:bg-black/5 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex justify-between items-end">
         <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Integrations</h1>
            <p className="text-gray-500 mt-1 text-sm">Manage your connections to external platforms and tools.</p>
         </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Shopify Card */}
        <div className="glass-panel p-6 flex flex-col h-full relative overflow-hidden group">
           <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#95BF47]/10 rounded-xl flex items-center justify-center border border-[#95BF47]/20">
                      <ShoppingBag className="w-6 h-6 text-[#95BF47]" />
                  </div>
                  <div>
                      <h3 className="font-bold text-gray-900">Shopify</h3>
                      <p className="text-xs text-gray-500">E-commerce Source</p>
                  </div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  state.integrations.shopify.isConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-gray-100 text-gray-500 border-gray-200'
              }`}>
                  {state.integrations.shopify.isConnected ? 'Connected' : 'Disconnected'}
              </span>
           </div>

           <p className="text-sm text-gray-600 mb-8 flex-1 leading-relaxed">
             Sync products, inventory, and variants directly from your store. We automatically pull high-res images and descriptions.
           </p>

           <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              {state.integrations.shopify.isConnected ? (
                 <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                    <span className="text-sm font-medium text-gray-700 truncate max-w-[150px]">
                        {state.integrations.shopify.accountName}
                    </span>
                 </div>
              ) : (
                 <span className="text-xs text-gray-400">Not connected</span>
              )}

              <button
                 onClick={() => state.integrations.shopify.isConnected ? handleDisconnect('shopify') : openModal('shopify')}
                 disabled={disconnecting === 'shopify'}
                 className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                    state.integrations.shopify.isConnected
                    ? 'text-gray-600 hover:text-red-600 hover:bg-red-50'
                    : 'bg-gray-900 text-white hover:bg-gray-800 shadow-sm'
                 }`}
              >
                 {disconnecting === 'shopify' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                 {state.integrations.shopify.isConnected ? 'Disconnect' : 'Connect Store'}
              </button>
           </div>
        </div>

        {/* Meta Card */}
        <div className="glass-panel p-6 flex flex-col h-full relative overflow-hidden group">
           <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#1877F2]/10 rounded-xl flex items-center justify-center border border-[#1877F2]/20">
                      <div className="relative">
                        <Facebook className="w-6 h-6 text-[#1877F2] absolute -left-2 -top-1" />
                        <Instagram className="w-6 h-6 text-[#E1306C] absolute left-2 top-1 bg-white rounded-full border border-white" />
                      </div>
                  </div>
                  <div>
                      <h3 className="font-bold text-gray-900">Meta</h3>
                      <p className="text-xs text-gray-500">Instagram & Facebook</p>
                  </div>
              </div>
               <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                  state.integrations.meta.isConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-gray-100 text-gray-500 border-gray-200'
              }`}>
                  {state.integrations.meta.isConnected ? 'Connected' : 'Disconnected'}
              </span>
           </div>

           <p className="text-sm text-gray-600 mb-8 flex-1 leading-relaxed">
             Publish generated content directly to your Instagram Business and Facebook Pages. Supports auto-publishing and scheduling.
           </p>

           <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              {state.integrations.meta.isConnected ? (
                 <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                     <span className="text-sm font-medium text-gray-700 truncate max-w-[150px]">
                        @{state.integrations.meta.accountName || 'instagram'}
                     </span>
                 </div>
              ) : (
                 <span className="text-xs text-gray-400">Not connected</span>
              )}

              <button
                 onClick={() => state.integrations.meta.isConnected ? handleDisconnect('meta') : openModal('meta')}
                 disabled={disconnecting === 'meta'}
                 className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                    state.integrations.meta.isConnected
                    ? 'text-gray-600 hover:text-red-600 hover:bg-red-50'
                    : 'bg-gray-900 text-white hover:bg-gray-800 shadow-sm'
                 }`}
              >
                 {disconnecting === 'meta' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                 {state.integrations.meta.isConnected ? 'Disconnect' : 'Connect Meta'}
              </button>
           </div>
        </div>

      </div>

      {activePlatform && (
        <IntegrationModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          platform={activePlatform}
        />
      )}
    </div>
  );
};
