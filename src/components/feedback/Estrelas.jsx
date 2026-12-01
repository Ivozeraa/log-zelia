import { useState } from "react";
import { FaStar, FaRegStar } from "react-icons/fa";
import { NOTA_LABELS, STAR_COLORS } from "./constantes";

export const StarRating = ({ value, onChange, size = 28, readonly = false }) => {
  const [hovered, setHovered] = useState(0);
  const active = hovered || value;

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => !readonly && onChange(star)}
          onMouseEnter={() => !readonly && setHovered(star)}
          onMouseLeave={() => !readonly && setHovered(0)}
          className={`transition-transform ${readonly ? "cursor-default" : "hover:scale-110 cursor-pointer"}`}
        >
          {star <= active ? (
            <FaStar
              size={size}
              className={`${STAR_COLORS[active] ?? "text-amber-400"} transition-colors`}
            />
          ) : (
            <FaRegStar
              size={size}
              className="text-slate-300 dark:text-slate-600 transition-colors"
            />
          )}
        </button>
      ))}
      {!readonly && value > 0 && (
        <span className="ml-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
          {NOTA_LABELS[value]}
        </span>
      )}
    </div>
  );
};

export const TagButton = ({ label, selected, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
      selected
        ? "border-green-700 bg-green-700 text-white"
        : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-green-600 hover:text-green-700"
    }`}
  >
    {label}
  </button>
);

export const MiniStars = ({ value }) => (
  <span className="inline-flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((s) =>
      s <= value ? (
        <FaStar key={s} size={11} className="text-amber-400" />
      ) : (
        <FaRegStar
          key={s}
          size={11}
          className="text-slate-300 dark:text-slate-600"
        />
      ),
    )}
  </span>
);
