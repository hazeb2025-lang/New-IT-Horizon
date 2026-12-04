import type { Transition } from 'motion/react';

export const SETTLE_EASE = [0.16, 1, 0.3, 1] as const;

export const FAST_TRANSITION: Transition = {
  duration: 0.18,
  ease: SETTLE_EASE,
};

export const TAB_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 36,
};

export const MODAL_TRANSITION: Transition = {
  duration: 0.2,
  ease: SETTLE_EASE,
};

export const BACKDROP_TRANSITION: Transition = {
  duration: 0.16,
  ease: 'easeOut',
};

export const CHECK_SPRING: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 28,
};

export const DRAW_TRANSITION: Transition = {
  duration: 0.4,
  ease: SETTLE_EASE,
};
