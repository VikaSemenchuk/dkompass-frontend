import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

interface KompiAvatarProps {
  size: number;
}

// Kompi is a placeholder image for now: the final character comes later.
export function KompiAvatar({ size }: KompiAvatarProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.img
      src="/kompi-search.webp"
      alt={t('settings.kompi.alt')}
      draggable={false}
      animate={prefersReducedMotion ? undefined : { y: [0, -3, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      style={{ width: size, height: size }}
      className="shrink-0 object-contain drop-shadow-[0_6px_6px_color-mix(in_srgb,var(--emerald-ink)_15%,transparent)]"
    />
  );
}
