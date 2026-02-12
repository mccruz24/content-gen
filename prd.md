Product Name: AutoBrand Social
Version: 1.0 (MVP)
Status: Live / Development
Target Audience: DTC (Direct-to-Consumer) Founders, Shopify Store Owners, Social Media Managers.
1. Executive Summary
AutoBrand Social is a MicroSaaS dashboard designed to automate the creation of on-brand social media content for e-commerce stores. It bridges the gap between Shopify inventory and Instagram/Meta publishing by using Google Gemini AI to generate captions and content strategies based on strict brand guidelines. The app allows users to manage products, generate content assets, schedule posts, and maintain a consistent brand voice.
2. Core Features & Functional Requirements
2.1 Dashboard (/)
KPI Overview: Display high-level metrics:
Total Scheduled Posts.
Total Published Posts.
Product Coverage (Generated Products vs. Total Inventory).
Onboarding Checklist: A gamified progress tracking widget for:
Shopify Connection.
Brand Identity Setup.
Instagram Sync.
Activity Feed: A list of the next 3 upcoming scheduled posts with thumbnails, captions, and time.
Quick Actions: Prominent button to navigate to the Content Generator.
2.2 Product Inventory (/products)
Product List: Table view fetching data from the product state (mocked/Shopify).
Displays image, title, category, and variant count.
Variant Selection: Users can expand a product to see specific color/style variants.
Actionable Rows: Users can select a specific variant to trigger the Generator Modal.
Filtering: Basic UI controls for filtering and syncing with Shopify.
2.3 Content Generator (/generate)
This is the core value proposition. It exists as both a standalone page and a modal.
Input Modes:
Catalog Mode: Select a product and variant from the existing inventory.
Upload Mode: Upload a custom image and provide context (e.g., lifestyle shot).
Configuration:
Aspect Ratio: Square (1:1), Portrait (4:5), Story (9:16).
Content Strategy: Dropdown for post type (Product Spotlight, Launch, Sale, Educational, Lifestyle).
AI Processing:
Utilizes Google Gemini 1.5 Flash to analyze brand guidelines and product data.
Generates captions based on tone, forbidden words, and post type.
Note: Image generation is currently simulated using seeded Picsum images based on variant IDs.
Loading Experience: A 4-step animated sequence (Reading details -> Dreaming -> Branding -> Final Polish).
Review & Edit:
Image Preview: Shows the resulting image in the selected aspect ratio.
Caption Editor: Text area to edit the AI-generated caption.
Regenerate: Option to re-roll the caption using AI.
Save Actions: Save as "Draft" (goes to Library) or "Schedule" (goes to Calendar).
2.4 Brand Identity Engine (/brand)
A central settings page where the AI "brain" is configured.
Core Identity: Store Name, Website URL.
Social Config: Instagram URL, Language, Emoji usage policy (Yes/No).
Visual Guidelines:
Color Palette (Primary and Accent pickers).
Typography (Add/Remove font families).
Aesthetic Tag (Minimal, Luxury, Bold, Playful).
Strategic Narrative: Mission Statement and Unique Value Claims.
Brand Voice:
Tone description.
Vocabulary Whitelist: Words to encourage.
Vocabulary Blacklist: Words to avoid (e.g., "cheap", "blast").
2.5 Calendar (/calendar)
View: Monthly grid view.
Functionality:
Visualizes scheduled posts on their respective dates.
Displays post thumbnails and truncated captions.
Hover states for post details.
2.6 Content Library (/library)
Grid View: Displays all generated assets (Drafts, Scheduled, Posted, Failed).
Filtering & Search:
Search bar for filtering by caption text.
Dropdown filter by Post Status.
Asset Card:
Displays image with format badge (e.g., 4:5).
Status badge (color-coded).
Caption preview.
"Copy Caption" quick action.
2.7 Integrations (/integrations)
Platform Management: Connect/Disconnect external services.
Supported Platforms:
Shopify: Connects store URL (Simulated OAuth flow).
Meta (Facebook/Instagram): Connects business accounts (Simulated permission flow).
UI Feedback: Visual indicators (Connected/Disconnected badges, account names).
3. Technical Specifications
3.1 Tech Stack
Frontend Framework: React 19 (via ESM).
Routing: React Router DOM v7.
Styling: Tailwind CSS (via CDN).
Icons: Lucide React.
AI Integration: @google/genai SDK (Gemini 3 Flash Preview).
Build Tool: Client-side execution (ES modules via importmap).
3.2 UI/UX Design System
Design Language: Glassmorphism / Clean SaaS.
Components:
glass-panel: White background, subtle border, shadow, rounded corners.
glass-sidebar: Fixed left navigation.
Color Palette:
Background: Gray 100 (#F3F4F6).
Primary Action: Emerald 600 (#059669).
Text: Inter font family.
Animations: CSS-based fade-ins and custom scrollbars.
3.3 Data Model (State Management)
The app currently uses a centralized AppState interface passed down via props.
Products: Static mock data (MOCK_PRODUCTS) simulating a Shopify fetch.
Posts: Array of post objects containing status, format, and content.
Brand: BrandGuidelines object storing all configuration.
Integrations: Status flags and account names.
4. Limitations & Future Roadmap
Persistence: Currently, state is local and resets on reload (Mock Data). Next Step: Implement LocalStorage or Backend DB.
Image Generation: Currently mocks image generation using picsum.photos. Next Step: Integrate Imagen 3 or Midjourney API for real product-to-lifestyle generation.
Real Integration: Integrations are currently simulated UI flows. Next Step: Implement real OAuth for Shopify and Graph API for Meta.
Billing: Page exists but is empty. Next Step: Integrate Stripe.