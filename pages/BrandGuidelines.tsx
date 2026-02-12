import React, { useState } from 'react';
import { AppState } from '../types';
import { Save, Plus, X, Globe, Instagram, Package, Loader2, Check, type LucideIcon } from 'lucide-react';
import { saveBrandIdentity } from '../services/integrations';

const FormSection = ({ title, children }: { title: string, children: React.ReactNode }) => (
    <div className="glass-panel p-6">
        <h3 className="text-sm font-semibold text-gray-900 border-b border-gray-100 pb-4 mb-4 uppercase tracking-wide">{title}</h3>
        <div className="space-y-6">
            {children}
        </div>
    </div>
);

const InputGroup = ({ label, children }: { label: string, children: React.ReactNode }) => (
    <div>
        <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">{label}</label>
        {children}
    </div>
);

export const BrandGuidelinesPage: React.FC<{ state: AppState }> = ({ state }) => {
  const [newFont, setNewFont] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');

  const handleAddFont = () => {
    if (newFont && !state.brand.brandFonts.includes(newFont)) {
      state.updateBrand({ brandFonts: [...state.brand.brandFonts, newFont] });
      setNewFont('');
    }
  };

  const handleRemoveFont = (font: string) => {
    state.updateBrand({ brandFonts: state.brand.brandFonts.filter(f => f !== font) });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveStatus('idle');
    try {
      await saveBrandIdentity(state.brand);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch (error) {
      console.error('Error saving brand identity:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto animate-fade-in pb-20 space-y-6">
       <div className="flex justify-between items-center">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Brand Identity</h1>
                <p className="text-gray-500 mt-1 text-sm">Configure your brand's voice and visual brain.</p>
            </div>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-sm ${
                saveStatus === 'saved'
                  ? 'bg-green-600 text-white'
                  : saveStatus === 'error'
                  ? 'bg-red-600 text-white'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              } ${isSaving ? 'opacity-75 cursor-not-allowed' : ''}`}
            >
              {isSaving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
              ) : saveStatus === 'saved' ? (
                <><Check className="w-4 h-4" /> Saved!</>
              ) : saveStatus === 'error' ? (
                <><X className="w-4 h-4" /> Error</>
              ) : (
                <><Save className="w-4 h-4" /> Save Changes</>
              )}
            </button>
       </div>
      
       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormSection title="Core Identity">
                <InputGroup label="Brand Name">
                    <input
                        type="text"
                        className="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all"
                        value={state.brand.storeName}
                        onChange={(e) => state.updateBrand({ storeName: e.target.value })}
                        placeholder="e.g. Code Culture"
                    />
                </InputGroup>
                <InputGroup label="Website">
                    <div className="relative">
                        <Globe className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            className="w-full pl-9 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all"
                            value={state.brand.websiteUrl}
                            onChange={(e) => state.updateBrand({ websiteUrl: e.target.value })}
                        />
                    </div>
                </InputGroup>
                <InputGroup label="Main Products">
                    <div className="relative">
                        <Package className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            className="w-full pl-9 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all"
                            value={state.brand.mainProducts}
                            onChange={(e) => state.updateBrand({ mainProducts: e.target.value })}
                            placeholder="e.g. T-shirts, hoodies, accessories"
                        />
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">What products does your brand mainly sell? This helps AI generate relevant content.</p>
                </InputGroup>
            </FormSection>

            <FormSection title="Social Configuration">
                <InputGroup label="Instagram URL">
                    <div className="relative">
                        <Instagram className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                        <input 
                            type="text"
                            className="w-full pl-9 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all"
                            value={state.brand.socialMediaUrl}
                            onChange={(e) => state.updateBrand({ socialMediaUrl: e.target.value })}
                        />
                    </div>
                </InputGroup>
                <div className="grid grid-cols-2 gap-4">
                    <InputGroup label="Language">
                        <input 
                            type="text"
                            className="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all"
                            value={state.brand.language}
                            onChange={(e) => state.updateBrand({ language: e.target.value })}
                        />
                    </InputGroup>
                    <InputGroup label="Use Emojis">
                        <div className="flex bg-gray-100 p-1 rounded-lg">
                            <button 
                                onClick={() => state.updateBrand({ useEmojis: true })}
                                className={`flex-1 py-1 rounded-md text-xs font-medium transition-all ${state.brand.useEmojis ? 'bg-white shadow-sm text-emerald-600' : 'text-gray-500 hover:text-gray-900'}`}
                            >
                                YES
                            </button>
                            <button 
                                onClick={() => state.updateBrand({ useEmojis: false })}
                                className={`flex-1 py-1 rounded-md text-xs font-medium transition-all ${!state.brand.useEmojis ? 'bg-white shadow-sm text-emerald-600' : 'text-gray-500 hover:text-gray-900'}`}
                            >
                                NO
                            </button>
                        </div>
                    </InputGroup>
                </div>
            </FormSection>
       </div>

        <FormSection title="Visual Guidelines">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                    <label className="block text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Brand Palette</label>
                    <div className="flex gap-4">
                        <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg border border-gray-200 flex-1">
                            <div className="w-10 h-10 rounded-md border border-gray-200 relative overflow-hidden flex-shrink-0">
                                <input type="color" value={state.brand.primaryColor} onChange={(e) => state.updateBrand({ primaryColor: e.target.value })} className="absolute inset-0 w-[150%] h-[150%] -translate-x-1/4 -translate-y-1/4 cursor-pointer" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-gray-900">Primary</p>
                                <p className="text-[10px] text-gray-500 font-mono uppercase">{state.brand.primaryColor}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg border border-gray-200 flex-1">
                            <div className="w-10 h-10 rounded-md border border-gray-200 relative overflow-hidden flex-shrink-0">
                                <input type="color" value={state.brand.accentColor} onChange={(e) => state.updateBrand({ accentColor: e.target.value })} className="absolute inset-0 w-[150%] h-[150%] -translate-x-1/4 -translate-y-1/4 cursor-pointer" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-gray-900">Accent</p>
                                <p className="text-[10px] text-gray-500 font-mono uppercase">{state.brand.accentColor}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex-1">
                    <label className="block text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Typography</label>
                    <div className="flex gap-2 mb-2">
                        <input 
                            type="text" 
                            value={newFont} 
                            onChange={(e) => setNewFont(e.target.value)} 
                            placeholder="Add font family..."
                            className="flex-1 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 outline-none text-sm"
                            onKeyDown={(e) => e.key === 'Enter' && handleAddFont()}
                        />
                        <button onClick={handleAddFont} className="p-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"><Plus className="w-4 h-4" /></button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {state.brand.brandFonts.map(font => (
                            <span key={font} className="bg-white border border-gray-200 text-gray-700 px-3 py-1 rounded-md text-xs font-medium flex items-center gap-2">
                                {font}
                                <button onClick={() => handleRemoveFont(font)} className="text-gray-400 hover:text-red-500"><X className="w-3 h-3" /></button>
                            </span>
                        ))}
                    </div>
                </div>
            </div>
        </FormSection>

        <FormSection title="Strategic Narrative">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputGroup label="Mission Statement">
                     <textarea 
                        rows={4}
                        className="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all resize-none"
                        value={state.brand.missionStatement}
                        onChange={(e) => state.updateBrand({ missionStatement: e.target.value })}
                     />
                </InputGroup>
                <InputGroup label="Unique Value Claims">
                     <textarea 
                        rows={4}
                        className="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all resize-none"
                        value={state.brand.uniqueValueClaims}
                        onChange={(e) => state.updateBrand({ uniqueValueClaims: e.target.value })}
                     />
                </InputGroup>
            </div>
        </FormSection>

        <FormSection title="Brand Voice">
            <div className="mb-6">
                 <InputGroup label="Tone Description">
                    <textarea 
                        rows={2}
                        className="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all resize-none"
                        value={state.brand.toneOfVoice}
                        onChange={(e) => state.updateBrand({ toneOfVoice: e.target.value })}
                    />
                 </InputGroup>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputGroup label="Vocabulary (Whitelist)">
                     <textarea 
                        rows={3}
                        className="w-full px-3 py-2 rounded-lg bg-emerald-50/50 border border-emerald-100 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900 transition-all resize-none"
                        value={state.brand.wordsToUse}
                        onChange={(e) => state.updateBrand({ wordsToUse: e.target.value })}
                     />
                </InputGroup>
                <InputGroup label="Vocabulary (Blacklist)">
                     <textarea 
                        rows={3}
                        className="w-full px-3 py-2 rounded-lg bg-red-50/50 border border-red-100 focus:bg-white focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none text-sm text-gray-900 transition-all resize-none"
                        value={state.brand.avoidWords}
                        onChange={(e) => state.updateBrand({ avoidWords: e.target.value })}
                     />
                </InputGroup>
            </div>
        </FormSection>
    </div>
  );
};