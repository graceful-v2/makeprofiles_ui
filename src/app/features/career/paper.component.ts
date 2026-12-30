import { printInsets } from './page-layout';
import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  ViewChild,
  Input,
  OnChanges,
  AfterViewInit,
  OnDestroy,
  HostListener,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { HttpClient } from '@angular/common/http';
import { Subscription, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'mp-paper',
  standalone: true,
  imports: [CommonModule],
  template: ` <div class="controls" *ngIf="!mini">
      <button (click)="fit(false)">Fit width</button><button (click)="fit(true)">Fit page</button>
      <button (click)="zoom(-0.15)" aria-label="Zoom out">−</button>
      <button (click)="fit(false)" title="Reset zoom to fit width" aria-label="Reset zoom">
        {{ scale | percent }}
      </button>
      <button (click)="zoom(0.15)" aria-label="Zoom in">+</button>
      <button (click)="expand()">{{ full ? 'Exit full screen' : 'Full screen' }}</button>
    </div>
    <div class="canvas" #canvas [class.mini]="mini">
      <div *ngIf="!url" class="fallback">
        {{ failure ? 'Preview unavailable' : waiting ? 'Preparing preview…' : 'Add your name to preview' }}
      </div>
      <div class="sizer" *ngIf="url" [style.width.px]="794 * scale" [style.height.px]="1123 * scale">
        <div class="paper" [style.transform]="'scale(' + scale + ')'">
          <iframe
            #frame
            title="Resume preview"
            tabindex="-1"
            sandbox="allow-same-origin"
            [src]="url"
            (load)="measure(frame)"
          ></iframe>
        </div>
      </div>
    </div>
    <div *ngIf="!mini && url" class="controls">
      <button *ngIf="pages > 1" [disabled]="page === 1" (click)="go(-1)">Previous</button>
      <span aria-live="polite">Page {{ page }} of {{ pages }} · A4 draft</span>
      <button *ngIf="pages > 1" [disabled]="page === pages" (click)="go(1)">Next</button>
    </div>`,
  host: { '[class.full]': 'full', '[class.compact]': 'compact' },
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .canvas {
        overflow: auto;
        max-height: 65dvh;
        overscroll-behavior: contain;
        background: var(--desk);
        border-radius: 14px;
        padding: 14px;
        scrollbar-gutter: stable;
      }
      @media (max-width: 849px) {
        :host(.compact:not(.full)) .canvas {
          max-height: min(260px, 45dvh);
        }
        :host(.compact:not(.full)) .controls:first-child button:not(:last-child) {
          display: none;
        }
      }
      .sizer {
        margin: auto;
        box-shadow: 0 4px 14px #091e3726;
      }
      .paper,
      iframe {
        border: none;
        width: 794px;
        height: 1123px;
        background: white;
        transform-origin: top left;
        pointer-events: none;
        color-scheme: light;
      }
      .mini {
        padding: 0;
        border-radius: 3px;
        aspect-ratio: 210/297;
        max-height: none;
        overflow: hidden;
        scrollbar-gutter: auto;
        box-shadow: 0 4px 15px #091e3726;
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-items: center;
        gap: 4px;
        margin: 6px 0;
        font-size: 14px;
      }
      button {
        color: inherit;
        font: inherit;
        background: var(--glass);
        border: 1px solid var(--line);
        min-width: 44px;
        min-height: 44px;
        padding: 5px 9px;
        border-radius: 12px;
        cursor: pointer;
      }
      button:active {
        transform: scale(0.96);
      }
      button:disabled {
        opacity: 0.52;
      }
      .fallback {
        display: grid;
        place-items: center;
        min-height: 180px;
        text-align: center;
        color: var(--muted);
        font-size: 14px;
      }
      :host(.full) {
        position: fixed;
        inset: 0;
        z-index: 90;
        background: var(--base);
        padding: max(8px, env(safe-area-inset-top)) 8px max(8px, env(safe-area-inset-bottom));
        display: flex;
        flex-direction: column;
      }
      .full .canvas,
      :host(.full) .canvas {
        max-height: none;
        flex: 1;
      }
    `,
  ],
})
export class PaperComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() html?: string;
  @Input() mini = false;
  @Input() compact = false;
  @Input() profile?: object;
  @Input() templateName?: string;
  @ViewChild('canvas') canvas!: ElementRef<HTMLElement>;
  private resize?: ResizeObserver;
  private observer?: IntersectionObserver;
  private request?: Subscription;
  private blob = '';
  private visible = false;
  private fitPage = false;
  private doc?: Document;
  scale = 0.25;
  pages = 1;
  page = 1;
  full = false;
  failure = false;
  waiting = false;
  url?: SafeResourceUrl;
  constructor(
    private sanitizer: DomSanitizer,
    private http: HttpClient,
    private host: ElementRef<HTMLElement>,
  ) {}
  ngAfterViewInit() {
    this.resize = new ResizeObserver(() => this.fit(this.fitPage));
    this.resize.observe(this.canvas.nativeElement);
    this.observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !this.visible) {
        this.visible = true;
        this.refresh();
      }
    });
    this.observer.observe(this.host.nativeElement);
  }
  ngOnChanges() {
    if (this.visible) this.refresh();
    if (this.canvas) this.fit(this.fitPage);
  }
  private refresh() {
    this.request?.unsubscribe();
    this.failure = false;
    if (this.profile) {
      this.waiting = true;
      this.request = this.http
        .post<{ html: string }>(environment.restUrl + '/career/resumes/preview', {
          ...this.profile,
          ...(this.templateName ? { templateName: this.templateName } : {}),
        })
        .pipe(timeout(25000))
        .subscribe({
          next: (r) => this.show(r.html),
          error: () => {
            this.failure = true;
            this.waiting = false;
          },
        });
    } else this.show(this.html || '');
  }
  private show(raw: string) {
    this.waiting = false;
    URL.revokeObjectURL(this.blob);
    this.url = undefined;
    this.doc = undefined;
    if (!raw) return;
    // Apply the template's print margins in screen media. Column gaps equal the two page margins.
    const [top, right, bottom, left] = printInsets(raw);
    const safe = raw
      .replace(/@media\s+screen\b/gi, '@media not all')
      .replace(/<link\b[^>]*>|<meta\b[^>]*>/gi, '')
      .replace(/@media\s+print\b/gi, '@media all');
    const content = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">${safe}
 <style>html{padding:${top}px ${right}px ${bottom}px ${left}px!important;box-sizing:border-box!important;overflow:hidden!important;background:white}
 body{height:${1123 - top - bottom}px!important;column-width:${794 - left - right}px;column-gap:${left + right}px;column-fill:auto;overflow:visible!important}
 p,li,td,a{overflow-wrap:anywhere}h1,h2,h3,h4{break-after:avoid}img{max-width:100%}</style>`;
    this.blob = URL.createObjectURL(new Blob([content], { type: 'text/html' }));
    this.url = this.sanitizer.bypassSecurityTrustResourceUrl(this.blob);
  }
  measure(frame: HTMLIFrameElement) {
    const doc = frame.contentDocument;
    if (!doc || doc.URL !== this.blob) return;
    this.doc = doc;
    this.pages = Math.max(1, Math.round(doc.documentElement.scrollWidth / 794));
    this.page = Math.min(this.page, this.pages);
    this.go(0);
  }
  go(offset: number) {
    this.page += offset;
    this.doc?.defaultView?.scrollTo(794 * (this.page - 1), 0);
    this.canvas.nativeElement.scrollTop = 0;
  }
  fit(page: boolean) {
    this.fitPage = page;
    const canvas = this.canvas.nativeElement;
    const w = (canvas.clientWidth - (this.mini ? 0 : 28)) / 794;
    if (this.compact && !this.full && window.matchMedia('(max-width:849px)').matches) {
      this.scale = Math.min(w, (Math.min(260, window.innerHeight * 0.45) - 28) / 1123);
      return;
    }
    if (w > 0) this.scale = page ? Math.min(w, ((this.full ? 0.78 : 0.6) * window.innerHeight) / 1123) : w;
  }
  zoom(step: number) {
    this.scale = Math.max(0.2, Math.min(2.5, this.scale + step));
  }
  expand() {
    this.full = !this.full;
    this.fit(this.fitPage);
    this.host.nativeElement.closest('section.editor')?.classList.toggle('expanded-paper', this.full);
  }
  @HostListener('document:keydown.escape') escape() {
    if (this.full) this.expand();
  }
  ngOnDestroy() {
    if (this.full) this.expand();
    this.observer?.disconnect();
    this.resize?.disconnect();
    this.request?.unsubscribe();
    URL.revokeObjectURL(this.blob);
  }
}
