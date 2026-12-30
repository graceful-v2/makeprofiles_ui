import { HostListener } from '@angular/core';
import { palettes, hints, technical } from './editor-options';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PaperComponent } from './paper.component';
import { RevealDirective } from './reveal.directive';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, Subscription, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PaymentService } from '../../services/payment.service';
import { GlobalService } from '../../services/global.service';

interface Profile {
  design?: {
    font: string;
    color: string;
    order: string[];
    hidden: string[];
    bulletStyle: string;
    photo: string;
  };
  name: string;
  email: string;
  mobileNumber: string;
  address: string;
  targetRole: string;
  careerStage: string;
  fresher: boolean;
  templateName: string;
  maxPages: number;
  summary: string;
  skills: string;
  linkedIn: string;
  languagesKnown: string;
  includePersonalDetails: boolean;
  careerObjective: string;
  collegeProject: {
    collegeProjectName: string;
    collegeProjectSkills: string;
    collegeProjectDescription: string;
  }[];
  certificates: { courseName: string; courseStartDate: string; courseEndDate: string }[];
  achievements: { achievementsName: string; achievementsDate: string }[];
  qualification: {
    institutionName: string;
    department: string;
    fieldOfStudy?: string;
    qualificationStartYear?: string;
    qualificationEndYear: string;
  }[];
  experiences: {
    companyName: string;
    role: string;
    responsibilities: string;
    experienceYearStartDate: string;
    experienceYearEndDate: string;
    currentlyWorking: boolean;
  }[];
}
interface Draft {
  id: string;
  title: string;
  revision: number;
  updated_at?: string;
  draft: string | Profile;
}
interface PdfJob {
  id: string;
  state: string;
  pages?: number;
  purchased_at?: string;
  failure_reason?: string;
}
interface Version {
  id: string;
  job_id: string;
  revision: number;
  state: string;
  purchased_at?: string;
}
interface Listing {
  id: number;
  title: string;
  company: string;
  location: string;
  source: string;
  application_url: string;
  saved: boolean;
}
interface Application {
  job_id: number;
  status: string;
  title: string;
  company: string;
}
interface WorkItem {
  id: string;
  title: string;
  body: string;
  created_at: string;
}
interface Payment {
  order_id: string;
  amount: number;
  status: string;
  created_date: string;
}
interface Analysis {
  qualityScore: number;
  checks: { label: string; passed: boolean }[];
  matchingTerms: string[];
  unmatchedTerms: string[];
  advice?: string[];
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PaperComponent, RevealDirective],
  templateUrl: './career.component.html',
  styleUrls: ['./career.component.css'],
})
export class CareerComponent implements OnInit, OnDestroy {
  readonly palettes = palettes;
  readonly hints = hints;
  readonly technical = technical;
  proficiency = '';
  addLanguage(input: HTMLInputElement) {
    if (!input.value.trim()) return;
    this.chip('languagesKnown', input.value.trim() + (this.proficiency ? ' – ' + this.proficiency : ''));
    input.value = '';
    this.proficiency = '';
  }
  append(text: string, option: string) {
    return [text, option].filter(Boolean).join(' · ');
  }
  get rolePrompt() {
    const role = this.profile.targetRole || '';
    if (/data|analyst/i.test(role)) return 'Which dataset did you analyze, and what decision did it inform?';
    if (/design|front/i.test(role))
      return 'Which user problem did you address, and how did you test the design?';
    if (/developer|engineer/i.test(role))
      return 'Which feature did you build, how did you test it and who used it?';
    return 'What did you do, which tools did you use and what changed?';
  }
  readonly icons = [
    'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
    'M5 3h10l4 4v14H5z M9 10h5 M9 14h6 M9 18h4',
    'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    'M6 3h12v18l-6-4-6 4z',
    'M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M12 11v3',
    'M3 5h18v14H3z M3 6l9 7 9-7',
    'M4 4h16v13H9l-5 4z M8 9h8 M8 13h5',
    'M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z M19 2v5 M16.5 4.5h5 M19 16v5 M16.5 18.5h5',
    'M3 6h17v14H3V5l14-2v3 M20 11h-6v5h6',
    'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4',
  ];
  theme = Number(localStorage.getItem('mp.appearance')) || 0;

  savedAt = '';
  saveFailed = false;
  conflict = false;
  dismissed = false;
  private navigation?: Subscription;
  get pending() {
    return !!this.saving;
  }
  canLeave() {
    return !(this.dirty || this.pending) || confirm('Leave without saving your latest edits?');
  }
  @HostListener('window:beforeunload', ['$event'])
  protect(event: BeforeUnloadEvent) {
    if (this.dirty || this.pending) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  appearance(i: number) {
    this.theme = i;
    localStorage.setItem('mp.appearance', String(i));
  }
  async save() {
    if (this.pending || this.conflict) return;
    this.message = '';
    try {
      await this.flush();
    } catch (error) {
      this.report(error);
    }
  }
  remove(items: unknown[], i: number) {
    if (confirm('Remove this entry?')) {
      items.splice(i, 1);
      this.change();
    }
  }
  tokens(field: 'skills' | 'languagesKnown') {
    return (this.profile[field] || '')
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  chip(field: 'skills' | 'languagesKnown', text: string, remove = false) {
    const items = this.tokens(field).filter((s) => s.toLowerCase() !== text.trim().toLowerCase());
    if (!remove && text.trim()) items.push(text.trim());
    this.profile[field] = items.join(', ');
    this.change();
  }

  mode = localStorage.getItem('mp.mode') || 'System';
  modes = ['Light', 'Dark', 'System'];
  modeIcons = [
    'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0',
    'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z',
    'M3 4h18v13H3z M12 17v4M8 21h8',
  ];
  name = (sessionStorage.getItem('userName') || '').split(/[@ ]/)[0];
  collapsed = false;
  menuLabels = [
    'Dashboard',
    'My Resumes',
    'Find Jobs',
    'Saved Jobs',
    'My Applications',
    'Cover Letters',
    'Interview Prep',
    'Career Assistant',
    'Payments & Downloads',
    'Settings',
  ];
  groups = ['Workspace', '', 'Job search', '', '', 'Career tools', '', '', 'Account', ''];
  credits?: number;
  editing = false;
  filter = '';
  sort = 'Recent';
  category = '';
  trial = '';
  lastOperation = '';
  details = new Map<string, Profile>();
  purchases = new Map<string, Version>();
  private fetching = new Set<string>();
  get home() {
    return this.tab === 'Dashboard';
  }
  get editor() {
    return this.tab === 'My Resumes' && this.editing && !!this.active;
  }
  get results() {
    const rows = this.drafts.filter((d) =>
      [d.title, this.details.get(d.id)?.targetRole, d.updated_at]
        .join(' ')
        .toLowerCase()
        .includes(this.filter.trim().toLowerCase()),
    );
    return this.sort === 'Title' ? rows.sort((a, b) => a.title.localeCompare(b.title)) : rows;
  }
  async hydrate(id: string) {
    if (this.fetching.has(id) || this.details.has(id)) return;
    this.fetching.add(id);
    try {
      const row = await this.call<Draft>('GET', 'career/resumes/' + id);
      if (!this.details.has(id))
        this.details.set(id, {
          ...this.emptyProfile(),
          ...(typeof row.draft === 'string' ? JSON.parse(row.draft) : row.draft),
        });
      const paid = (await this.call<Version[]>('GET', 'career/resumes/' + id + '/versions')).find(
        (v) => v.purchased_at,
      );
      if (paid && !this.purchases.has(id)) this.purchases.set(id, paid);
    } catch {
      /* A failed thumbnail request never blocks editing. */
    } finally {
      this.fetching.delete(id);
    }
  }
  setMode(mode: string) {
    this.mode = mode;
    localStorage.setItem('mp.mode', mode);
  }
  async balance() {
    try {
      const userId = sessionStorage.getItem('userId');
      if (!userId) return;
      const n = await firstValueFrom(
        this.http
          .get<number>(environment.restUrl + '/credits/get-available-credits', { headers: { userId } })
          .pipe(timeout(10000)),
      );
      this.credits = typeof n === 'number' ? n : undefined;
    } catch {
      this.credits = undefined;
    }
  }
  hasEntry(rows: object[], ...fields: string[]) {
    return (
      !!rows?.length &&
      rows.every((row) => fields.every((field) => String(Reflect.get(row, field) ?? '').trim()))
    );
  }
  progress(p: Profile) {
    return [
      {
        ok: !!(
          p.name?.trim() &&
          (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email?.trim()) ||
            p.mobileNumber?.replace(/\D/g, '').length >= 7)
        ),
        tip: 'Complete your contact information',
      },
      { ok: !!p.targetRole?.trim(), tip: 'Choose a target role' },
      { ok: !!(p.summary?.trim() || p.careerObjective?.trim()), tip: 'Write a summary or objective' },
      { ok: !!p.skills?.replace(/[,;\s]/g, ''), tip: 'Add your skills' },
      { ok: this.hasEntry(p.qualification, 'institutionName', 'department'), tip: 'Add your education' },
      p.fresher
        ? {
            ok: this.hasEntry(p.collegeProject, 'collegeProjectName', 'collegeProjectDescription'),
            tip: 'Describe a project',
          }
        : {
            ok: this.hasEntry(p.experiences, 'companyName', 'role', 'responsibilities'),
            tip: 'Describe your experience',
          },
    ];
  }
  score(p: Profile) {
    return this.progress(p).filter((c) => c.ok).length;
  }
  next(p: Profile) {
    return this.progress(p).find((c) => !c.ok)?.tip;
  }
  get checks() {
    return this.progress(this.profile);
  }
  get completion() {
    return Math.round((this.score(this.profile) * 100) / 6);
  }
  get nextTip() {
    return this.next(this.profile);
  }
  pane(pane: 'edit' | 'design' | 'preview') {
    this.editorPane = pane;
    this.trial = '';
    window.scrollTo(0, 0);
  }
  useTemplate(template: string) {
    this.profile.templateName = template;
    this.change();
    this.pane('preview');
  }
  async copyDraft(id: string) {
    await this.open(id);
    if (this.editor && this.active?.id === id) await this.create('copy');
  }
  async rename(id: string) {
    await this.view(id, 'edit');
    if (this.editor && this.active?.id === id)
      setTimeout(() => document.querySelector<HTMLInputElement>('.title input')?.select());
  }
  async view(id: string, pane: 'edit' | 'preview' | 'design') {
    await this.open(id);
    if (this.editor && this.active?.id === id) this.pane(pane);
  }
  @HostListener('window:online') reconnect() {
    if (this.dirty && !this.conflict) void this.save();
  }
  get offline() {
    return !navigator.onLine;
  }
  async improve(row: any, key: string) {
    await this.work(async () => {
      this.review = undefined;
      try {
        const result = await this.call<{ suggestion: string }>('POST', 'career/writing', {
          operation: key === 'careerObjective' ? 'Career objective' : 'Improve',
          context: JSON.stringify({ field: key, text: row[key], role: this.profile.targetRole }),
        });
        this.review = { row, key, text: result.suggestion };
      } catch {
        this.message =
          'Writing assistance unavailable. Start with an action, describe your contribution and include only verified results.';
      }
    });
  }
  review?: { row: any; key: string; text: string };
  acceptReview() {
    if (this.review) {
      this.review.row[this.review.key] = this.review.text;
      this.review = undefined;
      this.change();
    }
  }
  readonly tabs = [
    'Dashboard',
    'My Resumes',
    'Find Jobs',
    'Saved Jobs',
    'My Applications',
    'Cover Letters',
    'Interview Preparation',
    'AI Career Assistant',
    'Payments and Downloads',
    'Settings',
  ];
  readonly templates = ['Basic', 'Classic', 'Corporate', 'CareerMate', 'Compact', 'Formal', 'TechAura'];
  readonly sections: Record<string, string> = {
    summary: 'Summary',
    experience: 'Experience',
    education: 'Education',
    skills: 'Skills',
    projects: 'Projects',
    certifications: 'Certifications',
    achievements: 'Achievements',
  };
  readonly accessibleTemplates = { name: 'Text-first design', templates: ['Accessible'] };
  private past: Profile[] = [];
  private future: Profile[] = [];
  private recorded?: Profile;
  printAnalysis?: { checks: { label: string; passed: boolean }[]; pages: number };
  hurecomHistory: { reference: string; location: string; recordedStatus: string }[] = [];

  templateGroups: { name: string; templates: string[] }[] = [
    { name: 'Standard designs', templates: this.templates },
  ];
  tab = 'Dashboard';
  guest = false;
  guestAvailable = false;
  profile = this.emptyProfile();
  active?: Draft;
  drafts: Draft[] = [];
  versions: Version[] = [];
  job?: PdfJob;
  busy = false;
  message = '';
  preview?: string;
  editorPane: 'edit' | 'design' | 'preview' = 'edit';
  suggestion = '';
  context = '';
  practiceAnswer = '';
  workTitle = '';
  savedWork: WorkItem[] = [];
  recommendations: (Listing & { reason: string })[] = [];
  undoSummary?: string;
  analysis?: Analysis;
  keyword = '';
  location = '';
  listings: Listing[] = [];
  applications: Application[] = [];
  payments: Payment[] = [];
  page = 0;
  dirty = false;
  recruiterVisible = false;
  topUpAmount = 10;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private previewTimer?: ReturnType<typeof setTimeout>;

  private previewSequence = 0;
  private stopped = false;
  private saving?: Promise<void>;
  private catalog?: Subscription;

  constructor(
    private http: HttpClient,

    private router: Router,
    private route: ActivatedRoute,
    private payment: PaymentService,
    private globals: GlobalService,
  ) {}

  ngOnInit() {
    this.guest = this.route.snapshot.routeConfig?.path === 'career/start';
    this.guestAvailable = sessionStorage.getItem('mp.guest-draft') !== null;
    if (this.guest) {
      try {
        this.profile = {
          ...this.emptyProfile(),
          ...JSON.parse(sessionStorage.getItem('mp.guest-draft') || '{}'),
        };
      } catch {
        this.profile = this.emptyProfile();
      }
      return;
    }
    void this.balance();
    const watchTabs = () =>
      (this.navigation = this.route.queryParamMap.subscribe((params) => {
        const name = params.get('view') || 'Dashboard';

        if (!this.tabs.includes(name)) return;
        const id = name === 'My Resumes' ? params.get('resume') : null;
        if (id && this.active?.id !== id && /^[\w-]+$/.test(id)) {
          void this.open(id);
          return;
        }
        this.editing = !!id && this.active?.id === id;
        if (this.tab !== name) void this.loadTab(name);
        window.scrollTo(0, 0);
      }));
    this.catalog = this.globals.allTemplates$.subscribe((data) => {
      if (!data) return;
      const groups = Object.entries(data as Record<string, { templateName: string }[]>)
        .map(([name, items]) => ({
          name,
          templates: [
            ...new Set(
              items
                .map((item) => item.templateName?.trim())
                .filter((template) => /^[a-zA-Z][a-zA-Z0-9]{0,49}$/.test(template)),
            ),
          ],
        }))
        .filter((group) => group.templates.length);
      if (groups.length) this.templateGroups = groups;
    });
    void this.work(async () => {
      this.drafts = await this.call('GET', 'career/resumes');
      this.recommendations = await this.call('GET', 'career/recommended-jobs');
    }).finally(() => {
      if (!this.stopped) watchTabs();
    });
  }

  saveGuest() {
    sessionStorage.setItem('mp.guest-draft', JSON.stringify(this.profile));
  }

  recoverGuest() {
    return this.work(async () => {
      const stored = sessionStorage.getItem('mp.guest-draft');
      if (!stored) return;
      await this.flush();
      await this.activate(
        await this.call('POST', 'career/resumes', { title: 'Resume draft', profile: JSON.parse(stored) }),
      );
      sessionStorage.removeItem('mp.guest-draft');
      this.guestAvailable = false;
    });
  }

  importFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/\.(pdf|docx)$/i.test(file.name) || file.size > 5_000_000) {
      this.message = 'Choose a PDF or DOCX under 5 MB.';
      return;
    }
    return this.work(async () => {
      await this.flush();
      const data = new FormData();
      data.append('resume', file);
      const fields = await this.call<Partial<Profile>>('POST', 'career/resumes/import', data);
      const profile = { ...this.emptyProfile(), ...fields, templateName: 'Basic' };
      await this.activate(await this.call('POST', 'career/resumes', { title: 'Imported resume', profile }));
      this.message =
        'Review the extracted details. Fill in missing information and correct any mistakes before generating a PDF.';
    });
  }
  ngOnDestroy() {
    this.stopped = true;
    this.navigation?.unsubscribe();
    this.catalog?.unsubscribe();
    clearTimeout(this.saveTimer);
    clearTimeout(this.previewTimer);
  }

  private emptyProfile(): Profile {
    return {
      name: '',
      email: '',
      mobileNumber: '',
      address: '',
      targetRole: '',
      careerStage: 'Fresher',
      fresher: true,
      templateName: 'Basic',
      maxPages: 1,
      summary: '',
      skills: '',
      linkedIn: '',
      languagesKnown: '',
      careerObjective: '',
      includePersonalDetails: false,
      qualification: [],
      experiences: [],
      collegeProject: [],
      certificates: [],
      achievements: [],
    };
  }

  private call<T>(method: string, path: string, body?: unknown): Promise<T> {
    return firstValueFrom(
      this.http.request<T>(method, environment.restUrl + '/' + path, { body }).pipe(timeout(35_000)),
    );
  }

  private report(error: any) {
    this.message =
      error?.status === 503
        ? 'This service is unavailable. Keep editing and try again later.'
        : error?.status === 429
          ? 'Please wait a moment before trying again.'
          : error?.status === 409
            ? 'This resume was updated elsewhere or the PDF is still unavailable.'
            : error?.error?.message || 'We could not complete that action. Please try again.';
  }

  private async work(action: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true;
    this.message = '';
    try {
      await action();
    } catch (error) {
      this.report(error);
    } finally {
      this.busy = false;
    }
  }

  select(tab: string) {
    this.filter = '';
    if (this.dirty && !this.conflict) void this.save();
    return this.router.navigate(['/career'], { queryParams: { view: tab } });
  }

  private loadTab(tab: string) {
    this.tab = tab;
    if (tab === 'Payments and Downloads') void this.balance();
    this.suggestion = '';
    this.practiceAnswer = '';
    return this.work(async () => {
      if (tab === 'Find Jobs' || tab === 'Saved Jobs') {
        this.page = 0;
        await this.search();
      }
      if (this.workCategory()) await this.loadWork();
      if (tab === 'My Applications') {
        this.applications = await this.call('GET', 'career/applications');
        this.hurecomHistory = await this.call('GET', 'career/hurecom/applications');
      }
      if (tab === 'Payments and Downloads') this.payments = await this.call('GET', 'payment/history');
      if (tab === 'Settings')
        this.recruiterVisible = (
          await this.call<{ recruiterVisible: boolean }>('GET', 'career/visibility')
        ).recruiterVisible;
    });
  }

  create(mode: 'blank' | 'profile' | 'copy') {
    return this.work(async () => {
      if (!(this.conflict && mode === 'copy')) await this.flush();
      const profile =
        mode === 'copy'
          ? this.profile
          : mode === 'profile'
            ? {
                ...this.emptyProfile(),
                ...(await this.call<Partial<Profile>>('GET', 'candidate')),
                templateName: 'Basic',
                maxPages: 1,
              }
            : this.emptyProfile();
      if (mode === 'blank') {
        try {
          const person = await this.call<Partial<Profile>>('GET', 'candidate');
          for (const key of ['name', 'email', 'mobileNumber'] as const) {
            if (typeof person?.[key] === 'string') profile[key] = person[key]!;
          }
        } catch {
          /* A new candidate can start without an existing profile. */
        }
      }
      await this.activate(
        await this.call('POST', 'career/resumes', {
          title:
            mode === 'copy'
              ? (this.active?.title || '').slice(0, 112) + ' copy'
              : [profile.name, profile.targetRole].filter(Boolean).join(' – ').slice(0, 120) || 'My resume',
          profile,
        }),
      );
    });
  }

  open(id: string) {
    return this.work(async () => {
      await this.flush();
      await this.activate(await this.call('GET', 'career/resumes/' + id));
    });
  }

  private async activate(draft: Draft) {
    this.active = draft;
    this.profile = {
      ...this.emptyProfile(),
      ...(typeof draft.draft === 'string' ? JSON.parse(draft.draft) : draft.draft),
    };
    if (this.profile.careerStage === 'Experienced') this.profile.careerStage = 'Experienced professional';
    this.profile.qualification ??= [];
    this.profile.experiences ??= [];
    this.profile.collegeProject ??= [];
    this.profile.certificates ??= [];
    this.profile.achievements ??= [];
    this.past = [];
    this.future = [];
    if (this.profile.templateName === 'Accessible') void this.design;
    this.recorded = structuredClone(this.profile);
    this.printAnalysis = undefined;
    this.tab = 'My Resumes';
    this.editing = true;

    this.trial = '';
    this.versions = [];
    this.details.set(draft.id, structuredClone(this.profile));
    void this.router.navigate(['/career'], { queryParams: { view: this.tab, resume: draft.id } });
    window.scrollTo(0, 0);
    this.savedAt = '';
    this.saveFailed = false;
    this.conflict = false;
    this.review = undefined;
    this.suggestion = '';
    this.undoSummary = undefined;
    this.dismissed = false;
    this.editorPane = 'edit';
    this.job = undefined;
    this.preview = undefined;
    this.analysis = undefined;
    this.dirty = false;
    this.schedulePreview();
    this.drafts = await this.call('GET', 'career/resumes');
    await this.loadVersions();
  }

  move<T>(list: T[], index: number, offset: number) {
    const target = index + offset;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    this.change();
  }

  get design() {
    return (this.profile.design ??= {
      font: 'sans',
      color: '#17354a',
      order: Object.keys(this.sections),
      hidden: [],
      bulletStyle: 'text',
      photo: '',
    });
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  change(record = true) {
    if (this.profile.templateName === 'Accessible') void this.design;
    if (record && this.recorded && JSON.stringify(this.recorded) !== JSON.stringify(this.profile)) {
      this.past.push(this.recorded);
      if (this.past.length > 40) this.past.shift();
      this.future = [];
    }
    this.recorded = structuredClone(this.profile);
    this.printAnalysis = undefined;
    this.dirty = true;
    this.savedAt = '';
    this.job = undefined;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush().catch((error) => this.report(error)), 800);
    this.schedulePreview();
  }

  restoreEdit(redo: boolean) {
    const restored = (redo ? this.future : this.past).pop();
    if (!restored) return;
    (redo ? this.past : this.future).push(structuredClone(this.profile));
    this.review = undefined;
    this.profile = restored;
    this.change(false);
  }

  showSection(key: string, visible: boolean) {
    const hidden = this.design.hidden.filter((item) => item !== key);
    if (!visible) hidden.push(key);
    this.design.hidden = hidden;
    this.change();
  }

  async setPhoto(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5_000_000) {
      this.message = 'Choose a JPEG or PNG under 5 MB.';
      return;
    }
    const active = this.active;
    try {
      const bitmap = await createImageBitmap(file, { resizeWidth: 220, resizeQuality: 'high' });
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 220;
        canvas.height = 220;
        const context = canvas.getContext('2d');
        if (!context || this.active !== active) return;
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, 220, 220);
        const size = Math.min(bitmap.width, bitmap.height);
        context.drawImage(
          bitmap,
          (bitmap.width - size) / 2,
          (bitmap.height - size) / 2,
          size,
          size,
          0,
          0,
          220,
          220,
        );
        this.design.photo = canvas.toDataURL('image/jpeg', 0.82);
        this.change();
      } finally {
        bitmap.close();
      }
    } catch {
      this.message = 'This image could not be opened.';
    }
  }

  checkPrint(id: string) {
    return this.work(async () => {
      this.printAnalysis = await this.call('GET', 'career/resumes/jobs/' + id + '/analysis');
    });
  }

  private async flush() {
    clearTimeout(this.saveTimer);
    while (this.saving) await this.saving;
    if (this.conflict) throw { status: 409 };
    if (!this.dirty || !this.active) return;
    this.dirty = false;
    const draft = this.active;
    this.saveFailed = false;
    const title = draft.title;
    const snapshot = structuredClone(this.profile);
    this.saving = this.call<Draft>('PUT', 'career/resumes/' + draft.id, {
      title,
      revision: draft.revision,
      profile: structuredClone(this.profile),
    })
      .then((result) => {
        draft.revision = result.revision;
        this.savedAt = new Date().toLocaleTimeString();
        this.message = '';
        this.details.set(draft.id, snapshot);
        this.drafts = [
          { ...draft, title, updated_at: result.updated_at || new Date().toISOString() },
          ...this.drafts.filter((item) => item.id !== draft.id),
        ];
      })
      .catch((error) => {
        this.saveFailed = true;
        this.conflict = error?.status === 409;
        this.dirty = true;
        throw error;
      })
      .finally(() => {
        this.saving = undefined;
      });
    await this.saving;
    if (this.dirty && !this.stopped) await this.flush();
  }

  previewError = false;
  schedulePreview() {
    this.previewError = false;
    clearTimeout(this.previewTimer);
    const sequence = ++this.previewSequence;
    if (!this.profile.name.trim()) {
      this.preview = undefined;
      return;
    }
    this.previewTimer = setTimeout(() => void this.render(sequence), 650);
  }

  private async render(sequence: number) {
    try {
      const result = await this.call<{ html: string }>('POST', 'career/resumes/preview', this.profile);
      if (sequence !== this.previewSequence || this.stopped) return;
      this.preview = result.html;
    } catch (error) {
      if (sequence === this.previewSequence && !this.stopped) {
        this.preview = undefined;
        this.previewError = true;
        this.report(error);
      }
    }
  }

  private async loadVersions() {
    if (this.active) {
      this.versions = await this.call('GET', 'career/resumes/' + this.active.id + '/versions');
      const paid = this.versions.find((v) => v.purchased_at);
      if (paid) this.purchases.set(this.active.id, paid);
    }
  }

  generate() {
    this.pane('preview');
    return this.work(async () => {
      if (!this.active) return;
      await this.flush();
      let job = await this.call<PdfJob>('POST', 'career/resumes/' + this.active.id + '/generate');
      this.job = job;
      for (
        let attempt = 0;
        attempt < 20 && ['PENDING', 'QUEUED', 'PROCESSING'].includes(job.state);
        attempt++
      ) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (this.stopped || this.job?.id !== job.id) return;
        job = await this.call('GET', 'career/resumes/jobs/' + job.id);
        this.job = job;
      }
      await this.loadVersions();
      if (job.failure_reason === 'PAGE_LIMIT')
        this.message =
          this.profile.maxPages === 1
            ? 'Your resume contains more information than this one-page format can accommodate. Choose a two-page format or shorten some sections.'
            : 'Your resume exceeds the page limit. Choose a longer format or shorten some sections.';
      else if (job.state === 'FAILED')
        this.message = 'The PDF could not be prepared. Try again or select another template.';
      else if (job.state !== 'COMPLETED')
        this.message = 'The PDF is still being prepared. Check again shortly.';
    });
  }

  purchase(id: string) {
    if (!confirm('Use one credit for this version? You can download it again for free.')) return;
    return this.work(async () => {
      await this.call('POST', 'career/resumes/jobs/' + id + '/purchase');
      this.job = await this.call('GET', 'career/resumes/jobs/' + id);
      void this.balance();
      await this.loadVersions();
    });
  }

  download(id: string) {
    return this.work(async () => {
      const pdf = await firstValueFrom(
        this.http
          .get(environment.restUrl + '/career/resumes/jobs/' + id + '/download', { responseType: 'blob' })
          .pipe(timeout(30_000)),
      );
      const url = URL.createObjectURL(pdf);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'resume.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
  }

  printPreview(id: string) {
    if (this.busy) return;
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      this.message = 'Allow pop-ups to open the PDF preview.';
      return;
    }
    tab.opener = null;
    void this.work(async () => {
      try {
        const preview = await firstValueFrom(
          this.http
            .get(environment.restUrl + '/career/resumes/jobs/' + id + '/preview', { responseType: 'blob' })
            .pipe(timeout(30_000)),
        );
        const url = URL.createObjectURL(preview);
        tab.location.replace(url);
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (error) {
        tab.close();
        throw error;
      }
    });
  }

  analyze() {
    return this.work(async () => {
      const p = this.profile;
      this.analysis = await this.call('POST', 'career/analysis', {
        hasName: !!p.name.trim(),
        hasContact: !!(p.email.trim() || p.mobileNumber.trim()),
        hasHistory: !!(p.qualification.length || p.experiences.length),
        summary: p.summary,
        skills: p.skills,
        jobDescription: this.context,
      });
    });
  }

  write(operation: string) {
    this.lastOperation = operation;
    return this.work(async () => {
      const p = this.profile;
      const resumeFacts = this.active
        ? JSON.stringify({
            targetRole: p.targetRole,
            careerStage: p.careerStage,
            summary: p.summary,
            skills: p.skills,
            education: p.qualification,
            experience: p.experiences,
          })
        : '';
      const practice =
        operation === 'Interview feedback'
          ? '\nPractice questions: ' + this.suggestion + '\nCandidate answer: ' + this.practiceAnswer
          : '';
      const result = await this.call<{ suggestion: string }>('POST', 'career/writing', {
        operation,
        context: resumeFacts + '\n' + this.context + practice,
      });
      this.suggestion = result.suggestion;
    });
  }

  private workCategory() {
    return new Map([
      ['Cover Letters', 'COVER_LETTER'],
      ['Interview Preparation', 'INTERVIEW'],
      ['AI Career Assistant', 'ASSISTANT'],
    ]).get(this.tab);
  }

  private async loadWork() {
    this.savedWork = await this.call('GET', 'career/work?category=' + this.workCategory());
  }

  saveWork() {
    return this.work(async () => {
      await this.call('POST', 'career/work', {
        category: this.workCategory(),
        title: this.workTitle || this.tab,
        body: this.suggestion,
      });
      this.workTitle = '';
      await this.loadWork();
    });
  }

  removeWork(id: string) {
    if (!confirm('Remove this saved item? This cannot be undone.')) return;
    return this.work(async () => {
      await this.call('DELETE', 'career/work/' + id);
      await this.loadWork();
    });
  }

  applySummary() {
    this.undoSummary = this.profile.summary;
    this.profile.summary = this.suggestion;
    this.suggestion = '';
    this.change();
  }

  async search() {
    const query = new URLSearchParams({
      keyword: this.keyword,
      location: this.location,
      page: String(this.page),
      saved: String(this.tab === 'Saved Jobs'),
    });
    this.listings = await this.call('GET', 'career/jobs?' + query.toString());
  }

  searchPage(page: number) {
    return this.work(async () => {
      this.page = page;
      await this.search();
    });
  }

  saveListing(job: Listing) {
    return this.work(async () => {
      await this.call(job.saved ? 'DELETE' : 'PUT', 'career/jobs/' + job.id + '/saved');
      await this.search();
    });
  }

  track(id: number, status: string) {
    return this.work(async () => {
      await this.call('PUT', 'career/jobs/' + id + '/application', { status });
      this.message = 'Application status saved.';
      if (this.tab === 'My Applications') this.applications = await this.call('GET', 'career/applications');
    });
  }

  safeLink(url: string): string | null {
    try {
      return new URL(url).protocol === 'https:' ? url : null;
    } catch {
      return null;
    }
  }

  visibility(visible: boolean) {
    return this.work(async () => {
      await this.call('PUT', 'career/visibility', { recruiterVisible: visible });
      this.recruiterVisible = visible;
      this.message = 'Profile sharing preference saved.';
    });
  }

  topUp() {
    if (!Number.isInteger(this.topUpAmount) || this.topUpAmount < 10) {
      this.message = 'Enter a whole rupee amount of at least ₹10.';
      return;
    }
    if (!confirm('Open checkout for ₹' + this.topUpAmount + '?')) return;
    this.payment.initRazorPays(() => {
      void this.work(async () => {
        this.payments = await this.call('GET', 'payment/history');
        void this.balance();
        this.message = 'Your payment was confirmed.';
      });
    });
    this.payment.payWithRazorPay(this.topUpAmount * 100);
  }

  recoverPayment(orderId: string) {
    return this.work(async () => {
      const confirmed = await this.call<boolean>('POST', 'payment/recover/' + encodeURIComponent(orderId));
      this.payments = await this.call('GET', 'payment/history');
      void this.balance();
      this.message = confirmed ? 'Your payment was confirmed.' : 'A completed payment is not available yet.';
    });
  }

  logout() {
    return this.work(async () => {
      await this.flush();
      await this.call('POST', 'auth/logout');
      sessionStorage.clear();
      localStorage.clear();
      this.appearance(this.theme);
      this.setMode(this.mode);
      await this.router.navigate(['/']);
    });
  }
}
