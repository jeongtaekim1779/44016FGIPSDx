import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { mergeMap } from "rxjs/operators";

import { ClientCommunicationService } from "../services/client-communication.service";
import { SettingsService } from "../services/settings.service";

/**
 * Intercepts all requests and automatically adds a token for SPF services
 *
 */
@Injectable()
export class TokenInterceptor implements HttpInterceptor {
  constructor(private clientCommunicationService: ClientCommunicationService, private settingsService: SettingsService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Can disable requesting a token for calls that require no authentication by adding the "noAuth" header
    // Also disable getting a sda web client token if authorization header is present or the url is not for the sda services
    if (req.headers.has("noAuth")
      || req.headers.has("Authorization")
      || (!req.url.startsWith(this.settingsService.settings.serverUrl) && !req.url.startsWith(this.settingsService.settings.customApiUrl))) {
      return next.handle(req);
    }

    // Ensure that all requests have a valid token
    return this.clientCommunicationService.getToken().pipe(
      mergeMap((token: string) => {
        req = req.clone({
          headers: req.headers.set("Authorization", `Bearer ${token}`)
        });
        return next.handle(req);
      })
    );
  }
}
