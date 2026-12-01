export type StudioWorkId = 'aura' | 'form' | 'afterimage' | 'forma';

export interface StudioConcept {
  id: StudioWorkId;
  index: string;
  label: 'STUDIO CONCEPT' | 'INDEPENDENT EXPERIMENT';
  title: string;
  subtitle: string;
  href: string;
  disciplines: string;
  summary: string;
  image: string;
}

export interface InquiryPayload {
  name: string;
  email: string;
  capability: string;
  brief: string;
}

export interface InquiryValidationResult {
  valid: boolean;
  error?: string;
}

export const STUDIO_CONCEPTS: StudioConcept[] = [
  {
    id: 'aura',
    index: '01',
    label: 'STUDIO CONCEPT',
    title: 'AURA',
    subtitle: 'The Art of After Dark',
    href: '/work/aura',
    disciplines: 'Cinematic AI Visuals / Art Direction / Campaign Concept',
    summary:
      'An imagined luxury fragrance campaign built around darkness, reflection, atmosphere, sculptural objects, and cinematic light.',
    image: '/images/turrn/work-aura.jpg',
  },
  {
    id: 'form',
    index: '02',
    label: 'STUDIO CONCEPT',
    title: 'FORM',
    subtitle: 'Objects in Motion',
    href: '/work/form',
    disciplines: 'Brand Identity / Product Campaign / Motion',
    summary:
      'A conceptual contemporary furniture and lifestyle brand exploring shape, material, movement, and visual identity.',
    image: '/images/turrn/work-form.jpg',
  },
  {
    id: 'afterimage',
    index: '03',
    label: 'INDEPENDENT EXPERIMENT',
    title: 'AFTERIMAGE',
    subtitle: 'Cinematic Experiments',
    href: '/work/afterimage',
    disciplines: 'Cinematic Concepts / Motion Graphics / Visual Experimentation',
    summary:
      'A visual exploration of movement, perception, memory, light, and transformation.',
    image: '/images/turrn/work-afterimage.jpg',
  },
  {
    id: 'forma',
    index: '04',
    label: 'STUDIO CONCEPT',
    title: 'FORMA',
    subtitle: 'Make It Yours',
    href: '/work/forma',
    disciplines: 'Interactive Experience / Spatial Retail / Creative Technology',
    summary:
      'A conceptual direction for a contemporary furniture and lifestyle flagship exploring modular form, tactile materials, and spatial storytelling.',
    image: '/images/turrn/work-forma.jpg',
  },
];

export function getNextStudioConcept(currentId: StudioWorkId): StudioConcept {
  const idx = STUDIO_CONCEPTS.findIndex((item) => item.id === currentId);
  const nextIndex = idx >= 0 ? (idx + 1) % STUDIO_CONCEPTS.length : 0;
  return STUDIO_CONCEPTS[nextIndex];
}

export function validateInquiry(payload: InquiryPayload): InquiryValidationResult {
  if (!payload.name.trim()) {
    return {valid: false, error: 'Please enter your name or studio.'};
  }
  const email = payload.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {valid: false, error: 'Please provide a valid email address.'};
  }
  if (!payload.brief.trim() || payload.brief.trim().length < 12) {
    return {valid: false, error: 'Share a brief note (at least 12 characters) about your idea.'};
  }
  return {valid: true};
}

export function clampScrollTarget(targetY: number, scrollHeight: number, viewportHeight: number): number {
  const maxScroll = Math.max(0, scrollHeight - viewportHeight);
  if (!Number.isFinite(targetY)) return 0;
  return Math.max(0, Math.min(maxScroll, targetY));
}

export function normalizeWheelDelta(deltaY: number, deltaMode: number, viewportHeight: number): number {
  let normalized = deltaY;
  if (deltaMode === 1) {
    normalized *= 32;
  } else if (deltaMode === 2) {
    normalized *= viewportHeight * 0.85;
  }
  return Math.max(-320, Math.min(320, normalized));
}

export function computeFrameLerp(dtSeconds: number, damping = 10.5): number {
  const clampedDt = Math.min(0.05, Math.max(0.001, dtSeconds));
  return 1 - Math.exp(-damping * clampedDt);
}

