import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { AuthService } from './auth.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the radar filters heading', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h2')?.textContent).toContain('Filtrar Radar Cercano');
    expect(compiled.querySelector('.map-label-left')?.textContent).toContain('Track de mascotas');
    expect(compiled.querySelector('.map-publish-button')?.textContent).toContain('Dar en adopción');
  });

  it('should allow an adopter to open the pet publication form', () => {
    const fixture = TestBed.createComponent(App);
    TestBed.inject(AuthService).session.set({
      access: 'access-token',
      refresh: 'refresh-token',
      email: 'persona@example.com',
      username: 'persona',
      role: 'ADOPTANTE',
    });

    fixture.componentInstance.openPublisher();

    expect(fixture.componentInstance.page).toBe('publish');
  });

  it('should limit pet name and age and offer the configured species', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    app.page = 'publish';
    fixture.detectChanges();

    TestBed.inject(HttpTestingController)
      .expectOne((request) => request.url === '/api/v1/mascotas/radar/')
      .flush([]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#pet-name')?.getAttribute('maxlength')).toBe('15');
    expect(compiled.querySelector('#pet-age')?.getAttribute('maxlength')).toBe('3');
    expect(
      Array.from(compiled.querySelectorAll('#pet-species option')).map((option) =>
        option.textContent?.trim(),
      ),
    ).toEqual(['Perro', 'Gato', 'Conejo', 'Otros']);

    app.petName = 'Mora!';
    expect(app.isPetNameValid).toBeFalse();
    app.petName = 'Mora123';
    expect(app.isPetNameValid).toBeTrue();
    app.petAge = 1000;
    expect(app.isPetAgeValid).toBeFalse();
    TestBed.inject(HttpTestingController).verify();
  });

  it('should offer current location or map selection instead of coordinate inputs', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    app.page = 'publish';
    app.publishStep = 2;
    fixture.detectChanges();

    TestBed.inject(HttpTestingController)
      .expectOne((request) => request.url === '/api/v1/mascotas/radar/')
      .flush([]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Usar mi ubicación actual');
    expect(compiled.textContent).toContain('Elegir en el mapa');
    expect(compiled.querySelector('#pet-lat')).toBeNull();
    expect(compiled.querySelector('#pet-lng')).toBeNull();

    app.onPetLocationPicked({ lat: -33.45, lng: -70.66 });
    expect(app.petLatitude).toBe(-33.45);
    expect(app.petLongitude).toBe(-70.66);
    expect(app.petLocationMethod).toBe('map');
    expect(app.petLocation).toEqual({ lat: -33.45, lng: -70.66 });

    TestBed.inject(HttpTestingController).verify();
  });

  it('should show a readable message when the API returns an HTML error page', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const httpTesting = TestBed.inject(HttpTestingController);

    httpTesting
      .expectOne((request) => request.url === '/api/v1/mascotas/radar/')
      .flush('<!doctype html><html></html>', {
        status: 502,
        statusText: 'Bad Gateway',
      });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert.textContent).toContain('No pudimos cargar el radar.');
    expect(alert.textContent).not.toContain('<html>');
    httpTesting.verify();
  });

  it('should show registration errors immediately above the create account button', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    app.page = 'register';
    fixture.detectChanges();

    TestBed.inject(HttpTestingController)
      .expectOne((request) => request.url === '/api/v1/mascotas/radar/')
      .flush([]);

    app.errorMessage = 'La contraseña es demasiado común.';
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('.registration-form') as HTMLFormElement;
    const alert = form.querySelector('[role="alert"]');
    const submit = form.querySelector('button[type="submit"]');
    expect(alert?.textContent).toContain('La contraseña es demasiado común.');
    expect(alert?.nextElementSibling).toBe(submit);
    expect(fixture.nativeElement.querySelector('main > .notice-error')).toBeNull();
    TestBed.inject(HttpTestingController).verify();
  });

  it('should update the accessible password strength indicator', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    app.page = 'register';
    app.password = 'Abcdefgh123!';
    fixture.detectChanges();

    TestBed.inject(HttpTestingController)
      .expectOne((request) => request.url === '/api/v1/mascotas/radar/')
      .flush([]);
    fixture.detectChanges();

    const progress = fixture.nativeElement.querySelector('[role="progressbar"]');
    expect(progress.getAttribute('aria-valuenow')).toBe('4');
    expect(progress.getAttribute('aria-valuetext')).toBe('Fuerte');
    expect(fixture.nativeElement.querySelector('.password-strength-label strong').textContent).toContain('Fuerte');
    TestBed.inject(HttpTestingController).verify();
  });
});
