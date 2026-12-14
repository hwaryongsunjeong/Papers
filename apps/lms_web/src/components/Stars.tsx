import { Star } from 'lucide-react';

/** 평점 별(소수점은 반올림해 채운다) */
export function Stars({
  rating,
  size = 14,
}: {
  rating: number;
  size?: number;
}) {
  const filled = Math.round(rating);
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`평점 ${rating}점`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          className={
            n <= filled ? 'fill-star text-star' : 'fill-line text-line'
          }
        />
      ))}
    </span>
  );
}
