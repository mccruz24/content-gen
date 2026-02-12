import React, { useState } from 'react';
import { Product, ProductVariant, AppState, Post, Vibe } from '../types';
import LoadingSequence from './LoadingSequence';
import { generateCaption, generateCaptionFromImage, generateImageDescription } from '../services/geminiService';
import { generateImageWithNanoBanana } from '../services/nanoBananaService';
import { publishToInstagram } from '../services/integrations';
import { X, Sparkles, RefreshCw, Save, Calendar as CalendarIcon, Check, Clock, Send } from 'lucide-react';

interface GeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product;
  variant: ProductVariant;
  appState: AppState;
}

const ASPECT_RATIOS = [
  { id: '1:1', label: 'Square', dims: '1080x1080' },
  { id: '4:5', label: 'Portrait', dims: '1080x1350' },
  { id: '9:16', label: 'Story', dims: '1080x1920' },
];

const VIBES: Vibe[] = [
  'Lifestyle Shot',
  'Product Spotlight',
  'Announcement',
  'Discount/Offer',
  'Testimonial/UGC',
  'Behind the Scenes'
];

export const GeneratorModal: React.FC<GeneratorModalProps> = ({ isOpen, onClose, product, variant, appState }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [format, setFormat] = useState('4:5'); // Default to 4:5 as per PRD
  const [selectedVibe, setSelectedVibe] = useState<Vibe>('Lifestyle Shot');
  const [customIdea, setCustomIdea] = useState('');
  const [generatedResult, setGeneratedResult] = useState<{ caption: string, imageUrl: string, prompt?: string } | null>(null);
  const [editedCaption, setEditedCaption] = useState('');

  // Schedule picker state
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);

  // Loading states for regenerate buttons
  const [isRegeneratingImage, setIsRegeneratingImage] = useState(false);
  const [isRewritingCaption, setIsRewritingCaption] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [scheduleTime, setScheduleTime] = useState('09:00');
  const [isSaving, setIsSaving] = useState(false);
  const [isPostingNow, setIsPostingNow] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    setStep(2);

    // Step 1: Generate the image prompt
    const imagePrompt = await generateImageDescription(product, variant, appState.brand, selectedVibe, customIdea);

    // Step 2: Generate the image with Nano Banana (using product image as reference)
    const width = format === '1:1' ? 1080 : 1080;
    const height = format === '1:1' ? 1080 : format === '4:5' ? 1350 : 1920;
    const productImageUrl = variant.image || product.image;

    const generatedImageUrl = await generateImageWithNanoBanana(imagePrompt, width, height, productImageUrl);

    // Use generated image if successful, otherwise fallback to product image
    const imageUrl = generatedImageUrl || productImageUrl;

    if (!generatedImageUrl) {
      console.warn('Image generation failed or API key not configured, using product image as fallback');
    }

    // Step 3: Generate caption based on the actual generated image (using vision)
    let caption: string;
    if (generatedImageUrl) {
      // Use vision to analyze the generated image and write a matching caption
      caption = await generateCaptionFromImage(generatedImageUrl, product, variant, appState.brand, selectedVibe);
    } else {
      // Fallback to regular caption generation if no image was generated
      caption = await generateCaption(product, variant, appState.brand, selectedVibe);
    }

    setGeneratedResult({ caption, imageUrl, prompt: imagePrompt });
    setEditedCaption(caption);
  };

  const handleRegenerateImage = async () => {
    setIsRegeneratingImage(true);
    try {
      const newPrompt = await generateImageDescription(product, variant, appState.brand, selectedVibe, customIdea);

      const width = format === '1:1' ? 1080 : 1080;
      const height = format === '1:1' ? 1080 : format === '4:5' ? 1350 : 1920;
      const productImageUrl = variant.image || product.image;

      const generatedImageUrl = await generateImageWithNanoBanana(newPrompt, width, height, productImageUrl);

      // Use generated image if successful, otherwise fallback to product image
      const newImageUrl = generatedImageUrl || productImageUrl;

      if (!generatedImageUrl) {
        console.warn('Image regeneration failed or API key not configured, using product image as fallback');
      }

      setGeneratedResult(prev => prev ? { ...prev, imageUrl: newImageUrl, prompt: newPrompt } : null);
    } finally {
      setIsRegeneratingImage(false);
    }
  };

  const handleRewriteCaption = async () => {
    if (!generatedResult) return;
    setIsRewritingCaption(true);
    try {
      let newCaption: string;
      // If we have a generated image (not the product fallback), use vision to match the caption to the image
      const productImageUrl = variant.image || product.image;
      if (generatedResult.imageUrl !== productImageUrl && generatedResult.imageUrl.startsWith('data:')) {
        newCaption = await generateCaptionFromImage(generatedResult.imageUrl, product, variant, appState.brand, selectedVibe);
      } else {
        newCaption = await generateCaption(product, variant, appState.brand, selectedVibe);
      }
      setEditedCaption(newCaption);
    } finally {
      setIsRewritingCaption(false);
    }
  };

  const buildPost = (schedule: boolean, scheduledDateTime?: Date): Post => ({
    id: `post-${Date.now()}`,
    productId: product.id,
    variantId: variant.id,
    imageUrl: generatedResult?.imageUrl || '',
    caption: editedCaption,
    status: schedule ? 'Scheduled' : 'Library',
    format: format as any,
    vibe: selectedVibe,
    createdAt: new Date(),
    scheduledDate: scheduledDateTime
  });

  const resetAndClose = () => {
    onClose();
    setTimeout(() => {
      setStep(1);
      setGeneratedResult(null);
      setShowSchedulePicker(false);
      setActionError(null);
    }, 500);
  };

  const handleSave = async (schedule: boolean, scheduledDateTime?: Date) => {
    if (!generatedResult) return;

    try {
      setIsSaving(true);
      setActionError(null);
      await appState.addPost(buildPost(schedule, scheduledDateTime));
      resetAndClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save post.';
      setActionError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleScheduleConfirm = async () => {
    const scheduledDateTime = new Date(`${scheduleDate}T${scheduleTime}`);
    await handleSave(true, scheduledDateTime);
  };

  const handlePostNow = async () => {
    if (!generatedResult) return;
    if (!appState.integrations.meta.isConnected) {
      setActionError('Connect Instagram first in Integrations.');
      return;
    }

    let savedPost: Post | undefined;
    try {
      setIsPostingNow(true);
      setActionError(null);
      savedPost = await appState.addPost(buildPost(false));
      const result = await publishToInstagram(savedPost.imageUrl, editedCaption);
      await appState.updatePost(savedPost.id, {
        status: 'Posted',
        instagramMediaId: result.mediaId,
        instagramPermalink: result.permalink,
        scheduledDate: undefined,
        errorMessage: undefined,
      });
      resetAndClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to post now.';
      if (savedPost) {
        try {
          await appState.updatePost(savedPost.id, {
            status: 'Failed',
            errorMessage: message,
          });
        } catch {
          // App state layer handles rollback on update failure.
        }
      }
      setActionError(message);
    } finally {
      setIsPostingNow(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="relative bg-white w-full max-w-5xl rounded-xl shadow-xl overflow-hidden animate-fade-in-up max-h-[90vh] flex flex-col border border-gray-200">

        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-gray-900">New Instagram Post</h2>
            <p className="text-xs text-gray-500">{product.title} • {variant.name}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-gray-50/50">

          {/* STEP 1: CONFIGURATION */}
          {step === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">

              {/* Left Column: Controls */}
              <div className="lg:col-span-7 space-y-8">

                {/* Custom Idea Input */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                    Describe Your Idea (Optional)
                  </label>
                  <textarea
                    value={customIdea}
                    onChange={(e) => setCustomIdea(e.target.value)}
                    placeholder="E.g., 'Show the product being used at a beach sunset' or 'Person wearing the product while hiking'"
                    className="w-full h-20 p-3 rounded-lg bg-white border border-gray-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none resize-none font-sans text-gray-700 text-sm leading-relaxed placeholder:text-gray-400"
                  />
                  <p className="text-xs text-gray-500 mt-1.5">Give specific instructions for how you want the image to look. This will be combined with the vibe you select below.</p>
                </div>

                {/* Vibe Selection */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Vibe Selection</label>
                  <div className="grid grid-cols-2 gap-3">
                    {VIBES.map(vibe => (
                      <div
                        key={vibe}
                        onClick={() => setSelectedVibe(vibe)}
                        className={`p-4 rounded-xl border cursor-pointer transition-all duration-200 relative group overflow-hidden ${selectedVibe === vibe
                          ? 'bg-emerald-50/80 border-emerald-500 shadow-[0_0_0_1px_rgba(16,185,129,1)]'
                          : 'bg-white border-gray-200 hover:border-emerald-200 hover:bg-white hover:shadow-sm'
                          }`}
                      >
                        <div className="flex justify-between items-start mb-1">
                          <span className={`font-semibold text-sm ${selectedVibe === vibe ? 'text-emerald-900' : 'text-gray-800'}`}>{vibe}</span>
                          {selectedVibe === vibe && <div className="bg-emerald-500 rounded-full p-0.5"><Check className="w-3 h-3 text-white" /></div>}
                        </div>
                        <p className={`text-xs ${selectedVibe === vibe ? 'text-emerald-700' : 'text-gray-500'}`}>
                          {vibe === 'Lifestyle Shot' && 'Person using the product in context.'}
                          {vibe === 'Product Spotlight' && 'Clean, professional product shot.'}
                          {vibe === 'Announcement' && 'Bold, exciting launch energy.'}
                          {vibe === 'Discount/Offer' && 'Promotional, value-focused.'}
                          {vibe === 'Testimonial/UGC' && 'Authentic, user-generated feel.'}
                          {vibe === 'Behind the Scenes' && 'Story-driven, transparent.'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Format Selection */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Format</label>
                  <div className="flex gap-4">
                    {ASPECT_RATIOS.map(r => (
                      <button
                        key={r.id}
                        onClick={() => setFormat(r.id)}
                        className={`flex-1 py-3 px-2 rounded-lg border text-center transition-all duration-200 flex flex-col items-center justify-center gap-1 ${format === r.id
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-md transform scale-[1.02]'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                          }`}
                      >
                        <span className="text-sm font-medium">{r.label}</span>
                        <span className={`text-[10px] ${format === r.id ? 'text-emerald-100' : 'text-gray-400'}`}>{r.id}</span>
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* Right Column: Key Preview & Generate CTA */}
              <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col h-full sticky top-0">
                <div className="flex-1 flex flex-col items-center justify-center text-center">
                  <div className="w-32 h-32 mb-4 p-2 bg-gray-50 rounded-xl border border-gray-100 shadow-inner">
                    <img src={variant.image} alt={variant.name} className="w-full h-full object-cover rounded-lg" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-1">{product.title}</h3>
                  <p className="text-sm text-gray-500 mb-6 bg-gray-100 px-3 py-1 rounded-full">{variant.name}</p>

                  <div className="w-full space-y-3 bg-gray-50 p-4 rounded-xl border border-gray-100 text-left mb-6">
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-500">Parameters</span>
                      <span className="font-medium text-gray-900">{selectedVibe} • {format}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-500">Brand Voice</span>
                      <span className="font-medium text-gray-900 truncate max-w-[150px]">{appState.brand.toneOfVoice}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleGenerate}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-bold text-base transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-5 h-5" />
                  <span>Generate Content</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: LOADING */}
          {step === 2 && (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
              <LoadingSequence onComplete={() => setStep(3)} />
            </div>
          )}

          {/* STEP 3: PREVIEW & EDIT */}
          {step === 3 && generatedResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">

              {/* Left: Image Result */}
              <div className="flex flex-col gap-4">
                <div className="bg-gray-100/50 rounded-xl p-6 border border-gray-200 flex items-center justify-center min-h-[400px]">
                  <img
                    src={generatedResult.imageUrl}
                    className="max-h-[500px] w-full object-cover rounded-lg shadow-md ring-1 ring-black/5"
                    style={{ aspectRatio: format.replace(':', '/') }}
                  />
                </div>
                <button
                  onClick={handleRegenerateImage}
                  disabled={isRegeneratingImage}
                  className={`self-center text-xs font-medium flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors ${
                    isRegeneratingImage
                      ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                      : 'text-emerald-700 hover:text-emerald-800 bg-emerald-50 border-emerald-100'
                  }`}
                >
                  <RefreshCw className={`w-3 h-3 ${isRegeneratingImage ? 'animate-spin' : ''}`} />
                  {isRegeneratingImage ? 'Regenerating...' : 'Regenerate Image Only'}
                </button>
              </div>

              {/* Right: Caption & Actions */}
              <div className="flex flex-col h-full bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-widest">Caption</label>
                    <button
                      onClick={handleRewriteCaption}
                      disabled={isRewritingCaption}
                      className={`text-xs flex items-center gap-1 ${
                        isRewritingCaption
                          ? 'text-gray-400 cursor-not-allowed'
                          : 'text-emerald-600 hover:underline'
                      }`}
                    >
                      <RefreshCw className={`w-3 h-3 ${isRewritingCaption ? 'animate-spin' : ''}`} />
                      {isRewritingCaption ? 'Rewriting...' : 'Rewrite'}
                    </button>
                  </div>
                  <textarea
                    className="w-full h-[300px] p-4 rounded-lg bg-gray-50 border border-gray-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none resize-none font-sans text-gray-800 text-sm leading-relaxed"
                    value={editedCaption}
                    onChange={(e) => setEditedCaption(e.target.value)}
                    placeholder="Write a caption..."
                  />

                  <div className="pt-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-widest mb-2 block">Details</label>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md">{selectedVibe}</span>
                      <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md">{format}</span>
                      <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md">{variant.name}</span>
                    </div>
                  </div>

                  {generatedResult.prompt && (
                    <div className="pt-4 border-t border-gray-200">
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-widest mb-2 block">AI Image Prompt</label>
                      <div className={`${generatedResult.imageUrl === (variant.image || product.image) ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'} border rounded-lg p-3`}>
                        <p className="text-xs leading-relaxed" style={{ color: generatedResult.imageUrl === (variant.image || product.image) ? '#78350f' : '#065f46' }}>{generatedResult.prompt}</p>
                        {generatedResult.imageUrl === (variant.image || product.image) && (
                          <p className="text-[10px] text-amber-600 mt-2 italic">⚠️ Image generation unavailable. Add VITE_GOOGLE_API_KEY to .env.local to enable AI image generation.</p>
                        )}
                        {generatedResult.imageUrl !== (variant.image || product.image) && (
                          <p className="text-[10px] text-emerald-600 mt-2 italic">✓ Image generated with Gemini (Nano Banana)</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-5 bg-gray-50 border-t border-gray-200">
                  {actionError && (
                    <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {actionError}
                    </div>
                  )}
                  {!showSchedulePicker ? (
                    <div className="grid grid-cols-3 gap-3">
                      <button
                        onClick={() => void handleSave(false)}
                        disabled={isSaving || isPostingNow}
                        className="px-4 py-2.5 text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 font-medium text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <Save className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Save to Library'}
                      </button>
                      <button
                        onClick={() => setShowSchedulePicker(true)}
                        disabled={isSaving || isPostingNow}
                        className="px-4 py-2.5 bg-emerald-600 text-white border border-transparent rounded-lg hover:bg-emerald-700 font-medium text-sm shadow-sm flex items-center justify-center gap-2 transition-all transform active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <CalendarIcon className="w-4 h-4" /> Schedule
                      </button>
                      <button
                        onClick={() => void handlePostNow()}
                        disabled={isSaving || isPostingNow || !appState.integrations.meta.isConnected}
                        className="px-4 py-2.5 bg-blue-600 text-white border border-transparent rounded-lg hover:bg-blue-700 font-medium text-sm shadow-sm flex items-center justify-center gap-2 transition-all transform active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
                        title={appState.integrations.meta.isConnected ? 'Publish to Instagram now' : 'Connect Instagram first'}
                      >
                        <Send className="w-4 h-4" /> {isPostingNow ? 'Posting...' : 'Post Now'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-gray-700 uppercase tracking-widest">Schedule Post</label>
                        <button
                          onClick={() => setShowSchedulePicker(false)}
                          className="text-xs text-gray-500 hover:text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-gray-500 mb-1.5">Date</label>
                          <div className="relative">
                            <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                              type="date"
                              value={scheduleDate}
                              onChange={(e) => setScheduleDate(e.target.value)}
                              min={new Date().toISOString().split('T')[0]}
                              className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-white border border-gray-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-700"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 mb-1.5">Time</label>
                          <div className="relative">
                            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                              type="time"
                              value={scheduleTime}
                              onChange={(e) => setScheduleTime(e.target.value)}
                              className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-white border border-gray-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-700"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3">
                        <p className="text-xs text-emerald-800">
                          <span className="font-semibold">Scheduled for:</span>{' '}
                          {new Date(`${scheduleDate}T${scheduleTime}`).toLocaleString('en-US', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                            hour12: true
                          })}
                        </p>
                      </div>

                      <button
                        onClick={() => void handleScheduleConfirm()}
                        disabled={isSaving || isPostingNow}
                        className="w-full px-4 py-3 bg-emerald-600 text-white border border-transparent rounded-lg hover:bg-emerald-700 font-medium text-sm shadow-sm flex items-center justify-center gap-2 transition-all transform active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <CalendarIcon className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Confirm Schedule'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
