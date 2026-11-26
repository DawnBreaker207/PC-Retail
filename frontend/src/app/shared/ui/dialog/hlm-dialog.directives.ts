import { computed, Directive, input } from '@angular/core';
import { hlm } from '../core/hlm';

@Directive({
  selector: '[hlmDialogOverlay]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmDialogOverlayDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs animate-in fade-in-0 duration-200', this.userClass())
  );
}

@Directive({
  selector: '[hlmDialogContent]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmDialogContentDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm(
      'fixed left-[50%] top-[50%] z-50 grid w-[calc(100%-2rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-border/80 dark:border-border-dark bg-surface dark:bg-surface-dark text-ink dark:text-ink-dark p-6 shadow-2xl duration-200 animate-in fade-in-0 zoom-in-95 rounded-2xl max-h-[90vh] overflow-y-auto',
      this.userClass()
    )
  );
}

@Directive({
  selector: '[hlmDialogHeader]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmDialogHeaderDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('flex flex-col space-y-1 text-left pb-3 border-b border-border/60 dark:border-border-dark/60', this.userClass())
  );
}

@Directive({
  selector: '[hlmDialogFooter]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmDialogFooterDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2', this.userClass())
  );
}

@Directive({
  selector: '[hlmDialogTitle]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmDialogTitleDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('text-base font-bold leading-tight tracking-tight text-ink dark:text-ink-dark', this.userClass())
  );
}

@Directive({
  selector: '[hlmDialogDescription]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmDialogDescriptionDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('text-sm text-muted-foreground', this.userClass())
  );
}
