import { useEffect, useRef, useState } from 'react';
import { AvatarKey, GradeLevel, isSafePhotoUrl } from '../types/student';

const PORTRAIT_MAP: Record<Exclude<AvatarKey, 'monogram'>, string> = {
  portrait_1: '/src/assets/images/portrait_honors_one_1795284307417.jpg',
  portrait_2: '/src/assets/images/portrait_honors_two_1795284309194.jpg',
  portrait_3: '/src/assets/images/portrait_honors_three_1795284308138.jpg',
  portrait_4: '/src/assets/images/portrait_honors_four_1795284308881.jpg',
};

export function getStudentPhotoSrc(
  avatarKey: AvatarKey,
  photoDataUrl?: string
): string | null {
  const customPhoto = isSafePhotoUrl(photoDataUrl) ? photoDataUrl ?? null : null;
  const presetSrc = avatarKey !== 'monogram' ? PORTRAIT_MAP[avatarKey] : null;
  return customPhoto ?? presetSrc;
}

const GRADE_SURFACE: Record<GradeLevel, string> = {
  'الأول الثانوي': 'bg-slate-900 text-white',
  'الثاني الثانوي': 'bg-[#1D4ED8] text-white',
  'الثالث الثانوي': 'bg-zinc-800 text-zinc-50',
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ط';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`;
}

interface StudentAvatarProps {
  fullName: string;
  studentCode: string;
  gradeLevel: GradeLevel;
  avatarKey: AvatarKey;
  photoDataUrl?: string;
  sizeClass?: string;
  protectMedia?: boolean;
  blurred?: boolean;
  priority?: boolean;
}

export function StudentAvatar({
  fullName,
  studentCode,
  gradeLevel,
  avatarKey,
  photoDataUrl,
  sizeClass = 'w-24 h-24',
  protectMedia = true,
  blurred = false,
  priority = false,
}: StudentAvatarProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [isVisible, setIsVisible] = useState(priority);

  const src = getStudentPhotoSrc(avatarKey, photoDataUrl);

  useEffect(() => {
    setImgError(false);
    setImgLoaded(false);
  }, [src]);

  useEffect(() => {
    if (priority) {
      setIsVisible(true);
      return;
    }
    if (!src || isVisible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [src, priority, isVisible]);

  if (src && !imgError) {
    return (
      <div
        ref={containerRef}
        onContextMenu={protectMedia ? (e) => e.preventDefault() : undefined}
        onDragStart={protectMedia ? (e) => e.preventDefault() : undefined}
        className={`${sizeClass} shrink-0 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 relative select-none`}
      >
        {!imgLoaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-zinc-200/80 dark:bg-zinc-800 animate-pulse"
          />
        )}

        {isVisible && (
          <img
            src={src}
            alt={`صورة الطالب ${fullName}`}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'low'}
            referrerPolicy="no-referrer"
            draggable={!protectMedia}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            className={`w-full h-full object-cover object-top transition-[opacity,filter,transform] duration-200 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            } ${protectMedia ? 'pointer-events-none select-none' : ''} ${
              blurred ? 'blur-lg scale-110 brightness-90' : 'blur-0 scale-100'
            }`}
          />
        )}

        {protectMedia && (
          <div
            aria-hidden="true"
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            className="absolute inset-0 z-10 bg-transparent select-none"
          />
        )}
      </div>
    );
  }

  const surface = GRADE_SURFACE[gradeLevel] ?? 'bg-zinc-900 text-white';

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-xl ${surface} flex flex-col items-center justify-center select-none relative overflow-hidden border border-black/10`}
      aria-label={`شعار الطالب ${fullName}`}
    >
      <span className="font-display text-2xl font-bold tracking-tight leading-none">
        {getInitials(fullName)}
      </span>
      <span className="mt-1.5 font-mono text-[11px] opacity-75 tabular-nums">
        {studentCode}
      </span>
    </div>
  );
}
