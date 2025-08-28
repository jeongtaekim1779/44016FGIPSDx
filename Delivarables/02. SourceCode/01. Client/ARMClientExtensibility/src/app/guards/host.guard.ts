import { Injectable } from "@angular/core";
import { ActivatedRouteSnapshot, CanActivate, CanActivateChild, Router, RouterStateSnapshot } from "@angular/router";

import { environment } from "../../environments/environment";
import { SettingsService } from "../services/settings.service";

/**
 * Ensure that the application can be used only within an iframe and the expected client host
 *
 */
@Injectable()
export class HostGuard implements CanActivate, CanActivateChild {
  constructor(private settingService: SettingsService, private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot) {
    return this.ensureSameHost(state);
  }

  canActivateChild(route: ActivatedRouteSnapshot, state: RouterStateSnapshot) {
    return this.ensureSameHost(state);
  }

  private ensureSameHost(state: RouterStateSnapshot): boolean {
    // if not hosted in an iframe throw an error
    if (window.self === window.top) {
      return this.redirectToError(state);
    }

    // if this is development mode allow view as the document.referrer will be incorrect due to hotreloading
    if (!environment.production) {
      return true;
    }

    // Ensure that the iframe is embedded into the web application
    const clientURL: URL = new URL(this.settingService.settings.clientUrl);
    if (document && document.referrer && !document.referrer.toLowerCase().startsWith(clientURL.origin.toLowerCase())) {
      return this.redirectToError(state);
    }

    return true;
  }

  private redirectToError(state: RouterStateSnapshot): boolean {
    if (state.url !== "/error") {
      // redirect to the error route and dont add to history
      this.router.navigate(["/error"], { skipLocationChange: true });
      return false;
    }
    return true;
  }
}
