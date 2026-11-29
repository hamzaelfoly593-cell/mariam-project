import { useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play } from 'lucide-react';
import { StudentRecord } from '../types/student';
import { StudentAvatar } from './StudentAvatar';

interface ShowcaseCarouselProps {
  students: StudentRecord[];
  isAdmin?: boolean;
  onSelect: (student: StudentRecord) => void;
}

export function ShowcaseCarousel({
  students,
  isAdmin = false,
  onSelect,
}: ShowcaseCarouselProps) {
  const [paused, setPaused] = useState(false);

  const featured = students.slice(0, 18);
  if (featured.length === 0) return null;

  const trackItems = [...featured, ...featured];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          شريط عرض متحرك لطلاب مدرسة عزبة البوصه الثانويه المشتركه · اضغط على أي بطاقة للمعاينة
        </p>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span>{paused ? 'استئناف الحركة' : 'إيقاف مؤقت'}</span>
        </button>
      </div>

      <div className="relative overflow-hidden py-2">
        <motion.div
          className="flex gap-5 w-max"
          animate={paused ? undefined : { x: ['0%', '50%'] }}
          transition={
            paused
              ? undefined
              : {
                  repeat: Infinity,
                  ease: 'linear',
                  duration: Math.max(24, featured.length * 2.4),
                }
          }
        >
          {trackItems.map((student, idx) => (
            <button
              key={`${student.id}-${idx}`}
              type="button"
              onClick={() => onSelect(student)}
              className="w-80 shrink-0 text-right bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 hover:border-zinc-400 dark:hover:border-zinc-600 hover:-translate-y-1 transition-transform duration-200 cursor-pointer flex items-center gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <StudentAvatar
                fullName={student.fullName}
                studentCode={student.studentCode}
                gradeLevel={student.gradeLevel}
                avatarKey={student.avatarKey}
                photoDataUrl={student.photoDataUrl}
                sizeClass="w-20 h-20"
                protectMedia={!isAdmin}
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-mono tabular-nums font-medium text-zinc-700 dark:text-zinc-300">
                    {student.studentCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{student.gradeLevel}</span>
                </div>
                <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 truncate">
                  {student.fullName}
                </h3>
              </div>
            </button>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
