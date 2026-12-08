import { useEffect, useState } from 'react';
import type { Exercise, MuscleGroup } from '../types/models';
import {
  MUSCLE_VISUAL_THEMES,
  resolveExerciseVisual,
} from '../utils/workoutMedia';
import { ExerciseIllustration } from './ExerciseIllustration';

interface WorkoutImageProps {
  muscleGroup: MuscleGroup;
  exercise?: Exercise;
  customSrc?: string;
  alt: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'banner';
  /** Force showing the illustrated form diagram even if an exact photo exists */
  forceDiagram?: boolean;
}

export function WorkoutImage({
  muscleGroup,
  exercise,
  customSrc,
  alt,
  className = '',
  size = 'md',
  forceDiagram = false,
}: WorkoutImageProps) {
  const theme = MUSCLE_VISUAL_THEMES[muscleGroup] ?? MUSCLE_VISUAL_THEMES['Full Body'];
  const resolved = exercise
    ? resolveExerciseVisual(exercise)
    : {
        photoSrc: theme.coverPhoto,
        pose: theme.fallbackPose,
        objectPosition: undefined,
        isExactPhoto: true,
      };

  const src = forceDiagram ? undefined : customSrc || resolved.photoSrc;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showPhoto = Boolean(src) && !failed;
  const isCompact = size === 'xs' || size === 'sm';

  return (
    <div
      className={`relative overflow-hidden select-none shrink-0 bg-slate-100 dark:bg-slate-800 ${className}`}
    >
      {showPhoto ? (
        <>
          <img
            src={src}
            alt={alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            style={
              resolved.objectPosition && !exercise?.imageUrl && !customSrc
                ? { objectPosition: resolved.objectPosition }
                : undefined
            }
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-black/5"
          />
        </>
      ) : (
        <ExerciseIllustration
          pose={resolved.pose}
          accent={theme.accent}
          label={alt}
          compact={isCompact}
        />
      )}
    </div>
  );
}
