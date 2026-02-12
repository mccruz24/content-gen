import React from 'react';
import { Lightbulb, Sparkles, Calendar, CheckCircle2 } from 'lucide-react';

interface FunnelStepProps {
    label: string;
    count: number;
    icon: React.ElementType;
    color: string;
}

const FunnelStep: React.FC<FunnelStepProps> = ({ label, count, icon: Icon, color }) => (
    <div className="flex-1 flex flex-col items-center p-3 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer group">
        <div className={`p-2 rounded-full ${color} mb-2 group-hover:scale-110 transition-transform`}>
            <Icon className="w-5 h-5 text-white" />
        </div>
        <span className="text-xl font-bold text-gray-900">{count}</span>
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wide mt-1">{label}</span>
    </div>
);

interface ContentFunnelProps {
    counts: {
        drafts: number;
        generated: number;
        scheduled: number;
        published: number;
    }
}

export const ContentFunnel: React.FC<ContentFunnelProps> = ({ counts }) => {
    return (
        <div className="glass-panel p-6">
            <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide mb-6">Content Pipeline</h3>
            <div className="flex items-center justify-between gap-2 relative">
                {/* Connecting Line */}
                <div className="absolute top-6 left-0 right-0 h-0.5 bg-gray-100 -z-10 mx-10"></div>

                <FunnelStep
                    label="Ideas"
                    count={counts.drafts}
                    icon={Lightbulb}
                    color="bg-slate-400"
                />
                <FunnelStep
                    label="Ready"
                    count={counts.generated}
                    icon={Sparkles}
                    color="bg-indigo-500"
                />
                <FunnelStep
                    label="Scheduled"
                    count={counts.scheduled}
                    icon={Calendar}
                    color="bg-emerald-500"
                />
                <FunnelStep
                    label="Published"
                    count={counts.published}
                    icon={CheckCircle2}
                    color="bg-blue-500"
                />
            </div>
        </div>
    );
};
