import React from 'react';
import { Post } from '../../types';
import { Calendar, Trash2, MoreHorizontal, Image as ImageIcon } from 'lucide-react';

interface RecentGenerationsProps {
    posts: Post[];
    onSchedule: (id: string) => void;
}

export const RecentGenerations: React.FC<RecentGenerationsProps> = ({ posts, onSchedule }) => {
    if (posts.length === 0) {
        return (
            <div className="glass-panel p-8 text-center border-dashed border-2 border-gray-200 bg-gray-50/50">
                <div className="inline-flex p-3 rounded-full bg-gray-100 mb-3">
                    <ImageIcon className="w-6 h-6 text-gray-400" />
                </div>
                <h3 className="text-gray-900 font-medium">No recent generations</h3>
                <p className="text-gray-500 text-sm mt-1">Start creating content to see it here.</p>
            </div>
        )
    }

    return (
        <div className="glass-panel p-6">
            <div className="flex items-center justify-between mb-6">
                <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide">Recent Generations</h3>
                <button className="text-xs font-medium text-emerald-600 hover:text-emerald-700">View Library</button>
            </div>

            <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
                {posts.map((post) => (
                    <div key={post.id} className="min-w-[200px] group relative rounded-xl overflow-hidden aspect-square border border-gray-200 snap-start bg-gray-100">
                        <img
                            src={post.imageUrl}
                            alt={post.caption}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />

                        {/* Overlay Actions */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                            <p className="text-white text-xs line-clamp-2 mb-3 font-medium">{post.caption.slice(0, 60)}...</p>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => onSchedule(post.id)}
                                    className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white text-xs py-1.5 rounded-md font-medium flex items-center justify-center gap-1 transition-colors"
                                >
                                    <Calendar className="w-3 h-3" /> Schedule
                                </button>
                                <button className="bg-white/20 hover:bg-white/30 text-white p-1.5 rounded-md backdrop-blur-sm transition-colors">
                                    <MoreHorizontal className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        {/* Format Badge */}
                        <div className="absolute top-2 right-2 bg-black/50 backdrop-blur-md text-white text-[10px] px-2 py-0.5 rounded-full font-medium">
                            {post.platform === 'instagram' ? '1:1' : '9:16'}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
