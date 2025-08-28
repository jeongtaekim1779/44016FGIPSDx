import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";

@Component({
  selector: "app-arm-construction-simulation",
  templateUrl: "arm-construction-simulation.component.html",
  styleUrls: ["arm-construction-simulation.component.css"]
})
export class ARMConstructionSimulationComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;

  public fileName: string = "";
  public isLoading = true;

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  ngOnInit(): void {
    // get the context information about the object selected in the web client
    // Multiple items are supported.
    this.clientCommunicationService.getContextInformation().subscribe(
      (contextInfo: IContextInfo) => {
        this.contextInfoResponse = contextInfo;
        this.contextInfo = JSON.stringify(contextInfo, undefined, "  ");

        if (contextInfo.params.apiParam2) {
          this.fileName = `assets/${contextInfo.params.apiParam2}`;
        }
      },
      (error) => {
        this.clientCommunicationService.showLoadingIndicator(false);
        this.messageService.add({
          severity: "error",
          summary: "Error",
          detail: error,
          sticky: true
        });
      }
    );
  }

  onVideoError(event: Event) {
    console.error('Video error:', event);
  }

  onLoaded() {
    this.isLoading = false;
  }

  onWaiting() {
    this.isLoading = true;
  }
}
