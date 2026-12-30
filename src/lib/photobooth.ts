import { supabase } from '@/lib/supabase';

/* Photo Booth planner module data layer (mobile).
   - Backdrops are XOS-managed; read directly via Supabase (RLS exposes active ones).
   - Photo-strip designs open on the company website (see photoboothDesignsLink.ts) —
     the in-app TemplatesBooth catalog (/api/mobile/booth-templates) is retired.
   - The couple's selection persists in event_photobooth_selection (scoped RLS).
     Legacy design picks remain readable for display. */

export type Backdrop = { id: string; name: string; image_url: string; category: string | null };

export type BoothDesign = {
  src: string;
  post_url: string | null;
  layout_size: string | null;
  image_type: string | null;
  no_of_images: string | null;
  type: string | null;
  type_name: string | null;
  video_url?: string | null;
  poster?: string | null;
};

export type BoothSelection = { backdrop_id: string | null; design: BoothDesign | null } | null;

// ── Backdrops + selection (direct Supabase) ──────────────────────────────────

export async function listBackdrops(): Promise<Backdrop[]> {
  const { data } = await supabase
    .from('photobooth_backdrops')
    .select('id, name, image_url, category')
    .eq('is_active', true)
    .order('sort_order');
  return (data ?? []) as Backdrop[];
}

export async function getBoothSelection(eventId: string): Promise<BoothSelection> {
  const { data } = await supabase
    .from('event_photobooth_selection')
    .select('backdrop_id, design')
    .eq('event_id', eventId)
    .maybeSingle();
  return (data as BoothSelection) ?? null;
}

export async function saveBackdrop(eventId: string, backdropId: string | null, userId: string): Promise<void> {
  await supabase
    .from('event_photobooth_selection')
    .upsert(
      { event_id: eventId, backdrop_id: backdropId, updated_by: userId, updated_at: new Date().toISOString() },
      { onConflict: 'event_id' },
    );
}

export async function saveBoothDesign(eventId: string, design: BoothDesign | null, userId: string): Promise<void> {
  await supabase
    .from('event_photobooth_selection')
    .upsert(
      { event_id: eventId, design, updated_by: userId, updated_at: new Date().toISOString() },
      { onConflict: 'event_id' },
    );
}
