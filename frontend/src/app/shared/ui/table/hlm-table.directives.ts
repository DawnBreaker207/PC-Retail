import { computed, Directive, input } from '@angular/core';
import { hlm } from '../core/hlm';

@Directive({
  selector: '[hlmTable]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmTableDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('w-full caption-bottom text-sm border-collapse', this.userClass())
  );
}

@Directive({
  selector: '[hlmTableHeader]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmTableHeaderDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm(
      '[&_tr]:border-b [&_tr]:border-border dark:[&_tr]:border-border-dark bg-slate-100/75 dark:bg-slate-900/80',
      this.userClass()
    )
  );
}

@Directive({
  selector: '[hlmTableBody]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmTableBodyDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('[&_tr:last-child]:border-0', this.userClass())
  );
}

@Directive({
  selector: '[hlmTableRow]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmTableRowDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm(
      'border-b border-border/60 dark:border-border-dark/60 transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-800/60 data-[state=selected]:bg-primary/5',
      this.userClass()
    )
  );
}

@Directive({
  selector: '[hlmTableHead]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmTableHeadDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm(
      'h-10 px-4 text-left align-middle font-bold text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.06em] whitespace-nowrap [&:has([role=checkbox])]:pr-0',
      this.userClass()
    )
  );
}

@Directive({
  selector: '[hlmTableCell]',
  standalone: true,
  host: {
    '[class]': '_computedClass()',
  },
})
export class HlmTableCellDirective {
  readonly userClass = input<string>('', { alias: 'class' });

  protected readonly _computedClass = computed(() =>
    hlm('px-4 py-3 align-middle text-ink dark:text-ink-dark [&:has([role=checkbox])]:pr-0', this.userClass())
  );
}
