import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild, OnDestroy } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { GlobalService } from '../../services/global.service';
import { Subscription } from 'rxjs';
import catalog from '../../../assets/templates/templates.json';

interface Design { templateName: string; templateLocation: string; templateType: string; }

@Component({
  selector: 'app-cinematic-landing',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './cinematic-landing.component.html',
  styleUrl: './cinematic-landing.component.css',
})
export class CinematicLandingComponent implements OnDestroy {
  @ViewChild('previewDialog') previewDialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('uploadDialog') uploadDialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('gallery') gallery!: ElementRef<HTMLElement>;
  @ViewChild('heroArt') heroArt!: ElementRef<HTMLElement>;
  @ViewChild('robotCanvas') robotCanvas!: ElementRef<HTMLCanvasElement>;
  menuOpen = false;
  readonly year = new Date().getFullYear();
  scrolled = false;
  active = 'home';
  designs: Design[] = catalog.resumePaths as Design[];
  selected: Design | null = null;
  demoIndex = 0;
  readonly demos = [
    { prompt: 'Write my summary', answer: 'Detail-oriented software developer with experience building reliable web applications. Skilled in Java, REST APIs and collaborative problem-solving.' },
    { prompt: 'Improve my wording', answer: 'Developed and maintained responsive web interfaces, collaborating with design and engineering teams to improve the user experience.' },
    { prompt: 'Prepare for an interview', answer: 'Tell me about a project where you solved a difficult problem. Describe the situation, your approach and the outcome.' },
    { prompt: 'Suggest skills', answer: 'For a Java developer, consider listing Java, Spring Boot, SQL, testing and version control when they reflect your experience.' },
  ];
  readonly steps = [
    ['01', 'Start your resume', 'Create a draft or import an existing PDF or DOCX in your workspace.'],
    ['02', 'Refine with AI', 'Review writing suggestions and keep the words that sound like you.'],
    ['03', 'Choose a design', 'Explore professional layouts and preview your own content.'],
    ['04', 'Review and download', 'Check your A4 PDF and confirm any required credit or payment.'],
    ['05', 'Explore jobs', 'Search opportunities and save roles in your workspace.'],
  ];
  readonly stepIcons = [
    'M6 3h9l5 5v13H6zM14 3v6h6M9 13h8M9 17h6',
    'M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z',
    'M4 3h16v18H4zM4 9h16M10 9v12',
    'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    'M3 8h18v13H3zM8 8V4h8v4M3 13h18',
  ];
  private subscription: Subscription;
  private observer?: IntersectionObserver;
  private frame = 0;
  private robotObserver?: IntersectionObserver;
  private disposeRobot?: () => void;
  private destroyed = false;
  robotReady = false;
  constructor(private router: Router, globals: GlobalService) {
    this.subscription = globals.allTemplates$.subscribe((data: any) => {
      if (!data) return;
      const entries = (Object.values(data) as Design[][]).flat();
      const unique = entries.filter((d, i) => d.templateName && d.templateLocation &&
        entries.findIndex(x => x.templateName === d.templateName) === i);
      if (unique.length) this.designs = unique;
    });
  }
  ngAfterViewInit() {
    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          this.active = entry.target.id;
          entry.target.classList.add('entered');
        }
      }, { rootMargin: '-20% 0px -60% 0px' });
      document.querySelectorAll('.mp-landing section[id]').forEach(el => this.observer!.observe(el));
    }
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('popstate', this.onHistory);
    if ('IntersectionObserver' in window) {
      this.robotObserver = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        this.robotObserver?.disconnect();
        const canvas = this.robotCanvas.nativeElement;
        if (!canvas.getContext('webgl2')) return;
        void import('./robot-scene').then(scene => {
          if (this.destroyed) return;
          try {
            this.disposeRobot = scene.mountRobot(canvas, matchMedia('(prefers-reduced-motion: reduce)').matches);
            this.robotReady = true;
          } catch { /* Keep the illustrated fallback. */ }
        }).catch(() => { /* Keep the illustrated fallback. */ });
      }, { rootMargin: '160px' });
      this.robotObserver.observe(this.robotCanvas.nativeElement);
    }
    this.onScroll();
  }
  private onHistory = (event: PopStateEvent) => {
    const id = event.state?.mpSection || 'home';
    if (['home','templates','assistant','jobs','how','interview','pricing'].includes(id)) {
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    }
  };
  private onScroll = () => { this.scrolled = window.scrollY > 20; };
  moveArt(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = this.heroArt?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      el.style.setProperty('--dx', ((event.clientX - rect.left) / rect.width - .5) * 8 + 'px');
      el.style.setProperty('--dy', ((event.clientY - rect.top) / rect.height - .5) * 6 + 'px');
    });
  }
  resetArt() {
    this.heroArt?.nativeElement.style.setProperty('--dx', '0px');
    this.heroArt?.nativeElement.style.setProperty('--dy', '0px');
  }
  goTo(id: string) {
    this.menuOpen = false;
    if (history.state?.mpSection !== id) {
      history.pushState({ ...history.state, mpSection: id }, '', location.href);
    }
    document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  scrollGallery(direction: number) {
    this.gallery.nativeElement.scrollBy({ left: direction * 260, behavior: 'smooth' });
  }
  preview(design: Design) {
    this.selected = design;
    this.previewDialog.nativeElement.showModal();
  }
  useDesign(design: Design) {
    this.previewDialog.nativeElement.close();
    try {
      const draft = JSON.parse(sessionStorage.getItem('mp.guest-draft') || '{}');
      sessionStorage.setItem('mp.guest-draft', JSON.stringify({ ...draft, templateName: design.templateName }));
    } catch { return; }
    void this.router.navigate(['/career/start']);
  }
  ngOnDestroy() {
    this.destroyed = true;
    this.robotObserver?.disconnect();
    this.disposeRobot?.();
    this.subscription.unsubscribe();
    this.observer?.disconnect();
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('popstate', this.onHistory);
    cancelAnimationFrame(this.frame);
  }
}
