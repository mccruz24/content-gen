import React from 'react';
import { Zap } from 'lucide-react';

interface CreditWatermarkProps {
    used: number;
    total: number;
}

export const CreditWatermark: React.FC<CreditWatermarkProps> = ({ used, total }) => {
    const percentage = Math.min(100, Math.max(0, (used / total) * 100));
    const radius = 36;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
        <div className="glass-panel p-6 flex items-center justify-between relative overflow-hidden">
            <div>
                <h3 className="text-gray-900 font-semibold mb-1">Monthly Credits</h3>
                <p className="text-gray-500 text-sm">Resets in 14 days</p>
                <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-gray-900">{total - used}</span>
                    <span className="text-sm text-gray-500">/ {total} remaining</span>
                </div>
            </div>

            <div className="relative flex items-center justify-center">
                {/* Background Circle */}
                <svg className="transform -rotate-90 w-24 h-24">
                    <circle
                        cx="48"
                        cy="48"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="transparent"
                        className="text-gray-100"
                    />
                    {/* Progress Circle */}
                    <circle
                        cx="48"
                        cy="48"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="transparent"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        className="text-emerald-500 transition-all duration-1000 ease-out"
                        strokeLinecap="round"
                    />
                </svg>
                <Zap className="absolute w-6 h-6 text-emerald-500" />
            </div>
        </div>
    );
};
