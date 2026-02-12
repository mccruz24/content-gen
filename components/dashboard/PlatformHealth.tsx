import React from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw, Instagram as InstagramIcon } from 'lucide-react';

interface PlatformHealthProps {
    isConnected: boolean;
    platform: 'instagram' | 'shopify';
    lastSynced?: Date;
}

export const PlatformHealth: React.FC<PlatformHealthProps> = ({ isConnected, platform, lastSynced }) => {
    return (
        <div className="glass-panel p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${isConnected ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                    {platform === 'instagram' ? <InstagramIcon className="w-5 h-5" /> : <div className="w-5 h-5 font-bold">S</div>}
                </div>
                <div>
                    <h4 className="text-sm font-semibold text-gray-900 capitalize">{platform}</h4>
                    <div className="flex items-center gap-1 mt-0.5">
                        {isConnected ? (
                            <>
                                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                <span className="text-xs text-emerald-600 font-medium">Active</span>
                            </>
                        ) : (
                            <>
                                <AlertTriangle className="w-3 h-3 text-amber-500" />
                                <span className="text-xs text-amber-600 font-medium">Disconnected</span>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {isConnected && (
                <div className="text-right">
                    <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium">Last Synced</p>
                    <div className="flex items-center justify-end gap-1 text-xs text-gray-600">
                        {lastSynced ? '2 mins ago' : 'Never'}
                        <button className="text-gray-400 hover:text-emerald-600 transition-colors">
                            <RefreshCw className="w-3 h-3" />
                        </button>
                    </div>
                </div>
            )}

            {!isConnected && (
                <button className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-md hover:bg-gray-800 transition-colors">
                    Connect
                </button>
            )}
        </div>
    );
};
