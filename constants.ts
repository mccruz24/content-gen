import { Product, BrandGuidelines, Post } from './types';

// No mock products - products come from Shopify sync
export const MOCK_PRODUCTS: Product[] = [];

// Empty brand guidelines - user must fill in their own brand identity
export const DEFAULT_BRAND: BrandGuidelines = {
  storeName: '',
  websiteUrl: '',
  socialMediaUrl: '',
  language: 'English',
  useEmojis: true,

  primaryColor: '#6366f1',
  accentColor: '#f43f5e',
  brandFonts: [],
  visualAesthetic: 'Minimal',

  mainProducts: '',

  missionStatement: '',
  uniqueValueClaims: '',

  toneOfVoice: '',
  wordsToUse: '',
  avoidWords: '',

  goodCopyExamples: '',
  badCopyExamples: ''
};

// No initial posts - posts are created by the user
export const INITIAL_POSTS: Post[] = [];
