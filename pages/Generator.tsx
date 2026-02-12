import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppState, Product, Post, ProductVariant } from '../types';
import LoadingSequence from '../components/LoadingSequence';
import { generateCaption, generateImageDescription, generateCaptionCustom, generateCaptionFromImage } from '../services/geminiService';
import { generateImageWithNanoBanana } from '../services/nanoBananaService';
import { publishToInstagram } from '../services/integrations';
import { isEphemeralImageUrl } from '../services/postImages';
import { ArrowLeft, RefreshCw, Calendar as CalendarIcon, Save, Sparkles, Check, Upload, Image as ImageIcon, ShoppingBag } from 'lucide-react';

interface GeneratorProps {
  state: AppState;
}

const ASPECT_RATIOS = [
  { id: '1:1', label: 'Square', sub: '1:1', dims: '1080x1080' },
  { id: '4:5', label: 'Portrait', sub: '4:5', dims: '1080x1350' },
  { id: '9:16', label: 'Story', sub: '9:16', dims: '1080x1920' },
];

export const Generator: React.FC<GeneratorProps> = ({ state }) => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [mode, setMode] = useState<'catalog' | 'upload'>('catalog');

  // Catalog State
  const [selection, setSelection] = useState<{ product: Product; variant: ProductVariant } | null>(null);
  const [catalogIdea, setCatalogIdea] = useState('');

  // Upload State
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadContext, setUploadContext] = useState('');

  // Common State
  const [format, setFormat] = useState('1:1');
  const [postType, setPostType] = useState('Product Spotlight');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPostingNow, setIsPostingNow] = useState(false);
  const [generatedResult, setGeneratedResult] = useState<{ caption: string, imageUrl: string } | null>(null);
  const [editedCaption, setEditedCaption] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [retryMode, setRetryMode] = useState<'library' | 'schedule' | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setUploadedImage(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    const canGenerate = (mode === 'catalog' && selection) || (mode === 'upload' && uploadedImage);
    if (!canGenerate) return;

    setStep(2);
    setIsGenerating(true);

    let caption = '';
    let imageUrl = '';

    if (mode === 'catalog' && selection) {
      const width = 1080;
      const height = format === '1:1' ? 1080 : format === '4:5' ? 1350 : 1920;
      const prompt = await generateImageDescription(
        selection.product,
        selection.variant,
        state.brand,
        postType as any,
        catalogIdea
      );
      const generatedImageUrl = await generateImageWithNanoBanana(
        prompt,
        width,
        height,
        selection.variant.image || selection.product.image
      );
      imageUrl = generatedImageUrl || selection.variant.image || selection.product.image;

      if (generatedImageUrl && generatedImageUrl.startsWith('data:')) {
        caption = await generateCaptionFromImage(
          generatedImageUrl,
          selection.product,
          selection.variant,
          state.brand,
          postType as any
        );
      } else {
        caption = await generateCaption(selection.product, selection.variant, state.brand, postType as any);
      }
    } else if (mode === 'upload' && uploadedImage) {
      const width = 1080;
      const height = format === '1:1' ? 1080 : format === '4:5' ? 1350 : 1920;
      const uploadIdea = (uploadContext.trim() || 'Create a polished social media image based on this uploaded reference image.')
        + ' Generate a NEW composition and scene. Keep the same subject/product identity, but do not reuse the exact original framing or background.';

      const generatedImageUrl = await generateImageWithNanoBanana(
        uploadIdea,
        width,
        height,
        uploadedImage
      );

      imageUrl = generatedImageUrl || uploadedImage;

      if (generatedImageUrl && generatedImageUrl.startsWith('data:')) {
        caption = await generateCaptionFromImage(
          generatedImageUrl,
          {
            id: 'uploaded-image',
            title: 'Custom Upload',
            price: '',
            image: uploadedImage,
            category: postType,
            tags: [],
            variants: [],
          },
          null,
          state.brand,
          postType as any
        );
      } else {
        caption = await generateCaptionCustom(uploadIdea, state.brand, postType);
      }
    }

    setGeneratedResult({ caption, imageUrl });
    setEditedCaption(caption);
  };

  const handleLoadingComplete = () => {
    setIsGenerating(false);
    setStep(3);
  };

  const buildPost = (schedule: boolean): Post => ({
    id: `post-${Date.now()}`,
    productId: mode === 'catalog' ? selection?.product.id : undefined,
    variantId: mode === 'catalog' ? selection?.variant.id : undefined,
    imageUrl: generatedResult?.imageUrl || '',
    caption: editedCaption,
    status: schedule ? 'Scheduled' : 'Library',
    format: format as any,
    createdAt: new Date(),
    scheduledDate: schedule ? new Date(Date.now() + 86400000) : undefined
  });

  const savePost = async (schedule: boolean, options?: { skipImageUpload?: boolean }) => {
    if (!generatedResult) return;

    const newPost = buildPost(schedule);

    try {
      setIsSaving(true);
      setSaveError(null);
      setRetryMode(schedule ? 'schedule' : 'library');
      const savedPost = await state.addPost(newPost, options);
      return savedPost;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save post.';
      setSaveError(message);
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async (schedule: boolean) => {
    try {
      await savePost(schedule);
      navigate(schedule ? '/calendar' : '/library');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save post.';
      window.alert(message);
    }
  };

  const handlePublishNow = async () => {
    if (!generatedResult) return;
    if (!state.integrations.meta.isConnected) {
      window.alert('Connect Instagram first from Integrations.');
      return;
    }

    let savedPost: Post | undefined;
    try {
      setIsPostingNow(true);
      savedPost = await savePost(false);
      if (!savedPost) return;

      const result = await publishToInstagram(savedPost.imageUrl, editedCaption);
      await state.updatePost(savedPost.id, {
        status: 'Posted',
        instagramMediaId: result.mediaId,
        instagramPermalink: result.permalink,
        scheduledDate: undefined,
        errorMessage: undefined,
      });
      navigate('/library');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to publish now.';
      if (savedPost) {
        try {
          await state.updatePost(savedPost.id, {
            status: 'Failed',
            errorMessage: message,
          });
        } catch {
          // Rollback handled in App state layer
        }
      }
      window.alert(message);
    } finally {
      setIsPostingNow(false);
    }
  };

  // Step 1: Selection
  if (step === 1) {
    return (
      <div className="max-w-6xl mx-auto animate-fade-in pb-12">
        <h1 className="text-2xl font-bold mb-8 text-gray-900 tracking-tight">Generator</h1>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Left Column - Selection / Upload */}
          <div className="md:col-span-7 space-y-6">

            {/* Mode Toggle */}
            <div className="flex bg-white p-1 rounded-lg border border-gray-200 w-fit">
              <button
                onClick={() => setMode('catalog')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${mode === 'catalog' ? 'bg-gray-100 text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
              >
                <ShoppingBag className="w-4 h-4" /> Catalog
              </button>
              <button
                onClick={() => setMode('upload')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${mode === 'upload' ? 'bg-gray-100 text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
              >
                <Upload className="w-4 h-4" /> Upload
              </button>
            </div>

            {mode === 'catalog' ? (
              <div className="glass-panel p-6">
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Select Source</label>
                <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                  {state.products.map(p => (
                    <div key={p.id}>
                      <h4 className="font-semibold text-gray-800 mb-3 text-sm">{p.title}</h4>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                        {p.variants.map(variant => {
                          const isSelected = selection?.variant.id === variant.id;
                          return (
                            <div
                              key={variant.id}
                              onClick={() => setSelection({ product: p, variant })}
                              className={`relative group cursor-pointer rounded-lg p-2 border transition-all duration-200 ${isSelected
                                  ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                                  : 'bg-white border-gray-200 hover:border-gray-300'
                                }`}
                            >
                              <div className="relative aspect-square mb-2 overflow-hidden rounded-md bg-gray-100">
                                <img src={variant.image} className="w-full h-full object-cover" alt={variant.name} />
                                {isSelected && (
                                  <div className="absolute inset-0 bg-emerald-900/10 flex items-center justify-center">
                                    <div className="w-5 h-5 bg-emerald-500 rounded-full text-white flex items-center justify-center">
                                      <Check className="w-3 h-3" />
                                    </div>
                                  </div>
                                )}
                              </div>
                              <div className="text-center">
                                <p className={`text-xs font-medium truncate ${isSelected ? 'text-emerald-700' : 'text-gray-600'}`}>{variant.name}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6">
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Describe Your Idea (Optional)</label>
                  <textarea
                    value={catalogIdea}
                    onChange={(e) => setCatalogIdea(e.target.value)}
                    placeholder="Describe the concept you want the AI image and caption to follow..."
                    className="w-full h-24 p-3 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none resize-none text-sm text-gray-900"
                  />
                </div>
              </div>
            ) : (
              <div className="glass-panel p-8 min-h-[400px]">
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Upload Asset</label>
                    <label className="flex flex-col items-center justify-center w-full h-64 border-2 border-gray-200 border-dashed rounded-xl cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors relative overflow-hidden group">
                      {uploadedImage ? (
                        <img src={uploadedImage} alt="Upload preview" className="w-full h-full object-contain p-4 z-10" />
                      ) : (
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <ImageIcon className="w-8 h-8 text-gray-300 mb-3" />
                          <p className="mb-1 text-sm text-gray-500 font-medium">Click to upload image</p>
                          <p className="text-xs text-gray-400">Supported formats: PNG, JPG</p>
                        </div>
                      )}
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Describe Your Idea (Optional)</label>
                    <input
                      type="text"
                      value={uploadContext}
                      onChange={(e) => setUploadContext(e.target.value)}
                      placeholder="Describe the image context..."
                      className="w-full px-4 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm text-gray-900"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Controls */}
          <div className="md:col-span-5 space-y-6">
            <div className="glass-panel p-6 h-full flex flex-col sticky top-6">
              <div className="space-y-8 flex-1">
                <div>
                  <label className="block text-xs font-bold text-gray-900 uppercase tracking-wide mb-3">Target Format</label>
                  <div className="grid grid-cols-3 gap-2">
                    {ASPECT_RATIOS.map(r => (
                      <button
                        key={r.id}
                        onClick={() => setFormat(r.id)}
                        className={`py-3 px-1 rounded-xl border text-center transition-all duration-200 flex flex-col items-center justify-center gap-1 ${format === r.id
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md transform scale-105'
                            : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                          }`}
                      >
                        <span className="text-xs font-bold">{r.label}</span>
                        <span className={`text-[10px] ${format === r.id ? 'text-emerald-100' : 'text-gray-400'}`}>{r.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-900 uppercase tracking-wide mb-3">Content Strategy</label>
                  <div className="relative">
                    <select
                      value={postType}
                      onChange={(e) => setPostType(e.target.value)}
                      className="w-full appearance-none rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-gray-700 transition-colors"
                    >
                      <option>Product Spotlight</option>
                      <option>Launch Announcement</option>
                      <option>Sale / Promotion</option>
                      <option>Educational / Tips</option>
                      <option>Lifestyle / Mood</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center px-3 pointer-events-none text-gray-500">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-gray-100">
                <button
                  onClick={handleGenerate}
                  disabled={mode === 'catalog' ? !selection : (!uploadedImage || !uploadContext)}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white py-3.5 rounded-xl font-bold text-sm shadow-lg shadow-emerald-200 transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Content</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Loading
  if (step === 2) {
    return (
      <div className="max-w-xl mx-auto mt-20">
        <LoadingSequence onComplete={handleLoadingComplete} />
      </div>
    );
  }

  // Step 3: Result
  return (
    <div className="max-w-6xl mx-auto animate-fade-in pb-12">
      <div className="flex items-center justify-between mb-8">
        <button onClick={() => setStep(1)} className="flex items-center text-gray-500 hover:text-gray-900 transition-colors text-sm font-medium px-4 py-2 rounded-lg hover:bg-white">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </button>
        <div className="flex gap-3">
          <button
            onClick={() => void handleSave(false)}
            disabled={isSaving || isPostingNow}
            className="px-4 py-2 text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 font-medium text-sm flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Save to Library'}
          </button>
          <button
            onClick={() => void handleSave(true)}
            disabled={isSaving || isPostingNow}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium text-sm shadow-sm flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <CalendarIcon className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Schedule'}
          </button>
          <button
            onClick={() => void handlePublishNow()}
            disabled={isSaving || isPostingNow || !state.integrations.meta.isConnected}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium text-sm shadow-sm flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            title={state.integrations.meta.isConnected ? 'Publish to Instagram now' : 'Connect Instagram first'}
          >
            <Sparkles className="w-4 h-4" /> {isPostingNow ? 'Posting...' : 'Post Now'}
          </button>
        </div>
      </div>

      {saveError && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-wrap items-center gap-3">
          <span>{saveError}</span>
          <button
            onClick={() => retryMode && void handleSave(retryMode === 'schedule')}
            className="px-3 py-1.5 rounded-md bg-white border border-amber-300 hover:bg-amber-100"
          >
            Retry
          </button>
          {generatedResult && !isEphemeralImageUrl(generatedResult.imageUrl) && (
            <button
              onClick={() => retryMode && void savePost(retryMode === 'schedule', { skipImageUpload: true }).then(() => navigate(retryMode === 'schedule' ? '/calendar' : '/library')).catch(() => {})}
              className="px-3 py-1.5 rounded-md bg-white border border-amber-300 hover:bg-amber-100"
            >
              Save Without Upload
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Image Preview */}
        <div className="glass-panel p-4 flex items-center justify-center bg-gray-100 border border-gray-200">
          <img
            src={generatedResult?.imageUrl}
            alt="Generated Content"
            className="rounded-lg shadow-sm w-full object-cover"
            style={{
              aspectRatio: format.replace(':', '/')
            }}
          />
        </div>

        {/* Editor */}
        <div className="space-y-6">
          <div className="glass-panel p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide">Caption Editor</h3>
              <button
                onClick={async () => {
                  if (mode === 'catalog' && selection) {
                    const newCap = await generateCaption(selection.product, selection.variant, state.brand, postType);
                    setEditedCaption(newCap);
                  } else if (mode === 'upload' && uploadContext) {
                    const newCap = await generateCaptionCustom(uploadContext, state.brand, postType);
                    setEditedCaption(newCap);
                  }
                }}
                className="text-xs font-medium flex items-center gap-1.5 text-emerald-600 hover:text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-100"
              >
                <RefreshCw className="w-3 h-3" /> Regenerate
              </button>
            </div>
            <textarea
              className="w-full h-48 p-3 rounded-lg bg-gray-50 border border-gray-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none resize-none font-sans text-gray-700 leading-relaxed text-sm"
              value={editedCaption}
              onChange={(e) => setEditedCaption(e.target.value)}
            />
            <div className="mt-4 flex gap-2 flex-wrap">
              {['#Lumina', `#${postType.replace(/\s/g, '')}`, '#Lifestyle'].map(tag => (
                <span key={tag} className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-md font-medium border border-gray-200">{tag}</span>
              ))}
            </div>
          </div>

          <div className="glass-panel p-6">
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-500">Format</span>
                <span className="font-mono text-gray-700 bg-gray-100 px-2 py-0.5 rounded text-xs">{format}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-100">
                <span className="text-gray-500">Source</span>
                <span className="font-medium text-gray-900">
                  {mode === 'catalog' ? selection?.product.title : 'Custom Upload'}
                </span>
              </div>
              {mode === 'catalog' && (
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-500">Variant</span>
                  <span className="font-medium text-gray-900">{selection?.variant.name}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
