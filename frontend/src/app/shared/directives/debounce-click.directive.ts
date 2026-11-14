import {
  Directive,
  output,
  input,
  OnInit,
  HostListener,
  DestroyRef,
  inject,
} from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

/**
 * Reusable Debounce Click Directive to prevent rapid duplicate clicks / double submissions.
 */
@Directive({
  selector: '[appDebounceClick]',
  standalone: true,
})
export class DebounceClickDirective implements OnInit {
  private destroyRef = inject(DestroyRef);
  private clicks = new Subject<MouseEvent>();

  debounceTimeMs = input<number>(300, { alias: 'appDebounceTime' });
  debounceClick = output<MouseEvent>({ alias: 'appDebounceClick' });

  ngOnInit() {
    this.clicks
      .pipe(
        debounceTime(this.debounceTimeMs()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((e) => this.debounceClick.emit(e));
  }

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.clicks.next(event);
  }
}

/**
 * Enterprise Directive Composition API Example (Angular 15+ hostDirectives).
 * Composes DebounceClickDirective directly onto buttons with exposed inputs & outputs.
 */
@Directive({
  selector: 'button[appDebouncedSubmit]',
  standalone: true,
  hostDirectives: [
    {
      directive: DebounceClickDirective,
      inputs: ['appDebounceTime: debounceDelay'],
      outputs: ['appDebounceClick: debouncedSubmit'],
    },
  ],
})
export class DebouncedSubmitDirective {}
