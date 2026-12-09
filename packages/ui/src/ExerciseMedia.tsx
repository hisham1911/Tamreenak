import { useEffect, useState } from 'react';
import type { Exercise, Locale } from '@tamreenak/core';
import { MotionFigure } from './MotionFigure';

export interface ExerciseMediaProps {
  exercise: Exercise;
  mode?: 'poster' | 'peak' | 'video';
  paused?: boolean;
  locale: Locale;
  size?: 'sm' | 'md' | 'lg';
  preferStaticAsset?: boolean;
  className?: string;
}

export function ExerciseMedia({
  exercise,
  mode = 'video',
  paused = false,
  locale,
  size = 'md',
  preferStaticAsset = false,
  className = '',
}: ExerciseMediaProps) {
  const [videoError, setVideoError] = useState(false);
  const [posterAssetFailed, setPosterAssetFailed] = useState(false);
  const [frameToggle, setFrameToggle] = useState(false);
  const isEn = locale === 'en';
  const alt = isEn ? exercise.name_en : exercise.name_ar;

  useEffect(() => {
    setVideoError(false);
    setPosterAssetFailed(false);
  }, [exercise.code, exercise.media.video_mp4, exercise.media.video_webm]);

  useEffect(() => {
    if (mode !== 'video' || paused) return;
    if (!exercise.media.frame_start || !exercise.media.frame_peak) return;
    const id = window.setInterval(() => setFrameToggle((p) => !p), 1800);
    return () => window.clearInterval(id);
  }, [exercise.media.frame_peak, exercise.media.frame_start, mode, paused]);

  const hasVideo = Boolean(exercise.media.video_webm || exercise.media.video_mp4);
  if (mode === 'video' && !paused && hasVideo && !videoError) {
    return (
      <video
        key={`${exercise.code}-vid`}
        playsInline
        loop
        muted
        autoPlay
        poster={exercise.media.poster_webp ?? undefined}
        onError={() => setVideoError(true)}
        aria-label={alt}
        className={['h-full w-full rounded-lg object-contain', className].filter(Boolean).join(' ')}
      >
        {exercise.media.video_webm ? (
          <source src={exercise.media.video_webm} type="video/webm" />
        ) : null}
        {exercise.media.video_mp4 ? (
          <source src={exercise.media.video_mp4} type="video/mp4" />
        ) : null}
      </video>
    );
  }

  if (exercise.media.frame_start && exercise.media.frame_peak) {
    const src =
      mode === 'peak'
        ? exercise.media.frame_peak
        : mode === 'video' && !paused && frameToggle
          ? exercise.media.frame_peak
          : exercise.media.frame_start;
    return (
      <img
        src={src}
        alt={alt}
        className={['h-full w-full rounded-lg object-contain', className].filter(Boolean).join(' ')}
      />
    );
  }

  if (mode === 'poster' && (exercise.media.thumb_webp || exercise.media.poster_webp)) {
    return (
      <img
        src={exercise.media.thumb_webp ?? exercise.media.poster_webp ?? ''}
        alt={alt}
        className={['h-full w-full rounded-lg object-contain', className].filter(Boolean).join(' ')}
      />
    );
  }

  if (preferStaticAsset && mode === 'poster' && !posterAssetFailed) {
    return (
      <img
        src={`/assets/exercises/${exercise.code}/poster.svg`}
        alt={alt}
        onError={() => setPosterAssetFailed(true)}
        className={['h-full w-full rounded-lg object-contain', className].filter(Boolean).join(' ')}
      />
    );
  }

  return (
    <MotionFigure
      exercise={exercise}
      mode={mode}
      paused={paused}
      locale={locale}
      size={size}
      className={['border-0 bg-transparent', className].filter(Boolean).join(' ')}
    />
  );
}
