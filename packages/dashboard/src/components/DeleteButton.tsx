import { useState, useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';

interface DeleteButtonProps {
  onDelete: () => void;
  size?: 'sm' | 'md';
  className?: string;
}

export function DeleteButton({ onDelete, size = 'md', className = '' }: DeleteButtonProps) {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (armed) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setArmed(false);
      onDelete();
    } else {
      setArmed(true);
      timerRef.current = setTimeout(() => setArmed(false), 3000);
    }
  };

  const iconSize = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  const padding = size === 'sm' ? 'p-1' : 'p-1.5';

  return (
    <button
      onClick={handleClick}
      className={`${padding} rounded-lg transition-all ${
        armed
          ? 'bg-error/15 text-error'
          : 'text-text-muted hover:text-error/70 hover:bg-error/5'
      } ${className}`}
      title={armed ? 'Click again to confirm' : 'Delete'}
    >
      <Trash2 className={`${iconSize} ${armed ? 'animate-pulse' : ''}`} />
    </button>
  );
}
