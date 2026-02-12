import React, { useState } from 'react';
import { AppState, Product, ProductVariant } from '../types';
import { Wand2, Check, Filter, Download, Loader2 } from 'lucide-react';
import { GeneratorModal } from '../components/GeneratorModal';
import { fetchShopifyProducts } from '../services/integrations';

export const Products: React.FC<{ state: AppState }> = ({ state }) => {
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [activeVariant, setActiveVariant] = useState<ProductVariant | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Sync Logic
  const handleSync = async () => {
    // Only allow sync if Shopify is connected
    if (!state.integrations.shopify.isConnected) {
      alert('Please connect your Shopify store first in the Integrations tab.');
      return;
    }

    setIsSyncing(true);
    try {
      const products = await fetchShopifyProducts();
      if (products) {
        state.updateProducts(products);
      }
    } catch (error) {
      console.error('Failed to sync products:', error);
      alert('Failed to sync products. Please try again.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleVariantSelect = (productId: string, variantId: string) => {
    setSelections(prev => ({ ...prev, [productId]: variantId }));
  };

  const handleCreateClick = (product: Product) => {
    const selectedVariantId = selections[product.id];
    const variant = product.variants.find(v => v.id === selectedVariantId) || product.variants[0];
    setActiveProduct(product);
    setActiveVariant(variant);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6 animate-fade-in relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Products</h1>
          <p className="text-gray-500 mt-1 text-sm">Manage inventory and generate content.</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 text-sm font-medium text-gray-600 bg-white px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
            <Filter className="w-4 h-4" /> Filter
          </button>
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center gap-2 text-sm font-medium text-gray-600 bg-white px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {isSyncing ? 'Syncing...' : 'Sync Shopify'}
          </button>
        </div>
      </div>

      <div className="glass-panel overflow-hidden border border-gray-200 shadow-sm rounded-xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50/50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <th className="px-6 py-4 w-1/3">Product Details</th>
              <th className="px-6 py-4">Available Variants</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {state.products.map(p => {
              const selectedId = selections[p.id];
              return (
                <tr key={p.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="px-6 py-5 align-top">
                    <div className="flex gap-4">
                      <div className="w-14 h-14 rounded-xl bg-gray-100 border border-gray-200 flex-shrink-0 overflow-hidden shadow-sm">
                        <img src={p.image} className="w-full h-full object-cover" />
                      </div>
                      <div className="pt-1">
                        <span className="font-semibold text-gray-900 text-sm block mb-1">{p.title}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium">{p.category}</span>
                          <span className="text-xs text-gray-400">• {p.variants.length} Variants</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5 align-middle">
                    <div className="flex flex-wrap gap-2">
                      {p.variants.map(variant => {
                        const isSelected = selectedId === variant.id;
                        return (
                          <div
                            key={variant.id}
                            onClick={() => handleVariantSelect(p.id, variant.id)}
                            className={`
                                    flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-all
                                    ${isSelected
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm ring-1 ring-emerald-500'
                                : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                              }
                                `}
                          >
                            <div className="w-5 h-5 rounded bg-gray-100 overflow-hidden border border-gray-100">
                              <img src={variant.image} className="w-full h-full object-cover" />
                            </div>
                            {variant.name}
                            {isSelected && <Check className="w-3 h-3 ml-1 text-emerald-600" />}
                          </div>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-6 py-5 text-right align-middle">
                    <button
                      onClick={() => handleCreateClick(p)}
                      disabled={!selectedId}
                      className={`inline-flex items-center px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wide transition-all
                        ${selectedId
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm hover:shadow-md'
                          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        }`}
                    >
                      <Wand2 className="w-3 h-3 mr-2" />
                      {selectedId ? 'Generate' : 'Select Variant'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {activeProduct && activeVariant && (
        <GeneratorModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          product={activeProduct}
          variant={activeVariant}
          appState={state}
        />
      )}
    </div>
  );
};