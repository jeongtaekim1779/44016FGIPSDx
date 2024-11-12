import { Component } from "@angular/core";

import { ClientCommunicationService } from "../../services/client-communication.service";

/**
 * Simple component that will be displayed if incorrect routes are navigated to.
 *
 */
@Component({
  selector: "app-error-page",
  templateUrl: "error-page.component.html",
  styleUrls: ["error-page.component.css"]
})
export class ErrorPageComponent {
  constructor(private clientCommunicationService: ClientCommunicationService) {
    if (this.clientCommunicationService.initialized) {
      this.clientCommunicationService.showLoadingIndicator(false);
    }
  }
}
