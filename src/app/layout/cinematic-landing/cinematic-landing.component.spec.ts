import { BehaviorSubject } from 'rxjs';
import { CinematicLandingComponent } from './cinematic-landing.component';

describe('Cinematic landing', () => {
  let catalog: BehaviorSubject<any>;
  let navigate: jasmine.Spy;
  let component: CinematicLandingComponent;
  beforeEach(() => {
    catalog = new BehaviorSubject(null);
    navigate = jasmine.createSpy('navigate').and.resolveTo(true);
    component = new CinematicLandingComponent({ navigate } as any, { allTemplates$: catalog } as any);
  });
  afterEach(() => {
    component.ngOnDestroy();
    sessionStorage.removeItem('mp.guest-draft');
  });
  it('shows the bundled catalog until the live catalog is available', () => {
    expect(component.designs.length).toBeGreaterThan(0);
  });
  it('deduplicates live designs by name', () => {
    catalog.next({ first: [{ templateName:'Basic', templateLocation:'basic.png', templateType:'Single Page' }],
      second: [{ templateName:'Basic', templateLocation:'basic.png', templateType:'Single Page' }] });
    expect(component.designs.length).toBe(1);
  });
  it('keeps the guest draft when choosing a design', () => {
    sessionStorage.setItem('mp.guest-draft', JSON.stringify({ name:'Test Candidate' }));
    component.previewDialog = { nativeElement: { close: () => {} } } as any;
    component.useDesign(component.designs[0]);
    expect(JSON.parse(sessionStorage.getItem('mp.guest-draft') || '{}')).toEqual(
      jasmine.objectContaining({ name:'Test Candidate', templateName:component.designs[0].templateName }));
    expect(navigate).toHaveBeenCalledWith(['/career/start']);
  });
});
