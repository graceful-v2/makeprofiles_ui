import { Directive, ElementRef, EventEmitter, Output, OnDestroy, AfterViewInit } from '@angular/core';

@Directive({ selector: '[mpReveal]', standalone: true })
export class RevealDirective implements AfterViewInit, OnDestroy {
  @Output() mpReveal = new EventEmitter<void>();
  private observer?: IntersectionObserver;
  constructor(private el: ElementRef) {}
  ngAfterViewInit() {
    this.observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          this.observer?.disconnect();
          this.mpReveal.emit();
        }
      },
      { rootMargin: '120px' },
    );
    this.observer.observe(this.el.nativeElement);
  }
  ngOnDestroy() {
    this.observer?.disconnect();
  }
}
