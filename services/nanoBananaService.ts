// Nano Banana Image Generator API Integration
// "Nano Banana" is Google's codename for Gemini's native image generation

export interface NanoBananaRequest {
    prompt: string;
    width: number;
    height: number;
    referenceImageUrl?: string;
}

export interface NanoBananaResponse {
    candidates?: Array<{
        content?: {
            parts?: Array<{
                text?: string;
                inlineData?: {
                    mimeType: string;
                    data: string; // base64 encoded image
                }
            }>
        }
    }>;
    error?: {
        message: string;
        code: number;
    };
}

// Map dimensions to Gemini's aspect ratios and sizes
const getImageConfig = (width: number, height: number) => {
    const ratio = width / height;

    // Determine aspect ratio
    let aspectRatio = '1:1';
    if (ratio > 1.1) aspectRatio = '16:9';
    else if (ratio < 0.9) aspectRatio = '9:16';
    else if (Math.abs(ratio - 4/5) < 0.1) aspectRatio = '4:5';

    // Determine size (1K, 2K, or 4K)
    const maxDim = Math.max(width, height);
    let imageSize = '1K';
    if (maxDim > 1500) imageSize = '2K';
    if (maxDim > 2500) imageSize = '4K';

    return { aspectRatio, imageSize };
};

// Convert image URL to base64
const imageUrlToBase64 = async (imageUrl: string): Promise<{ data: string; mimeType: string } | null> => {
    try {
        // Handle data URLs directly (common in local upload flows)
        if (imageUrl.startsWith('data:')) {
            const match = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
            if (!match) {
                console.warn('Invalid data URL reference image');
                return null;
            }
            return {
                mimeType: match[1] || 'image/png',
                data: match[2],
            };
        }

        const response = await fetch(imageUrl);
        if (!response.ok) {
            console.warn('Failed to fetch reference image:', response.status);
            return null;
        }

        const blob = await response.blob();
        const mimeType = blob.type || 'image/png';

        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64 = reader.result as string;
                // Remove the data URL prefix to get just the base64 data
                const base64Data = base64.split(',')[1];
                resolve({ data: base64Data, mimeType });
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch (error) {
        console.error('Error converting image to base64:', error);
        return null;
    }
};

export const generateImageWithNanoBanana = async (
    prompt: string,
    width: number,
    height: number,
    referenceImageUrl?: string
): Promise<string | null> => {
    const apiKey = import.meta.env.VITE_GOOGLE_API_KEY || import.meta.env.API_KEY;

    if (!apiKey) {
        console.warn('Google API key not found. Set VITE_GOOGLE_API_KEY in .env.local');
        return null;
    }

    try {
        const { aspectRatio, imageSize } = getImageConfig(width, height);

        // Use Gemini 2.5 Flash Image (Nano Banana)
        const model = 'gemini-2.5-flash-image';
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

        // Build the parts array - include reference image if provided
        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

        // If we have a reference image, include it first
        if (referenceImageUrl) {
            const imageData = await imageUrlToBase64(referenceImageUrl);
            if (imageData) {
                parts.push({
                    inlineData: {
                        mimeType: imageData.mimeType,
                        data: imageData.data
                    }
                });
                // Update prompt to reference the provided image
                parts.push({
                    text: `Here is the product image. ${prompt} IMPORTANT: The generated image MUST feature this EXACT product with its specific design, colors, and graphics exactly as shown in the reference image. Do not change or simplify the product design.`
                });
            } else {
                // Fallback to text-only if image fetch fails
                parts.push({ text: prompt });
            }
        } else {
            parts.push({ text: prompt });
        }

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
                contents: [{
                    parts
                }],
                generationConfig: {
                    responseModalities: ['IMAGE'],
                    imageConfig: {
                        aspectRatio,
                        imageSize
                    }
                }
            }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            console.error(`Gemini API error (${response.status}):`, errorData);
            return null;
        }

        const data: NanoBananaResponse = await response.json();

        // Extract base64 image from response
        if (data.candidates && data.candidates.length > 0) {
            const parts = data.candidates[0].content?.parts || [];

            for (const part of parts) {
                if (part.inlineData?.data) {
                    // Convert base64 to data URL
                    const mimeType = part.inlineData.mimeType || 'image/png';
                    const base64Data = part.inlineData.data;
                    return `data:${mimeType};base64,${base64Data}`;
                }
            }
        }

        console.warn('Gemini API response did not contain image data');
        return null;
    } catch (error) {
        console.error('Error calling Gemini Image Generation API:', error);
        return null;
    }
};
