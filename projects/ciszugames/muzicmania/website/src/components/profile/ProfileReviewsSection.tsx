'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import { supabase } from '@/config/supabase';

interface ReviewRow {
  id: string;
  rating: number;
  comment: string | null;
  likes_count: number | null;
  created_at: string;
  is_edited?: boolean | null;
  is_verified?: boolean | null;
}

export default function ProfileReviewsSection({ userId, isOwnProfile }: { userId: string; isOwnProfile: boolean }) {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    supabase
      .from('reviews')
      .select('id,rating,comment,likes_count,created_at,is_edited,is_verified')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }: { data: ReviewRow[] | null }) => {
        if (alive) setReviews(Array.isArray(data) ? data : []);
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [userId]);

  const average = reviews.length > 0
    ? reviews.reduce((sum, review) => sum + Number(review.rating ?? 0), 0) / reviews.length
    : 0;
  const visible = reviews.slice(0, 5);

  return (
    <section className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">Opiniones verificadas</p>
          <h2 className="mt-1 flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-white">
            <Icon name="comment" size={22} className="text-fuchsia-300" /> Reviews y feedback
          </h2>
        </div>
        <Link href="/reviews" prefetch={false} className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20">
          <Icon name="external" size={12} /> Ir a Reviews
        </Link>
      </div>

      {loading ? (
        <p className="py-6 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Cargando reseñas…</p>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-white/45">Este usuario aún no ha publicado reseñas.</p>
          {isOwnProfile && (
            <Link href="/reviews" prefetch={false} className="mt-3 inline-flex rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-4 py-2 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 hover:bg-fuchsia-400/20">
              Escribir mi primera reseña
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/45">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/10 px-3 py-1.5 text-amber-100">
              <Icon name="star" size={11} /> {average.toFixed(1)} / 5
            </span>
            <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5">{reviews.length} reseña(s)</span>
            <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5">♥ {reviews.reduce((sum, review) => sum + Number(review.likes_count ?? 0), 0)} likes</span>
          </div>
          <div className="space-y-2">
            {visible.map((review) => (
              <article key={review.id} className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-amber-300">
                    {Array.from({ length: 5 }, (_, index) => (
                      <Icon key={index} name="star" size={11} className={index < Math.round(Number(review.rating ?? 0)) ? 'text-amber-300' : 'text-white/15'} />
                    ))}
                    <span className="ml-1 text-[8px] font-black text-white/45">{Number(review.rating ?? 0).toFixed(1)}</span>
                  </div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/30">
                    {new Date(review.created_at).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                {review.comment && <p className="mt-2 whitespace-pre-line text-[10px] font-bold leading-relaxed text-white/65">{review.comment}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/25 bg-rose-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-200">
                    <Icon name="heart" size={9} /> {Number(review.likes_count ?? 0)} likes
                  </span>
                  <Link href={`/reviews#review-${review.id}`} prefetch={false} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                    <Icon name="external" size={9} /> Ver reseña
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
