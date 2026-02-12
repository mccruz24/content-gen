import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Products } from './pages/Products';
import { Generator } from './pages/Generator';
import { BrandGuidelinesPage } from './pages/BrandGuidelines';
import { Calendar } from './pages/Calendar';
import { Integrations } from './pages/Integrations';
import { Library } from './pages/Library';
import { MOCK_PRODUCTS, DEFAULT_BRAND } from './constants';
import { AppState, Post, BrandGuidelines, IntegrationStatus, Product } from './types';
import { fetchIntegrationStatus, fetchShopifyProducts, fetchBrandIdentity, saveBrandIdentity } from './services/integrations';
import {
  fetchPosts,
  createPost as createPostDb,
  updatePost as updatePostDb,
  deletePost as deletePostDb,
  ScheduledPostsTableMissingError,
} from './services/posts';
import { deletePostImageByUrl, isEphemeralImageUrl, persistPostImage } from './services/postImages';

const AppContent: React.FC = () => {
  const { session } = useAuth();
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [posts, setPosts] = useState<Post[]>([]);
  const [brand, setBrand] = useState<BrandGuidelines>(DEFAULT_BRAND);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsSetupRequired, setPostsSetupRequired] = useState(false);

  const [integrations, setIntegrations] = useState<{ shopify: IntegrationStatus, meta: IntegrationStatus }>({
    shopify: { isConnected: false },
    meta: { isConnected: false }
  });

  // Hydrate integration status, brand identity, and posts from DB when user is authenticated
  useEffect(() => {
    if (!session) {
      setPostsLoading(false);
      return;
    }

    // Fetch integration status
    fetchIntegrationStatus()
      .then((status) => {
        setIntegrations(status);
      })
      .catch(() => {
        // Keep default disconnected state
      });

    // Fetch brand identity
    fetchBrandIdentity()
      .then((savedBrand) => {
        if (savedBrand) {
          setBrand(savedBrand);
        }
        // If no saved brand, keep empty defaults so user fills in their own
      })
      .catch(() => {
        // Keep empty defaults
      });

    // Fetch scheduled posts from database
    fetchPosts()
      .then((dbPosts) => {
        setPosts(dbPosts);
        setPostsSetupRequired(false);
      })
      .catch((err) => {
        if (err instanceof ScheduledPostsTableMissingError) {
          console.warn('scheduled_posts table missing. Run Supabase migrations to enable post persistence.');
          setPostsSetupRequired(true);
          return;
        }
        console.error('Error fetching posts:', err);
      })
      .finally(() => {
        setPostsLoading(false);
      });
  }, [session]);

  // Fetch Shopify products when connected
  useEffect(() => {
    if (integrations.shopify.isConnected) {
      fetchShopifyProducts()
        .then((shopifyProducts) => {
          if (shopifyProducts && shopifyProducts.length > 0) {
            setProducts(shopifyProducts);
          }
        })
        .catch(() => {
          // Keep empty products list - user needs to connect Shopify
          setProducts([]);
        });
    } else {
      // No mock products - user must connect Shopify to see products
      setProducts([]);
    }
  }, [integrations.shopify.isConnected]);

  const addPost = async (post: Post, options?: { skipImageUpload?: boolean }): Promise<Post> => {
    try {
      const persistedImageUrl = options?.skipImageUpload
        ? post.imageUrl
        : await persistPostImage(post.imageUrl);
      const savedPost = await createPostDb({
        productId: post.productId,
        variantId: post.variantId,
        imageUrl: persistedImageUrl,
        caption: post.caption,
        status: post.status,
        format: post.format,
        vibe: post.vibe,
        scheduledDate: post.scheduledDate,
        instagramMediaId: post.instagramMediaId,
        instagramPermalink: post.instagramPermalink,
      });
      setPosts(prev => [savedPost, ...prev]);
      return savedPost;
    } catch (err) {
      console.error('Error saving post to database/storage:', err);
      if (isEphemeralImageUrl(post.imageUrl)) {
        const reason = err instanceof Error ? err.message : 'Unknown storage error';
        throw new Error(`Failed to persist uploaded image: ${reason}`);
      }
      throw err;
    }
  };

  const updatePost = async (id: string, updates: Partial<Post>) => {
    let previousPost: Post | undefined;
    setPosts(prev => prev.map(p => {
      if (p.id !== id) return p;
      previousPost = p;
      return { ...p, ...updates };
    }));

    try {
      await updatePostDb(id, updates);
    } catch (err) {
      console.error('Error updating post in database:', err);
      if (previousPost) {
        setPosts(prev => prev.map(p => p.id === id ? previousPost! : p));
      }
      throw err;
    }
  };

  const deletePost = async (id: string) => {
    let removedPost: Post | undefined;
    setPosts(prev => {
      removedPost = prev.find(p => p.id === id);
      return prev.filter(p => p.id !== id);
    });

    if (!removedPost) return;

    try {
      await deletePostDb(id);
      try {
        await deletePostImageByUrl(removedPost.imageUrl);
      } catch (cleanupError) {
        console.warn('Post deleted but image cleanup failed:', cleanupError);
      }
    } catch (err) {
      console.error('Error deleting post from database:', err);
      setPosts(prev => [removedPost!, ...prev]);
      throw err;
    }
  };

  const updateBrand = (updates: Partial<BrandGuidelines>) => {
    setBrand(prev => ({ ...prev, ...updates }));
  };

  const updateIntegration = (platform: 'shopify' | 'meta', status: Partial<IntegrationStatus>) => {
    setIntegrations(prev => ({
      ...prev,
      [platform]: { ...prev[platform], ...status }
    }));
  };

  const updateProducts = (newProducts: Product[]) => {
    setProducts(newProducts);
  };

  const state: AppState = {
    products,
    posts,
    postsLoading,
    postsSetupRequired,
    brand,
    integrations,
    addPost,
    updatePost,
    deletePost,
    updateBrand,
    updateIntegration,
    updateProducts
  };

  return (
    <HashRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/auth" element={<Auth />} />

        {/* Protected App Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/app" element={<Dashboard state={state} />} />
            <Route path="/products" element={<Products state={state} />} />
            <Route path="/generate" element={<Generator state={state} />} />
            <Route path="/brand" element={<BrandGuidelinesPage state={state} />} />
            <Route path="/calendar" element={<Calendar state={state} />} />
            <Route path="/integrations" element={<Integrations state={state} />} />
            <Route path="/library" element={<Library state={state} />} />
            <Route path="/billing" element={<div className="text-slate-500 p-10">Billing Settings (Coming Soon)</div>} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
};

// Wrap AppContent with AuthProvider so useAuth() works inside
const App: React.FC = () => (
  <AuthProvider>
    <AppContent />
  </AuthProvider>
);

export default App;
