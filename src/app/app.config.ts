import { ApplicationConfig, importProvidersFrom, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideClientHydration } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { environment } from '../environments/environment';
import { httpInterceptor } from './interceptors/http.interceptor';
import { proxyInterceptor } from './interceptors/proxy.interceptor';
import { AppRoutingModule } from './app-routing.module';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    importProvidersFrom(AppRoutingModule),
    provideAnimations(),
    provideHttpClient(
      withFetch(),
      withInterceptors([httpInterceptor, proxyInterceptor])
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: environment.production
    }),
    provideClientHydration()
  ]
};
