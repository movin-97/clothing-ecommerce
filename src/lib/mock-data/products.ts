export interface ProductItem {
  id: string;
  name: string;
  category: 'Dresses' | 'Kurtas' | 'Ethnic Wear' | 'Western Wear' | 'Tops' | 'Bottom Wear';
  price: number;
  originalPrice?: number;
  discountBadge?: string;
  isNew?: boolean;
  image: string;
  hoverImage: string;
  colorName: string;
  colorHex: string;
  sizes: string[];
  description: string;
}

export interface CategoryItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  href: string;
}

export interface CollectionItem {
  id: string;
  title: string;
  tagline: string;
  image: string;
  href: string;
}

export const FEATURED_CATEGORIES: CategoryItem[] = [
  {
    id: 'cat-dresses',
    title: 'Dresses & Gowns',
    subtitle: 'Fluid Silhouettes & Slip Silks',
    image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1200&auto=format&fit=crop',
    href: '/category/dresses',
  },
  {
    id: 'cat-kurtas',
    title: 'Kurtas & Ethnic Sets',
    subtitle: 'Chanderi, Mulmul & Handloom Weaves',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1200&auto=format&fit=crop',
    href: '/category/ethnic-wear',
  },
  {
    id: 'cat-tops',
    title: 'Tops & Tailored Shirts',
    subtitle: 'Pure Linen & Giza Cotton Blouses',
    image: 'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?q=80&w=1200&auto=format&fit=crop',
    href: '/category/tops',
  },
  {
    id: 'cat-bottoms',
    title: 'Trousers & Skirts',
    subtitle: 'High-Rise Drape & Tailored Separates',
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1200&auto=format&fit=crop',
    href: '/category/bottom-wear',
  },
];

export const NEW_ARRIVALS: ProductItem[] = [
  {
    id: 'prod-w-01',
    name: 'Zari Embroidered Chanderi Kurta Set',
    category: 'Kurtas',
    price: 8990,
    originalPrice: 10990,
    discountBadge: '18% OFF',
    isNew: true,
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Sage Green',
    colorHex: '#8A9A86',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    description: 'Hand-spun Chanderi silk kurta with delicate zardozi detailing, tailored straight pants, and a sheer organza dupatta.',
  },
  {
    id: 'prod-w-02',
    name: 'Pleated Silk Crepe Midi Dress',
    category: 'Dresses',
    price: 11490,
    isNew: true,
    image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Champagne Ivory',
    colorHex: '#F5EFE6',
    sizes: ['XS', 'S', 'M', 'L'],
    description: 'Fluted hem midi dress tailored from weighted silk crepe with a soft cowl neckline and detachable waist sash.',
  },
  {
    id: 'prod-w-03',
    name: 'Handwoven Linen Peplum Blouse',
    category: 'Tops',
    price: 4290,
    originalPrice: 4990,
    discountBadge: '14% OFF',
    isNew: true,
    image: 'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Warm Oat',
    colorHex: '#D6CEBE',
    sizes: ['S', 'M', 'L', 'XL'],
    description: '100% European flax linen top with mother-of-pearl buttons, mandarin collar, and gentle flared waist tucks.',
  },
  {
    id: 'prod-w-04',
    name: 'Wide-Leg High-Waist Pleated Trousers',
    category: 'Bottom Wear',
    price: 5990,
    isNew: true,
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Noir Charcoal',
    colorHex: '#1F1E1D',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    description: 'Fluid drape wool-blend trousers with sharp front double pleats, high rise, and clean extended waistband tab.',
  },
  {
    id: 'prod-w-05',
    name: 'Mulberry Silk Wrap Maxi Dress',
    category: 'Dresses',
    price: 14990,
    originalPrice: 17990,
    discountBadge: '17% OFF',
    isNew: true,
    image: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Terracotta Clay',
    colorHex: '#A75D43',
    sizes: ['XS', 'S', 'M', 'L'],
    description: 'Luxurious pure Mulberry silk wrap dress featuring billowy sleeves, unlined fluidity, and an adjustable tie sash.',
  },
  {
    id: 'prod-w-06',
    name: 'Raw Silk Hand-Block Print Anarkali',
    category: 'Ethnic Wear',
    price: 12990,
    isNew: true,
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Dusty Rose',
    colorHex: '#C99E98',
    sizes: ['S', 'M', 'L', 'XL'],
    description: 'Flared calf-length raw silk Anarkali adorned with subtle metallic hand-block floral motifs and churidar pants.',
  },
  {
    id: 'prod-w-07',
    name: 'Tailored Double-Breasted Wool Blazer',
    category: 'Western Wear',
    price: 9990,
    originalPrice: 11990,
    discountBadge: '16% OFF',
    isNew: true,
    image: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Camel Melange',
    colorHex: '#C2A580',
    sizes: ['XS', 'S', 'M', 'L'],
    description: 'Relaxed unstructured double-breasted blazer in virgin wool blend with notched lapels and horn button fasteners.',
  },
  {
    id: 'prod-w-08',
    name: 'Tiered Mulmul Cotton Summer Kurta',
    category: 'Kurtas',
    price: 3990,
    isNew: true,
    image: 'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=1000&auto=format&fit=crop',
    hoverImage: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1000&auto=format&fit=crop',
    colorName: 'Chalk White',
    colorHex: '#FBFBF9',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    description: 'Breathable tiered silhouette in fine hand-spun mulmul cotton with delicate needlework and crochet hem accents.',
  },
];

export const TRENDING_COLLECTIONS: CollectionItem[] = [
  {
    id: 'coll-festive',
    title: 'The Festive Silk Archive',
    tagline: 'Handcrafted Chanderi & Organza Sets',
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=1200&auto=format&fit=crop',
    href: '/collections/festive-silks',
  },
  {
    id: 'coll-monochrome',
    title: 'The Ivory & Noir Edit',
    tagline: 'Sculpted Dresses & Tailored Separates',
    image: 'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?q=80&w=1200&auto=format&fit=crop',
    href: '/collections/monochrome',
  },
  {
    id: 'coll-resort',
    title: 'Summer Linen & Resort',
    tagline: 'Breathable European Flax Silhouettes',
    image: 'https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=1200&auto=format&fit=crop',
    href: '/collections/resort',
  },
];
