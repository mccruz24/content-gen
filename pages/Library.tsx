import React, { useState } from 'react';
import { AppState, Post, PostStatus } from '../types';
import { Search, Filter, Calendar, Clock, Copy, Send, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { publishToInstagram } from '../services/integrations';
import { runPostPersistenceHealthCheck } from '../services/postPersistenceHealth';

export const Library: React.FC<{ state: AppState }> = ({ state }) => {
   const [filter, setFilter] = useState<PostStatus | 'All'>('All');
   const [search, setSearch] = useState('');
   const [activePostId, setActivePostId] = useState<string | null>(null);
   const [actionError, setActionError] = useState<string | null>(null);
   const [isCheckingHealth, setIsCheckingHealth] = useState(false);
   const [healthResult, setHealthResult] = useState<Awaited<ReturnType<typeof runPostPersistenceHealthCheck>> | null>(null);

   const filteredPosts = state.posts.filter(post => {
      const matchesFilter = filter === 'All' ? true : post.status === filter;
      const matchesSearch = post.caption.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
   });

   const handleDeletePost = async (post: Post) => {
      const confirmed = window.confirm('Delete this post from your library?');
      if (!confirmed) return;

      setActionError(null);
      setActivePostId(post.id);
      try {
        await state.deletePost(post.id);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete post.';
        setActionError(message);
      } finally {
        setActivePostId(null);
      }
   };

   const handlePostNow = async (post: Post) => {
      if (!state.integrations.meta.isConnected) {
        setActionError('Connect Instagram in Integrations before posting.');
        return;
      }

      setActionError(null);
      setActivePostId(post.id);
      try {
        const result = await publishToInstagram(post.imageUrl, post.caption);
        await state.updatePost(post.id, {
          status: 'Posted',
          instagramMediaId: result.mediaId,
          instagramPermalink: result.permalink,
          scheduledDate: undefined,
          errorMessage: undefined,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to publish post.';
        try {
          await state.updatePost(post.id, {
            status: 'Failed',
            errorMessage: message,
          });
        } catch {
          // State rollback is handled in App updatePost.
        }
        setActionError(message);
      } finally {
        setActivePostId(null);
      }
   };

   const handleRunHealthCheck = async () => {
      setIsCheckingHealth(true);
      setActionError(null);
      try {
        const result = await runPostPersistenceHealthCheck();
        setHealthResult(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Health check failed.';
        setActionError(message);
      } finally {
        setIsCheckingHealth(false);
      }
   };

   return (
      <div className="space-y-6 animate-fade-in pb-12">
         {/* Header & Controls */}
         <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
               <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Library</h1>
               <p className="text-gray-500 mt-1 text-sm">Manage your generated assets and posts.</p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
               <button
                  onClick={() => void handleRunHealthCheck()}
                  disabled={isCheckingHealth}
                  className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-60 disabled:cursor-not-allowed"
               >
                  {isCheckingHealth ? 'Checking setup...' : 'Run Setup Health Check'}
               </button>
               <div className="relative w-full sm:w-auto">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                     type="text"
                     placeholder="Search content..."
                     className="pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 w-full sm:w-64 bg-white shadow-sm"
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                  />
               </div>
               <div className="relative w-full sm:w-auto">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                     className="pl-9 pr-8 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white appearance-none w-full sm:w-40 cursor-pointer shadow-sm"
                     value={filter}
                     onChange={(e) => setFilter(e.target.value as any)}
                  >
                     <option value="All">All Status</option>
                     <option value="Library">Library</option>
                     <option value="Scheduled">Scheduled</option>
                     <option value="Posted">Posted</option>
                  </select>
               </div>
            </div>
         </div>

         {actionError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
               {actionError}
            </div>
         )}

         {state.postsSetupRequired && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
               Post persistence is not set up yet. Run Supabase migrations to create `scheduled_posts` and storage policies.
            </div>
         )}

         {healthResult && (
            <div className={`rounded-lg border px-4 py-3 text-sm ${healthResult.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
               <div className="flex items-center gap-2 font-semibold">
                  {healthResult.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  {healthResult.ok ? 'Setup looks good.' : 'Setup needs attention.'}
               </div>
               <div className="mt-2">
                  Table: {healthResult.checks.postsTable.message}
               </div>
               <div>
                  Storage: {healthResult.checks.storageUpload.message}
               </div>
            </div>
         )}

         {state.postsLoading && (
            <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600">
               Loading your content library...
            </div>
         )}

         {/* Grid */}
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredPosts.map(post => (
               <div key={post.id} className="glass-panel overflow-hidden group hover:border-emerald-300 transition-all duration-300 flex flex-col h-full hover:shadow-lg hover:-translate-y-1">
                  {/* Image Area */}
                  <div className="relative aspect-square bg-gray-100 overflow-hidden">
                     <img src={post.imageUrl} alt="Post content" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />

                     {/* Top badges */}
                     <div className="absolute top-3 left-3 flex gap-2">
                        <span className="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider backdrop-blur-md bg-white/90 text-gray-700 shadow-sm">
                           {post.format}
                        </span>
                     </div>

                     {/* Quick Actions Overlay */}
                     <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                        <button className="w-10 h-10 rounded-full bg-white text-gray-900 flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-colors shadow-lg transform hover:scale-110" title="Copy Caption" onClick={() => navigator.clipboard.writeText(post.caption)}>
                           <Copy className="w-4 h-4" />
                        </button>
                        <button
                           className="w-10 h-10 rounded-full bg-white text-gray-900 flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-colors shadow-lg transform hover:scale-110 disabled:opacity-60 disabled:cursor-not-allowed"
                           title="Post Now"
                           disabled={activePostId === post.id || !state.integrations.meta.isConnected || post.status === 'Posted'}
                           onClick={() => void handlePostNow(post)}
                        >
                           <Send className="w-4 h-4" />
                        </button>
                        <button
                           className="w-10 h-10 rounded-full bg-white text-gray-900 flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors shadow-lg transform hover:scale-110 disabled:opacity-60 disabled:cursor-not-allowed"
                           title="Delete"
                           disabled={activePostId === post.id}
                           onClick={() => void handleDeletePost(post)}
                        >
                           <Trash2 className="w-4 h-4" />
                        </button>
                     </div>

                     <div className="absolute bottom-3 right-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border backdrop-blur-md shadow-sm ${post.status === 'Posted' ? 'bg-emerald-500 text-white border-emerald-400' :
                              post.status === 'Scheduled' ? 'bg-blue-500 text-white border-blue-400' :
                                 'bg-white/90 text-gray-700 border-gray-200'
                           }`}>
                           {post.status}
                        </span>
                     </div>
                  </div>

                  {/* Content Area */}
                  <div className="p-4 flex flex-col flex-1">
                     <p className="text-sm text-gray-600 line-clamp-2 mb-4 flex-1 leading-relaxed font-normal">
                        {post.caption}
                     </p>

                     <div className="flex items-center justify-between pt-3 border-t border-gray-100 mt-auto">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
                           {post.status === 'Scheduled' ? <Clock className="w-3 h-3 text-emerald-500" /> : <Calendar className="w-3 h-3" />}
                           <span>{post.scheduledDate ? new Date(post.scheduledDate).toLocaleDateString() : new Date(post.createdAt).toLocaleDateString()}</span>
                        </div>
                     </div>
                  </div>
               </div>
            ))}
         </div>

         {filteredPosts.length === 0 && !state.postsLoading && (
            <div className="text-center py-24 bg-white/50 rounded-2xl border border-dashed border-gray-300">
               <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-gray-100">
                  <Search className="w-6 h-6 text-gray-400" />
               </div>
               <h3 className="text-base font-bold text-gray-900">No content found</h3>
               <p className="text-gray-500 text-sm mt-1">Try adjusting your filters or create a new post.</p>
            </div>
         )}
      </div>
   );
};
