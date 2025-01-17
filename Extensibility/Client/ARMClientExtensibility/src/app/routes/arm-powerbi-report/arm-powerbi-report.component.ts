import { HttpClient, HttpErrorResponse, HttpHeaders } from "@angular/common/http";
import { Component, OnInit } from "@angular/core";
import { MessageService } from "primeng/api";

import { IContextInfo } from "../../interfaces/icontext-info";
import { ClientCommunicationService } from "../../services/client-communication.service";
import { SettingsService } from "../../services/settings.service";

import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

@Component({
  selector: "app-arm-powerbi-report",
  templateUrl: "arm-powerbi-report.component.html",
  styleUrls: ["arm-powerbi-report.component.css"]
})
export class ARMPowerbiReportComponent implements OnInit {
  public contextInfo: string;
  private contextInfoResponse: IContextInfo;
  public powerBIURL: string;
  public safeIframeUrl: SafeResourceUrl;

  constructor(
    private clientCommunicationService: ClientCommunicationService,
    private messageService: MessageService,
    private settingsService: SettingsService,
    private httpClient: HttpClient,
    private sanitizer: DomSanitizer
  ) {
    this.clientCommunicationService.showLoadingIndicator(false);
  }

  sanitizeUrl(url: string): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  ngOnInit(): void {
    // get the context information about the object selected in the web client
    // Multiple items are supported.
    this.clientCommunicationService.getContextInformation().subscribe(
      (contextInfo: IContextInfo) => {
        this.contextInfoResponse = contextInfo;
        this.contextInfo = JSON.stringify(contextInfo, undefined, "  ");

        if (contextInfo.params.apiParam2) {
          this.powerBIURL = contextInfo.params.apiParam2
          // "https://app.powerbi.com/reportEmbed?reportId=0e11145e-cc63-4ca6-824e-832a58da0ec8&autoAuth=true&ctid=1b16ab3e-b8f6-4fe3-9f3e-2db7fe549f6a";
          this.safeIframeUrl = this.sanitizeUrl(this.powerBIURL);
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
}
