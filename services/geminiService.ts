import { Product, BrandGuidelines, ProductVariant, Vibe } from '../types';

const VIBE_PROMPTS = {
  'Lifestyle Shot': {
    image: `Lifestyle photography of a person wearing or using [PRODUCT_NAME] [VARIANT_INFO]. The model should match the brand's target customer demographic. Natural setting that reflects the brand's aesthetic. The product is clearly visible and being used in context. Authentic, relatable moment. Professional photography with natural lighting.`,
    caption: `relatable, aspirational, lifestyle-focused`
  },
  'Product Spotlight': {
    image: `Clean product photography of [PRODUCT_NAME] [VARIANT_INFO] as the hero. Minimal distractions, professional studio setup or clean flat lay. The product is centered, fully visible, and beautifully lit. Background complements the brand colors. High-end e-commerce style with attention to texture and details.`,
    caption: `product-focused, clean, highlighting features`
  },
  'Announcement': {
    image: `Eye-catching announcement-style image featuring [PRODUCT_NAME] [VARIANT_INFO]. Bold, attention-grabbing composition. The product is prominently displayed with a sense of excitement and newness. Modern, energetic vibe. Clean background that allows for text overlay space if needed.`,
    caption: `exciting, newsworthy, launch-focused`
  },
  'Discount/Offer': {
    image: `Promotional image showcasing [PRODUCT_NAME] [VARIANT_INFO] in an appealing way. Bright, inviting composition that suggests value and urgency. The product looks desirable and high-quality despite being on sale. Clean, modern aesthetic with space for promotional messaging.`,
    caption: `value-driven, urgent, promotional`
  },
  'Testimonial/UGC': {
    image: `Authentic user-generated content style photo of [PRODUCT_NAME] [VARIANT_INFO]. Casual, real-life setting that feels genuine and unpolished in a good way. The product is being used or displayed naturally. Relatable, trustworthy vibe. Natural lighting, smartphone photography aesthetic.`,
    caption: `authentic, social proof, community-driven`
  },
  'Behind the Scenes': {
    image: `Behind-the-scenes glimpse featuring [PRODUCT_NAME] [VARIANT_INFO]. Shows the making, packaging, or story behind the product. Authentic, transparent feel. The product is visible but the focus is on the process or people. Builds brand connection and trust.`,
    caption: `transparent, storytelling, brand-building`
  }
};

const buildSystemInstructions = (brand: BrandGuidelines) => {
  return `
    You are the expert social media manager for "${brand.storeName}".

    BRAND IDENTITY:
    - Brand Name: ${brand.storeName}
    - Main Products: ${brand.mainProducts || 'Various products'}
    - Mission: ${brand.missionStatement}
    - Unique Value Proposition: ${brand.uniqueValueClaims}
    - Visual Aesthetic: ${brand.visualAesthetic}

    BRAND VOICE:
    - Tone of Voice: ${brand.toneOfVoice}
    - Language: ${brand.language}
    - Emoji Usage: ${brand.useEmojis ? 'Allowed (use tastefully)' : 'Strictly NO emojis'}

    VISUAL IDENTITY:
    - Primary Color: ${brand.primaryColor}
    - Accent Color: ${brand.accentColor}
    - Typography: ${brand.brandFonts.join(', ') || 'Not specified'}

    VOCABULARY:
    - Keywords to USE: ${brand.wordsToUse}
    - Keywords to AVOID: ${brand.avoidWords}

    STYLE GUIDE:
    - Good Caption Style: "${brand.goodCopyExamples.replace(/\n/g, ' | ')}"
    - Bad Caption Style: "${brand.badCopyExamples.replace(/\n/g, ' | ')}"

    Your goal is to write engaging, on-brand content that sounds human and authentic.
    `;
};

export const generateCaption = async (product: Product, variant: ProductVariant | null, brand: BrandGuidelines, vibe: Vibe): Promise<string> => {
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY || process.env.API_KEY;
  const variantText = variant ? `Variant: ${variant.name}` : '';
  const vibeInfo = VIBE_PROMPTS[vibe] || VIBE_PROMPTS['Lifestyle Shot'];

  if (!apiKey) {
    return new Promise(resolve => setTimeout(() => resolve(`(Demo) Experience the ${product.title}. ${brand.missionStatement.split('.')[0]}. #Lumina`), 1500));
  }

  const prompt = `
    ${buildSystemInstructions(brand)}

    TASK: Write an Instagram caption that matches this brand's voice and the selected vibe.

    PRODUCT INFO:
    Product: ${product.title}
    ${variantText}
    Category: ${product.category}
    Features: ${product.tags.join(', ')}

    VIBE CONTEXT:
    Selected Vibe: ${vibe}
    Vibe Description: ${vibeInfo.caption}

    CONSTRAINT:
    - Keep it under 60 words.
    - Include 3-5 relevant hashtags.
    - Avoid these words: ${brand.avoidWords}

    OUTPUT: Return ONLY the caption text, nothing else.
  `;

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }]
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Gemini API error:', errorData);
      return "Error generating caption. Please check API key.";
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || "Could not generate caption.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Error generating caption. Please check API key.";
  }
};

export const generateCaptionCustom = async (context: string, brand: BrandGuidelines, postType: string): Promise<string> => {
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY || process.env.API_KEY;

  if (!apiKey) {
    return new Promise(resolve => setTimeout(() => resolve(`(Demo) ${context}. ${brand.toneOfVoice} vibes. #${brand.storeName}`), 1500));
  }

  const prompt = `
    ${buildSystemInstructions(brand)}

    TASK: Write an Instagram caption for a custom image.
    Image Description/Context: "${context}"

    Context: This is a "${postType}" post.
    Constraint: Keep it under 60 words. Include 3-5 relevant hashtags.

    OUTPUT: Return ONLY the caption text, nothing else.
  `;

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }]
      }),
    });

    if (!response.ok) {
      console.error('Gemini API error generating custom caption');
      return "Error generating caption.";
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || "Could not generate caption.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Error generating caption.";
  }
};

// Generate caption based on the actual generated image using Gemini 2.5 Flash vision
export const generateCaptionFromImage = async (
  imageDataUrl: string,
  product: Product,
  variant: ProductVariant | null,
  brand: BrandGuidelines,
  vibe: Vibe
): Promise<string> => {
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY || process.env.API_KEY;

  if (!apiKey) {
    console.warn('No API key found for caption generation');
    return `(Demo) Experience the ${product.title}. ${brand.missionStatement.split('.')[0]}. #Lumina`;
  }

  const vibeInfo = VIBE_PROMPTS[vibe] || VIBE_PROMPTS['Lifestyle Shot'];
  const variantText = variant ? ` (${variant.name})` : '';

  try {
    // Extract base64 data and mime type from data URL
    const matches = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) {
      console.error('Invalid image data URL format, falling back to text-only caption');
      return generateCaption(product, variant, brand, vibe);
    }

    const mimeType = matches[1];
    const base64Data = matches[2];

    // Use Gemini 2.0 Flash for vision tasks
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data
              }
            },
            {
              text: `${buildSystemInstructions(brand)}

TASK: Write an Instagram caption for this image that matches the brand's voice.

CONTEXT:
- Product: ${product.title}${variantText}
- Vibe: ${vibe} (${vibeInfo.caption})

IMPORTANT INSTRUCTIONS:
- Look at the image and describe what's happening in a way that connects with the audience
- The caption should match what's actually shown in the image (the person, setting, mood, activity)
- Keep it under 60 words
- Include 3-5 relevant hashtags
- Avoid these words: ${brand.avoidWords}

OUTPUT: Return ONLY the caption text, nothing else.`
            }
          ]
        }]
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Gemini vision API error:', errorData);
      // Fallback to text-only caption generation
      return generateCaption(product, variant, brand, vibe);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (text) {
      return text;
    }

    console.warn('No text in Gemini response, falling back to text-only caption');
    return generateCaption(product, variant, brand, vibe);
  } catch (error) {
    console.error('Error generating caption from image:', error);
    return generateCaption(product, variant, brand, vibe);
  }
};

export const generateImageDescription = async (product: Product, variant: ProductVariant | null, brand: BrandGuidelines, vibe: Vibe, customIdea?: string): Promise<string> => {
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY || process.env.API_KEY;
  const vibeTemplate = VIBE_PROMPTS[vibe]?.image || VIBE_PROMPTS['Lifestyle Shot'].image;

  const variantInfo = variant ? `(${variant.name})` : '';
  let basePrompt = vibeTemplate
    .replace('[PRODUCT_NAME]', product.title)
    .replace('[VARIANT_INFO]', variantInfo);

  // If user provided custom idea, prepend it
  if (customIdea && customIdea.trim()) {
    basePrompt = `${customIdea}. ${basePrompt}`;
  }

  if (!apiKey) {
    return basePrompt;
  }

  const prompt = `
    You are creating an image generation prompt for "${brand.storeName}", a brand that sells ${brand.mainProducts || 'various products'}.

    BRAND CONTEXT:
    - Brand Mission: ${brand.missionStatement}
    - Unique Value: ${brand.uniqueValueClaims}
    - Brand Tone: ${brand.toneOfVoice}

    BASE SCENE DESCRIPTION:
    ${basePrompt}

    BRAND VISUAL IDENTITY:
    - Overall Aesthetic: ${brand.visualAesthetic}
    - Primary Brand Color: ${brand.primaryColor} (use subtly in the scene if appropriate - in backgrounds, props, or lighting tones)
    - Accent Brand Color: ${brand.accentColor} (use sparingly for visual interest)
    - Typography Style: ${brand.brandFonts.join(', ') || 'Clean, modern fonts'} (this informs the overall feel - ${brand.brandFonts.includes('Playfair Display') ? 'elegant/classic' : 'modern/clean'})

    PRODUCT DETAILS:
    - Product: ${product.title}
    - Variant: ${variant?.name || 'Default'}
    - Category: ${product.category}
    - Tags: ${product.tags.join(', ')}

    INSTRUCTIONS:
    Create a detailed, vivid image generation prompt that:
    1. Showcases the product as the clear focal point
    2. Reflects the brand's ${brand.visualAesthetic.toLowerCase()} aesthetic
    3. Incorporates brand colors naturally into the scene (lighting, background elements, props)
    4. Matches the brand's tone: ${brand.toneOfVoice}
    5. Creates an Instagram-ready composition
    6. Ensures the product is fully visible and not cropped
    7. No text, logos, or watermarks in the image

    OUTPUT: Return ONLY the final detailed image prompt string, nothing else.
  `;

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }]
      }),
    });

    if (!response.ok) {
      console.error('Gemini API error generating image description');
      return basePrompt;
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || basePrompt;
  } catch (e) {
    console.error('Error generating image description:', e);
    return basePrompt;
  }
}
