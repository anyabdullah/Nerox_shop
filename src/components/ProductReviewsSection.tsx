import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Loader2, MessageSquarePlus, Star, ThumbsUp } from 'lucide-react';
import { db } from '../firebase';
import { useStore } from '../context/StoreContext';
import type { Product, ProductReview } from '../types';
import { sanitizeText } from '../utils/commerce';
import { getBaselineReviewsForProduct } from '../data/seedReviews';

interface ProductReviewsSectionProps {
  product: Product;
}

export function ProductReviewsSection({ product }: ProductReviewsSectionProps) {
  const { firebaseUser, user, orders, pushToast } = useStore();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [votedIds, setVotedIds] = useState<string[]>([]);

  useEffect(() => {
    setLoading(true);
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', product.id),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => d.data() as ProductReview)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setReviews(list);
        setLoading(false);
      },
      () => {
        setReviews([]);
        setLoading(false);
      }
    );
    return unsub;
  }, [product.id]);

  const hasPurchased = useMemo(
    () =>
      orders.some((o) =>
        o.items.some((item) => item.productId === product.id)
      ),
    [orders, product.id]
  );

  const allReviews = useMemo(() => {
    const baseline = getBaselineReviewsForProduct(product);
    return [...reviews, ...baseline];
  }, [product, reviews]);

  const stats = useMemo(() => {
    const counts = [0, 0, 0, 0, 0]; // 1..5 stars
    if (allReviews.length === 0) {
      return { avg: product.rating, count: 0, counts };
    }
    let sum = 0;
    for (const r of allReviews) {
      const idx = Math.max(1, Math.min(5, Math.round(r.rating))) - 1;
      counts[idx] += 1;
      sum += r.rating;
    }
    return {
      avg: sum / allReviews.length,
      count: allReviews.length,
      counts,
    };
  }, [allReviews, product.rating]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      pushToast({
        title: 'Sign in required',
        description: 'Sign in to post a verified customer review.',
        variant: 'warning',
      });
      return;
    }
    const cleanComment = sanitizeText(comment, 1000);
    if (cleanComment.length < 6) {
      pushToast({ title: 'Write a slightly longer review (at least 6 characters)', variant: 'warning' });
      return;
    }
    const cleanTitle = sanitizeText(title, 100);
    const displayName = sanitizeText(
      user.username ? `@${user.username}` : user.name || firebaseUser.displayName || 'Customer',
      80
    );
    const reviewId = `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const payload: ProductReview = {
      id: reviewId,
      productId: product.id,
      userId: firebaseUser.uid,
      userName: displayName,
      rating,
      title: cleanTitle || `${rating}-Star Rating`,
      comment: cleanComment,
      verifiedPurchase: hasPurchased,
      helpfulCount: 0,
      createdAt: new Date().toISOString(),
    };

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'reviews', reviewId), payload);
      setTitle('');
      setComment('');
      setRating(5);
      pushToast({
        title: 'Review published',
        description: 'Thank you for sharing honest feedback.',
        variant: 'success',
      });
    } catch {
      pushToast({
        title: 'Could not publish review',
        description: 'Please check your connection and try again.',
        variant: 'warning',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId: string) => {
    if (votedIds.includes(reviewId)) return;
    setVotedIds((prev) => [...prev, reviewId]);
    if (reviewId.startsWith('seed-')) return;
    if (!firebaseUser) {
      return;
    }
    try {
      await updateDoc(doc(db, 'reviews', reviewId), {
        helpfulCount: increment(1),
      });
    } catch {
      setVotedIds((prev) => prev.filter((id) => id !== reviewId));
    }
  };

  return (
    <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-primary)]">
            Customer Reviews &amp; Ratings
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Customer ratings and reviews — new reviews save directly to our database in real time.
          </p>
        </div>
        <span className="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
          {stats.count} {stats.count === 1 ? 'review' : 'reviews'}
        </span>
      </div>

      {/* Rating Summary + Star Distribution Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-center">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-num text-4xl font-extrabold text-[var(--text-primary)]">
              {stats.avg.toFixed(1)}
            </span>
            <span className="text-sm text-[var(--text-muted)]">/ 5.0</span>
          </div>
          <div className="flex items-center gap-1 mt-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`w-4 h-4 ${
                  n <= Math.round(stats.avg)
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-[var(--border-strong)]'
                }`}
              />
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            {stats.count > 0
              ? `Based on ${stats.count} customer ${stats.count === 1 ? 'review' : 'reviews'}`
              : 'Be the first to review this product'}
          </p>

          <div className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = stats.counts[star - 1];
              const pct = stats.count > 0 ? Math.round((count / stats.count) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-2 text-[11px]">
                  <span className="w-6 font-mono-num text-[var(--text-secondary)]">{star}★</span>
                  <div className="flex-1 h-2 rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    />
                  </div>
                  <span className="w-7 text-right font-mono-num text-[var(--text-muted)]">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Review Composer */}
        <div className="lg:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h4 className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#00F0FF]" />
              Write a Customer Review
            </h4>
            {hasPurchased && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified Buyer
              </span>
            )}
          </div>

          {!firebaseUser ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/60 p-5 text-center">
              <p className="text-xs text-[var(--text-secondary)]">
                Sign in with your Nerox_shop account to share a real rating and review.
              </p>
              <Link
                to="/account"
                className="mt-3 inline-flex h-9 items-center px-4 rounded-lg btn-nerox-gradient text-xs font-semibold text-white"
              >
                Sign In / Create Account
              </Link>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--text-secondary)]">Your Rating:</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverRating ?? rating);
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(null)}
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 transition-colors ${
                            active ? 'fill-amber-400 text-amber-400' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono-num text-xs font-semibold text-amber-400">{rating}.0</span>
              </div>

              <input
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Short headline (e.g. Fast delivery & crisp OLED screen)"
                className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
              />
              <textarea
                rows={2}
                maxLength={1000}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share build quality, performance, battery life, or delivery experience..."
                className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#00F0FF]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-nerox-gradient h-9 px-5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Submit Review</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Live Reviews Feed */}
      <div className="mt-6 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-muted)]">
            <Loader2 className="w-4 h-4 animate-spin text-[#00F0FF]" />
            Loading customer reviews...
          </div>
        ) : allReviews.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-secondary)]">
            No customer reviews yet for {product.name}. Purchase and share your honest experience above.
          </div>
        ) : (
          allReviews.map((rev) => {
            const voted = votedIds.includes(rev.id);
            const displayHelpful = rev.helpfulCount + (voted && rev.id.startsWith('seed-') ? 1 : 0);
            return (
              <article
                key={rev.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--border-strong)]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{rev.userName}</span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {rev.title && (
                  <h5 className="mt-2 text-xs font-semibold text-[var(--text-primary)]">{rev.title}</h5>
                )}
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">{rev.comment}</p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={voted}
                    onClick={() => void handleHelpful(rev.id)}
                    className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-default ${
                      voted
                        ? 'border-[#00F0FF]/50 bg-[#00F0FF]/10 text-[#00F0FF]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#00F0FF]/40 hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>Helpful ({displayHelpful})</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
