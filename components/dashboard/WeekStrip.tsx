import React from 'react';
import { Post } from '../../types';
import { Plus } from 'lucide-react';

interface WeekStripProps {
    posts: Post[];
    onAddPost: (date: Date) => void;
}

export const WeekStrip: React.FC<WeekStripProps> = ({ posts, onAddPost }) => {
    const today = new Date();
    const weekDays = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(today.getDate() + i);
        return d;
    });

    return (
        <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide">Next 7 Days</h3>
                <span className="text-xs text-gray-500 font-medium">3 Scheduled · 4 Empty</span>
            </div>

            <div className="grid grid-cols-7 gap-2">
                {weekDays.map((date, index) => {
                    const dayPosts = posts.filter(p =>
                        p.scheduledDate &&
                        new Date(p.scheduledDate).getDate() === date.getDate() &&
                        new Date(p.scheduledDate).getMonth() === date.getMonth()
                    );
                    const hasPost = dayPosts.length > 0;
                    const isToday = index === 0;

                    return (
                        <div key={index} className="flex flex-col gap-2">
                            <div className={`text-center py-2 rounded-t-lg text-xs font-semibold uppercase tracking-wide ${isToday ? 'bg-emerald-600 text-white' : 'bg-gray-50 text-gray-500'}`}>
                                {date.toLocaleDateString('en-US', { weekday: 'short' })}
                                <span className={`block text-lg font-bold ${isToday ? 'text-white' : 'text-gray-900'}`}>
                                    {date.getDate()}
                                </span>
                            </div>

                            <div className={`h-24 rounded-b-lg border border-t-0 p-1 flex flex-col gap-1 overflow-hidden transition-all ${isToday ? 'bg-emerald-50/30 border-emerald-100' : 'bg-white border-gray-100'}`}>
                                {hasPost ? (
                                    dayPosts.map(post => (
                                        <div key={post.id} className="relative group w-full h-full rounded-md overflow-hidden cursor-pointer">
                                            <img src={post.imageUrl} className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                                            <div className="absolute inset-0 bg-emerald-500/20 group-hover:bg-transparent transition-colors" />
                                        </div>
                                    ))
                                ) : (
                                    <button
                                        onClick={() => onAddPost(date)}
                                        className="w-full h-full flex items-center justify-center text-gray-300 hover:text-emerald-500 hover:bg-emerald-50 rounded-md transition-all border border-dashed border-gray-200 hover:border-emerald-200"
                                    >
                                        <Plus className="w-5 h-5" />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
