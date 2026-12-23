import type { Product } from '../types';
import { HeroLaptop3D } from './HeroLaptop3D';
import type { HeroModelArchetype } from './HeroProductModels3D';

interface HeroProductStage3DProps {
  product: Product;
  theme?: 'dark' | 'light';
  interactive?: boolean;
  onInspect?: () => void;
  rotationOverride?: { x: number; y: number } | null;
  zoom?: number;
  orbit4d?: boolean;
  autoShowcase?: boolean;
  paused?: boolean;
  slideDurationMs?: number;
  slideNonce?: number;
  onInteractChange?: (interacting: boolean) => void;
  className?: string;
}

const PRODUCT_ARCHETYPE_MAP: Record<string, HeroModelArchetype> = {
  'zenith-aero-x16-studio': 'laptop',
  'aether-titanium-16-pro': 'phone',
  'obsidian-titan-r9': 'tower-pc',
  'canvas-pro-oled-13': 'tablet',
  'chrono-ultra-titanium': 'smartwatch',
  'prism-station-5-pro': 'console',
  'rtx-4090-obsidian-oc': 'gpu',
  'sonix-quietpro-anc': 'headphones',
  'horizon-34-qd-oled': 'monitor',
  'pulsebuds-ultra-3': 'earbuds',
};

function resolveArchetype(product: Product): HeroModelArchetype {
  const mapped = PRODUCT_ARCHETYPE_MAP[product.id];
  if (mapped) return mapped;

  const lowerName = product.name.toLowerCase();
  if (lowerName.includes('bud') || lowerName.includes('pod') || lowerName.includes('in-ear')) {
    return 'earbuds';
  }
  if (lowerName.includes('gpu') || lowerName.includes('rtx')) {
    return 'gpu';
  }
  if (lowerName.includes('monitor') || (lowerName.includes('oled') && product.category === 'Keyboards, Mice & Monitors')) {
    return 'monitor';
  }

  switch (product.category) {
    case 'Laptops & Ultrabooks':
      return 'laptop';
    case 'Smartphones & Foldables':
      return 'phone';
    case 'Gaming PCs & Workstations':
      return 'tower-pc';
    case 'Tablets & E-Readers':
      return 'tablet';
    case 'Smartwatches & Wearables':
      return 'smartwatch';
    case 'Gaming Consoles & Handhelds':
      return 'console';
    case 'PC Components (GPUs, CPUs & Storage)':
      return 'gpu';
    case 'Audio & Headphones':
      return 'headphones';
    case 'Keyboards, Mice & Monitors':
      return 'monitor';
    default:
      return 'laptop';
  }
}

/**
 * Unified persistent 3D floating stage for ALL 10 Top flagship hero products
 * (and category-matched 3D inspection for the entire catalog) — zero
 * WebGL teardown, zero flicker, instant switching.
 */
export function HeroProductStage3D({
  product,
  theme = 'dark',
  interactive,
  onInspect,
  rotationOverride,
  zoom,
  orbit4d,
  autoShowcase,
  paused,
  slideDurationMs,
  slideNonce,
  onInteractChange,
  className,
}: HeroProductStage3DProps) {
  const archetype = resolveArchetype(product);

  return (
    <HeroLaptop3D
      archetype={archetype}
      productName={product.name}
      theme={theme}
      interactive={interactive}
      onInspect={onInspect}
      rotationOverride={rotationOverride}
      zoom={zoom}
      orbit4d={orbit4d}
      autoShowcase={autoShowcase}
      paused={paused}
      slideDurationMs={slideDurationMs}
      slideNonce={slideNonce}
      onInteractChange={onInteractChange}
      className={className}
    />
  );
}
