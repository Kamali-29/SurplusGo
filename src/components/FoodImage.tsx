import {useState} from 'react';
import {Sprout} from 'lucide-react';

interface FoodImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function FoodImage({src, alt, className = 'w-full h-full object-cover'}: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#ECF4EF] to-[#DCEAE2] text-[#14532D] p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sprout className="w-7 h-7 mb-1.5 opacity-80" aria-hidden="true" />
        <span className="text-xs font-medium text-center line-clamp-2 opacity-85">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
