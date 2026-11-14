import { Directive, ElementRef, inject, AfterViewInit } from '@angular/core';

/**
 * Enterprise Autofocus Directive using Angular modern signals and lifecycle.
 */
@Directive({
  selector: '[appAutofocus]',
  standalone: true,
})
export class AutofocusDirective implements AfterViewInit {
  private el = inject(ElementRef<HTMLElement>);

  ngAfterViewInit() {
    setTimeout(() => {
      this.el.nativeElement.focus?.();
    }, 50);
  }
}
