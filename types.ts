export interface ProductVariant {
  id: string;
  name: string;
  image: string;
}

export interface Product {
  id: string;
  title: string;
  price: string;
  image: string;
  category: string;
  tags: string[];
  variants: ProductVariant[];
}

export interface BrandGuidelines {
  // Who you are
  storeName: string;
  websiteUrl: string;

  // Social & Language
  socialMediaUrl: string;
  language: string;
  useEmojis: boolean;

  // Visuals
  primaryColor: string;
  accentColor: string;
  brandFonts: string[];
  visualAesthetic: 'Minimal' | 'Luxury' | 'Bold' | 'Playful';

  // Products
  mainProducts: string; // Main products the brand sells (e.g., "t-shirts, hoodies, accessories")

  // Mission
  missionStatement: string;
  uniqueValueClaims: string;

  // Voice
  toneOfVoice: string;
  wordsToUse: string; // Comma separated
  avoidWords: string; // Comma separated

  // Examples
  goodCopyExamples: string; // Newline separated
  badCopyExamples: string; // Newline separated
}

export type PostStatus = 'Library' | 'Draft' | 'Generated' | 'Approved' | 'Scheduled' | 'Posted' | 'Failed';

export type Vibe = 'Lifestyle Shot' | 'Product Spotlight' | 'Announcement' | 'Discount/Offer' | 'Testimonial/UGC' | 'Behind the Scenes';

export interface Post {
  id: string;
  productId?: string;
  variantId?: string;
  imageUrl: string;
  caption: string;
  status: PostStatus;
  format: '1:1' | '4:5' | '9:16';
  vibe?: Vibe;
  scheduledDate?: Date;
  createdAt: Date;
  instagramMediaId?: string;
  instagramPermalink?: string;
  errorMessage?: string;
}

export interface InstagramProfile {
  id: string;
  username: string;
  name: string;
  profilePicture: string;
  followersCount: number;
  mediaCount: number;
}

export interface IntegrationStatus {
  isConnected: boolean;
  accountName?: string;
  connectedAt?: Date;
}

export interface AppState {
  products: Product[];
  posts: Post[];
  postsLoading: boolean;
  postsSetupRequired: boolean;
  brand: BrandGuidelines;
  integrations: {
    shopify: IntegrationStatus;
    meta: IntegrationStatus;
  };
  addPost: (post: Post, options?: { skipImageUpload?: boolean }) => Promise<Post>;
  updatePost: (id: string, updates: Partial<Post>) => Promise<void>;
  deletePost: (id: string) => Promise<void>;
  updateBrand: (updates: Partial<BrandGuidelines>) => void;
  updateIntegration: (platform: 'shopify' | 'meta', status: Partial<IntegrationStatus>) => void;
  updateProducts: (products: Product[]) => void;
}
