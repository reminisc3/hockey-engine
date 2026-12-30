import { enableProdMode, importProvidersFrom } from '@angular/core';
import { environment } from './environments/environment';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { httpInterceptor } from './app/interceptors/http.interceptor';
import { proxyInterceptor } from './app/interceptors/proxy.interceptor';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { AppRoutingModule } from './app/app-routing.module';
import { AppComponent } from './app/app.component';

if (environment.production) {
  enableProdMode();
}

bootstrapApplication(AppComponent, {
    providers: [
        importProvidersFrom(
            AppRoutingModule
        ),
        provideAnimations(),
        provideHttpClient(withInterceptors([
            httpInterceptor,
            proxyInterceptor
        ])),
        provideServiceWorker('ngsw-worker.js', {
            enabled: environment.production
        })
    ]
})
  .catch(err => console.error(err));
