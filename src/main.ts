<<<<<<< HEAD
import { enableProdMode, provideZoneChangeDetection } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';
=======
import { enableProdMode, importProvidersFrom } from '@angular/core';
>>>>>>> 494e28c7 (Updates)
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

<<<<<<< HEAD
platformBrowserDynamic().bootstrapModule(AppModule, { applicationProviders: [provideZoneChangeDetection()], })
=======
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
>>>>>>> 494e28c7 (Updates)
  .catch(err => console.error(err));
