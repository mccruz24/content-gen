# AutoBrand Social - Product PRD and Development Log

Last Updated: February 12, 2026
Version: MVP+ (Active Development)

## 1. Product Overview
AutoBrand Social is a content operations app for DTC brands. It helps users generate on-brand social content from product catalog data or custom uploads, save assets to a shared library, schedule posts, and publish directly to Instagram.

Core outcome:
- Move from "idea to published post" in one flow, while preserving reusable content in the library.

## 2. Primary User Personas
- DTC Founder: Needs fast, consistent content creation.
- Social Media Manager: Needs batch generation, scheduling, and quick publish.
- Brand Operator: Needs brand-voice control and repeatable post quality.

## 3. Current Feature Set

### 3.1 Auth and Access
- Email/password auth via Supabase Auth.
- Protected routes for in-app pages.

### 3.2 Dashboard
- High-level funnel metrics from current posts.
- Quick navigation into generation and library workflows.

### 3.3 Products
- Catalog browsing with product and variant selection.
- Integration support for Shopify product sync (integration-dependent).

### 3.4 Generator Page (`/generate`)
- Two generation modes:
  - `Catalog`: choose product + variant from store catalog.
  - `Upload`: upload custom image and optionally describe idea.
- Input controls:
  - Target format (`1:1`, `4:5`, `9:16`).
  - Content strategy / vibe selection.
  - Optional idea prompt (drives generation direction).
- AI flow:
  - Image prompt generation from brand + product + idea context.
  - Image generation via Gemini/Nano Banana with reference image support.
  - Caption generation from generated image (vision path) or text fallback.
- Result actions:
  - `Save to Library`
  - `Schedule`
  - `Post Now`
- Reliability features:
  - Retry/fallback save behavior.
  - Explicit migration/setup warnings in Library when persistence is missing.

### 3.5 Generator Modal (Product-initiated flow)
- Mirrors generator capability with:
  - Idea input
  - Regenerate image / rewrite caption
  - Save/Schedule/Post Now actions
- Save action label aligned to `Save to Library`.

### 3.6 Library (`/library`)
- Grid of persisted generated posts.
- Filter/search by status and caption.
- Card actions:
  - Copy caption
  - Post now
  - Delete post (with storage cleanup)
- Setup tooling:
  - One-click persistence health check
  - Setup status banners and diagnostic output

### 3.7 Calendar (`/calendar`)
- Monthly view of scheduled posts.
- Scheduled post placement by date/time.

### 3.8 Integrations (`/integrations`)
- Meta connection flow (OAuth callback + token storage).
- Shopify integration support.
- Status display and disconnect handling.

### 3.9 Brand Guidelines
- Structured brand identity configuration used by generation prompts:
  - tone, mission, words to use/avoid, aesthetics, colors, etc.

## 4. Data and Status Model

### 4.1 Post Lifecycle Statuses
- `Library` (saved reusable content)
- `Scheduled`
- `Posted`
- `Failed`
- Backward compatibility remains for historical `Draft` rows, normalized to `Library` in app logic.

### 4.2 Persistence
- Post metadata stored in Supabase table `scheduled_posts`.
- Generated/uploaded images stored in Supabase Storage bucket `post-images`.

## 5. Technical Architecture

### 5.1 Frontend
- React + TypeScript + Vite
- State in app container (`App.tsx`) with service-layer persistence
- Supabase JS client for auth, database, storage, and edge function invocation

### 5.2 Backend (Supabase)
- Postgres table: `scheduled_posts`
- Storage bucket: `post-images` with per-user policies
- Edge functions:
  - `meta-auth-start`
  - `meta-auth-callback`
  - `meta-instagram-profile`
  - `meta-instagram-publish`
  - `scheduled-posts-publisher`

### 5.3 Security and Access
- Row-level access controls for user-owned post rows.
- Storage path ownership model (`user_id/...`).
- Function-level manual token validation for `meta-instagram-publish`.

## 6. User Journey Flows

### 6.1 Generate from Catalog
1. User selects product variant.
2. User selects format + strategy and optional idea.
3. App generates image prompt and generated image.
4. App generates caption aligned to image and brand voice.
5. User edits caption if needed.
6. User chooses:
   - Save to Library
   - Schedule (auto-saved then scheduled)
   - Post Now (auto-saved then published)

### 6.2 Generate from Upload
1. User uploads source image and optional idea.
2. App uses image as reference input for generated creative.
3. App displays generated output (not the raw upload unless fallback).
4. App generates/editable caption.
5. User saves/schedules/posts via same action model.

### 6.3 Post Now
1. Ensure content is saved in library first.
2. Invoke `meta-instagram-publish`.
3. On success: update post status to `Posted` and store media/permalink.
4. On failure: set status `Failed` with surfaced reason.

## 7. Known Operational Notes
- `meta-instagram-publish` is deployed with `verify_jwt = false` and performs manual auth validation internally. This avoids gateway JWT rejection loops seen during development.
- Meta account must remain connected with valid page/account linkage and publish permissions.

## 8. Development Log

Use one section per day.

Template:
- Date:
- Summary:
- Features Added:
- Fixes:
- Infra/Migrations:
- Notes/Follow-ups:

### Date: February 12, 2026
Summary:
- Stabilized end-to-end content persistence and publishing flows.

Features Added:
- Save/Schedule/Post Now across Generator and GeneratorModal.
- Idea-driven generation support in Generator page.
- Library actions: Post now, delete, health check.

Fixes:
- Upload/generation path improved to reliably show generated image output.
- Image persistence hardened with better blob/data handling and compression fallback.
- Publish pipeline improved with container readiness polling/retry logic.
- Error surfacing improved to show underlying edge/API reasons.

Infra/Migrations:
- Added storage bucket/policy migration for `post-images`.
- Added status migration from `Draft` to `Library`.
- Increased post image storage size limit.

Notes/Follow-ups:
- Continue observing Meta token/auth stability in production-like usage.
- Add UX success feedback with Instagram permalink after publish.
