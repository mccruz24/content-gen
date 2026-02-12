import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { supabaseAdmin } from '../_shared/supabase-admin.ts';
import { corsHeaders } from '../_shared/cors.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Verify user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get Shopify integration from DB (using admin client to read token)
    const { data: integration, error: dbError } = await supabaseAdmin
      .from('user_integrations')
      .select('shopify_store_domain, shopify_access_token')
      .eq('user_id', user.id)
      .eq('platform', 'shopify')
      .eq('is_connected', true)
      .single();

    if (dbError || !integration) {
      return new Response(JSON.stringify({ error: 'Shopify not connected' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { limit = 50 } = await req.json().catch(() => ({}));

    // Fetch products from Shopify Admin API
    const shopifyResponse = await fetch(
      `https://${integration.shopify_store_domain}/admin/api/2024-10/products.json?limit=${limit}&fields=id,title,variants,images,product_type,tags`,
      {
        headers: {
          'X-Shopify-Access-Token': integration.shopify_access_token,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!shopifyResponse.ok) {
      const errText = await shopifyResponse.text();
      throw new Error(`Shopify API error: ${shopifyResponse.status} ${errText}`);
    }

    const shopifyData = await shopifyResponse.json();

    // Map Shopify products to the app's Product type
    const products = shopifyData.products.map((product: any) => ({
      id: `shopify-${product.id}`,
      title: product.title,
      price: product.variants?.[0]?.price
        ? `$${product.variants[0].price}`
        : 'N/A',
      image: product.images?.[0]?.src || '',
      category: product.product_type || 'Uncategorized',
      tags: product.tags ? product.tags.split(', ') : [],
      variants: (product.variants || []).map((v: any) => ({
        id: `shopify-v-${v.id}`,
        name: v.title,
        image: v.image_id
          ? product.images?.find((img: any) => img.id === v.image_id)?.src ||
            product.images?.[0]?.src ||
            ''
          : product.images?.[0]?.src || '',
      })),
    }));

    return new Response(JSON.stringify({ products }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
