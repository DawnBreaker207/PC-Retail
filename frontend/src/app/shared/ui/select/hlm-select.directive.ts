import { computed, Directive, input } from '@angular/core';
import { cva, type VariantProps } from 'class-variance-authority';
import { hlm } from '../core/hlm';

export const selectVariants = cva(
  "w-full appearance-none rounded-xl border border-border/80 dark:border-border-dark bg-surface dark:bg-surface-dark px-3 pr-8 text-sm font-medium text-ink dark:text-ink-dark shadow-2xs transition-colors cursor-pointer bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-no-repeat bg-[right_0.65rem_center] bg-[length:14px_14px] hover:border-primary/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      size: {
        default: 'h-10',
        sm: 'h-9 px-3 pr-8 text-xs',
        lg: 'h-12 px-4 pr-9 text-base',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  }
);

export type SelectVariants = VariantProps<typeof selectVariants>;

@Directive({
  selector: '[hlmSelect]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmSelectDirective {
  readonly userClass = input<string>('', { alias: 'class' });
  readonly size = input<SelectVariants['size']>('default');

  protected readonly _computedClass = computed(() =>
    hlm(selectVariants({ size: this.size() }), this.userClass())
  );
}
