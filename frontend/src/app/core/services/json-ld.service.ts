import { Injectable, inject, Renderer2, RendererFactory2 } from '@angular/core';
import { DOCUMENT } from '@angular/common';

/**
 * Enterprise JSON-LD Service for Google Rich Snippets & Structured Data.
 * Safely injects and removes <script type="application/ld+json"> across SSR and CSR.
 */
@Injectable({ providedIn: 'root' })
export class JsonLdService {
  private document = inject(DOCUMENT);
  private rendererFactory = inject(RendererFactory2);
  private renderer: Renderer2;
  private currentScript: HTMLScriptElement | null = null;

  constructor() {
    this.renderer = this.rendererFactory.createRenderer(null, null);
  }

  /**
   * Injects or replaces structured JSON-LD in the document <head>.
   */
  setData(schema: Record<string, unknown>): void {
    this.removeData();

    try {
      this.currentScript = this.renderer.createElement('script');
      this.renderer.setAttribute(this.currentScript, 'type', 'application/ld+json');
      this.renderer.setProperty(this.currentScript, 'text', JSON.stringify(schema));
      this.renderer.appendChild(this.document.head, this.currentScript);
    } catch {
      // Graceful fallback for non-DOM environments
    }
  }

  /**
   * Cleans up the injected JSON-LD script from <head>.
   */
  removeData(): void {
    if (this.currentScript && this.currentScript.parentNode) {
      this.renderer.removeChild(this.document.head, this.currentScript);
      this.currentScript = null;
    }
  }

  /**
   * Helper to generate Schema.org Product structured data for Google Search rich results.
   */
  setProductSchema(product: {
    name: string;
    description?: string;
    imageUrls?: string[];
    price: number;
    brandName?: string;
    sku?: string | number;
    inStock?: boolean;
    rating?: number;
    reviewCount?: number;
  }): void {
    const schema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description || `${product.name} chính hãng tại DAWN PC Retail.`,
      image: product.imageUrls && product.imageUrls.length > 0 ? product.imageUrls : undefined,
      brand: product.brandName ? { '@type': 'Brand', name: product.brandName } : undefined,
      sku: product.sku ? String(product.sku) : undefined,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'VND',
        price: product.price,
        availability:
          product.inStock !== false
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition',
        url: this.document.location?.href || undefined,
      },
    };

    if (product.rating && product.reviewCount) {
      schema['aggregateRating'] = {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount,
      };
    }

    this.setData(schema);
  }
}
